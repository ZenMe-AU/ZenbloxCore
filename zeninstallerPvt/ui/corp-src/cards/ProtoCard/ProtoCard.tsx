/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

/**
 * PROTOCARD: Template and Prototype Card
 *
 * This card demonstrates best practices for card architecture and serves as a template for new cards.
 * Follow this structure when building new cards. See [Card Design Standards](/zeninstallerPvt/ui/corp-src/cards/card_design_rules.md) for full guidelines.
 *
 * CARD ARCHITECTURE OVERVIEW:
 * ──────────────────────────
 * 1. useProtoCard (hook): Manages card state, lifecycles, prerequisites, and access control.
 *    - Returned type: { baseCardContext, privateContext { appContext, dispatch, ... } }
 *    - baseCardContext: Shared card state (lifecycle, prerequisiteIds, initialised)
 *    - privateContext: Card-specific state (from the hook's reducer, all other data)
 *
 * 2. PREREQUISITES (Card-level): Block the entire card if unmet.
 *    - Affects baseCardContext.lifecycle (blocked ↔ ready)
 *    - Only card-level prerequisites appear in PrerequisitesPanel
 *    - Examples: GitHub repo not selected, Azure login required
 *
 * 3. ACCESS PERMISSIONS (Action-level): Block only specific actions, not the whole card.
 *    - Affects Button.disabled state in ActionContent, NOT lifecycle
 *    - Do NOT show in PrerequisitesPanel; check inside action handlers
 *    - Examples: Missing RBAC role to run deployment, no write permission on GitHub
 *
 * 4. UI PANELS: Use CollapsiblePanel with built-in lifecycle reset
 *    - PrerequisitesPanel: Show what's required before card is usable
 *    - ActionContent: Buttons, inputs, and inline actions; updates ResultsPanel
 *    - ResultsPanel: Displays output from actions; auto-opens on "commit"/"complete"/"error"
 *
 * 5. RESULTS OUTPUT: Always show what happened
 *    - Display in ResultsPanel, NOT in ActionContent
 *    - Update ResultsPanel via state from ActionContent or privateContext
 *    - Examples: Deployment logs, created resource IDs, error details
 */

import { useState, type ReactElement, Component, type ReactNode } from "react";
import { Box, Button, TextField, Typography, Alert } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import { alpha, useTheme } from "@mui/material/styles";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import type { BaseCardContext, Lifecycle } from "../../components/useBaseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ViewLink from "../../components/ViewLink";
import { canTransition } from "./stateMachine";
import type { UseProtoCard } from "./useProtoCard";
import { useProtoCard } from "./useProtoCard";
import { borderHoverTint } from "../../config/styles";

/**
 * SECTION ERROR BOUNDARY
 * ═════════════════════════════════════════════════════════════════
 * React Error Boundary for card UI sections. Catches render errors,
 * logs safe diagnostics, and displays user-friendly error UI.
 * 
 * Each section (PrerequisitesPanel, ActionContent, ResultsPanel)
 * wraps its content with this boundary to isolate failures.
 */
interface SectionErrorBoundaryProps {
  children: ReactNode;
  section: string;
  onError?: (error: Error) => void;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class SectionErrorBoundary extends Component<SectionErrorBoundaryProps, SectionErrorBoundaryState> {
  constructor(props: SectionErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): SectionErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    // Log to console with safe diagnostics (no secrets)
    console.error(`[ProtoCard ${this.props.section}]`, "Render error", {
      section: this.props.section,
      message: error.message,
      stack: error.stack,
    });
    this.props.onError?.(error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Alert severity="error" sx={{ my: 2 }}>
          <Typography variant="subtitle2">Error in {this.props.section}</Typography>
          <Typography variant="caption" color="inherit">
            {this.state.error?.message || "An unexpected error occurred"}
          </Typography>
        </Alert>
      );
    }
    return this.props.children;
  }
}

const lifecycleNodes: { lifecycle: Lifecycle; label: string; x: number; y: number }[] = [
  { lifecycle: "loading", label: "Loading", x: 100, y: 150 },
  { lifecycle: "blocked", label: "Blocked", x: 100, y: 300 },
  { lifecycle: "ready", label: "Ready", x: 290, y: 150 },
  { lifecycle: "action", label: "Action", x: 470, y: 150 },
  { lifecycle: "commit", label: "Commit", x: 650, y: 150 },
  { lifecycle: "complete", label: "Complete", x: 830, y: 150 },
  { lifecycle: "error", label: "Error", x: 470, y: 300 },
  { lifecycle: "forceUnlocked", label: "Force unlocked", x: 290, y: 300 },
];

const lifecycleEdges: { from: Lifecycle; to: Lifecycle; path: string }[] = [
  { from: "loading", to: "ready", path: "M156 150 H234" },
  { from: "loading", to: "action", path: "M150 130 V75 H470 V130" },
  { from: "loading", to: "commit", path: "M140 130 V55 H650 V130" },
  { from: "loading", to: "blocked", path: "M92 170 V280" },
  { from: "blocked", to: "loading", path: "M108 280 V170" },
  { from: "ready", to: "action", path: "M346 150 H414" },
  { from: "ready", to: "error", path: "M290 170 L414 285" },
  { from: "action", to: "commit", path: "M526 150 H594" },
  { from: "action", to: "error", path: "M470 170 V280" },
  { from: "commit", to: "complete", path: "M706 150 H774" },
  { from: "commit", to: "error", path: "M650 170 L526 285" },
  { from: "complete", to: "loading", path: "M830 130 V25 H130 V130" },
  { from: "error", to: "loading", path: "M470 320 V365 H16 V150 H44" },
  { from: "blocked", to: "forceUnlocked", path: "M156 300 H234" },
  { from: "forceUnlocked", to: "blocked", path: "M234 312 H156" },
];

/**
 * INTRO COMPONENT
 * Shows card description; always visible even if card is blocked.
 * Template: Keep brief, explain what the card does, not how to use it.
 */
function Intro() {
  return (
    <>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
        The ProtoCard is a prototype card that shows how to implement new cards. It shows the 3 states of App, baseCard and Card context and lifecycles.
      </Typography>
    </>
  );
}

/**
 * RIBBON BUTTON: Example Refresh Button
 * ═════════════════════════════════════════════════════════════════
 * Ribbon buttons are JSX functions that:
 * - Receive { dispatch, appContext } as props
 * - Decide their own visibility based on card state
 * - Handle their own click logic and styling
 * - Are completely independent and reusable
 *
 * This example shows a Refresh button that:
 * - Only shows when card is in "ready" or "action" lifecycle states
 * - Resets card to "ready" state on click
 * - Styled to match the ribbon design (secondary variant)
 */
function RefreshButton({ dispatch, appContext }: { dispatch?: any; appContext?: any }) {
  const theme = useTheme();

  // Decide visibility: only show for certain lifecycle states
  const shouldShow = appContext?.cards?.proto_ribbon?.currentStatus === "ready"
    || appContext?.cards?.proto_ribbon?.currentStatus === "action";

  if (!shouldShow) return null;

  return (
    <Button
      variant="outlined"
      size="medium"
      startIcon={<RefreshIcon />}
      onClick={() => {
        dispatch?.({ type: "transition", lifecycle: "ready" });
      }}
      sx={{
        flexShrink: 0,
        borderColor: "divider",
        color: "text.secondary",
        textTransform: "none",
        "&:hover": {
          borderColor: "divider",
          color: "text.primary",
          background: (theme) => borderHoverTint(theme.palette.divider, theme.vars.palette.background.paper),
        },
        "&.Mui-focusVisible, &.Mui-focusVisible:hover": {
          background: "transparent",
          boxShadow: "none",
        },
      }}
    >
      Refresh
    </Button>
  );
}

/**
 * RIBBON BUTTON: Open External Site
 * ═════════════════════════════════════════════════════════════════
 * Ribbon button that opens an external link.
 * - Always visible
 * - Styled to match the ribbon design
 */
function OpenExternalSiteButton() {
  return <ViewLink href="http://localhost" label="Open External Site" />;
}

/**
 * ACTION CONTENT COMPONENT
 *
 * Contains all user-driven actions: buttons, form inputs, inline triggers.
 * Updates ResultsPanel via state passed to parent or via dispatch to privateContext.
 *
 * TEMPLATE GUIDELINES:
 * - Buttons trigger lifecycle transitions or card-specific operations
 * - Check ACCESS PERMISSIONS (not card-level prerequisites) before enabling buttons
 * - Always update outputMessage/results on action completion
 * - Do NOT show results here; ResultsPanel displays all output
 *
 * LIFECYCLE TRANSITIONS:
 * - ready → action: User confirms action (e.g., clicks "Plan" or "Deploy")
 * - action → commit: Backend work starts, If secondary user approval required, this is the stage where it is handled
 * - commit → complete: Work finished successfully
 * - Any state → error: Something went wrong; dispatch will show error
 *
 * EXAMPLE: Check RBAC permission before showing "Deploy" button:
 *   disabled={!runAllowed || missingRole}
 *   title={missingRole ? "Missing Contributor role" : ""}
 */
function ActionContent({ baseCardContext, privateContext }: UseProtoCard) {
  const { dispatch, correlationId } = privateContext;
  const [outputMessage, setOutputMessage] = useState("");

  const handleAction = (lifecycle: Lifecycle) => {
    try {
      dispatch({ type: "transition", lifecycle, correlationId });
      setOutputMessage(`Transitioned to ${lifecycle}`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      dispatch({ type: "ui-error", error: errorMsg });
      setOutputMessage("");
    }
  };

  return (
    <SectionErrorBoundary section="ActionContent">
      <Box component="section" aria-label="Actions" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Typography variant="caption" color="text.secondary">
          Simulated lifecycle actions (no real operations).
        </Typography>
        {privateContext.error && (
          <Alert severity="error" onClose={() => dispatch({ type: "ui-error", error: "" })}>
            {privateContext.error}
          </Alert>
        )}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {lifecycleNodes.map(({ lifecycle, label }) => {
            const current = baseCardContext.lifecycle === lifecycle;
            return (
              <Button
                key={lifecycle}
                size="small"
                variant={current ? "contained" : "outlined"}
                aria-current={current ? "step" : undefined}
                disabled={!canTransition(baseCardContext as any, lifecycle)}
                onClick={() => handleAction(lifecycle)}
              >
                {label}
              </Button>
            );
          })}
        </Box>
        {outputMessage && (
          <Typography variant="body2" color="success.main" role="status">
            {outputMessage}
          </Typography>
        )}
      </Box>
    </SectionErrorBoundary>
  );
}

/**
 * PREREQUISITES PANEL COMPONENT
 *
 * Shows all prerequisites (card-level AND action-level) needed before the card can proceed.
 * Panel auto-resets visibility when lifecycle changes (useEffect-like behavior via state).
 *
 * TEMPLATE GUIDELINES:
 * - Show BOTH card-level prerequisites (block whole card) and action-level prerequisites (block actions)
 * - User sees everything labeled as "Prerequisites"—do NOT create separate "Card Prerequisites" and "Action Requirements" labels
 * - Internal distinction: card-level prerequisites → baseCardContext.lifecycle becomes "blocked"; action-level prerequisites → buttons disabled in ActionContent
 * - Examples: GitHub repo selected, Azure login (card-level); missing RBAC role, unregistered resource provider (action-level)
 *
 * LIFECYCLE RESET:
 * - [panel.lifecycle, panel.open] auto-resets when baseCardContext.lifecycle changes
 * - Recommended: open when lifecycle === "ready", close when "loading"
 * - Prevents stale open/close state across page reloads
 *
 * DO NOT SHOW HERE:
 * - Transient warnings or step-specific status messages (belong in ActionContent)
 * - Resource details (belong in ResultsPanel)
 * - Operation output or run logs (belong in ResultsPanel)
 */
function PrerequisitesPanelContent({ baseCardContext, privateContext }: UseProtoCard) {
  const { dispatch, correlationId } = privateContext;
  const state = { lifecycle: baseCardContext.lifecycle, baseCardContext };
  const lifecycle = baseCardContext.lifecycle;
  const registeredCards = Object.entries(privateContext.appContext.cards)
    .filter(([cardId]) => cardId !== baseCardContext.cardId)
    .map(([cardId, card]) => ({
      id: cardId as BaseCardContext["cardId"],
      label: card?.initialised ? `${card.title} (${cardId})` : cardId,
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
  const [panel, setPanel] = useState({ lifecycle, open: lifecycle === "ready" });
  if (panel.lifecycle !== lifecycle) {
    setPanel({ lifecycle, open: lifecycle === "ready" });
  }

  const handlePrerequisiteChange = (index: number, value: string) => {
    try {
      dispatch({
        type: "card-prerequisite",
        index: index as 0 | 1,
        cardId: value as BaseCardContext["prerequisiteIds"][number],
        correlationId,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Failed to update prerequisite";
      console.error("[ProtoCard Prerequisites]", errorMsg, { correlationId, index, value });
      dispatch({ type: "ui-error", error: errorMsg });
    }
  };

  return (
    <SectionErrorBoundary section="Prerequisites">
      <CollapsiblePanel label="Prerequisites" id="proto-card-prerequisites" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
        <Typography role="status" sx={{ mb: 1 }}>
          Lifecycle: {baseCardContext.lifecycle}
        </Typography>
        <Typography sx={{ mb: 1 }}>
          Select cards to set them as prerequisites for this card. Blocked and ready follow prerequisite checks automatically.
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
          {([0, 1] as const).map((index) => (
            <TextField
              key={index}
              select
              SelectProps={{ native: true }}
              slotProps={{ inputLabel: { shrink: true } }}
              label={`Prerequisite card ${index + 1}`}
              value={baseCardContext.prerequisiteIds[index]}
              onChange={(event) => handlePrerequisiteChange(index, event.target.value)}
              size="small"
            >
              <option value="">No prerequisite</option>
              {registeredCards.map(({ id, label }) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </TextField>
          ))}
        </Box>
      </CollapsiblePanel>
    </SectionErrorBoundary>
  );
}

function PrerequisitesPanel(props: UseProtoCard) {
  return <PrerequisitesPanelContent {...props} />;
}

/**
 * RESULTS PANEL COMPONENT
 *
 * Shows output from card actions: logs, created resource IDs, error details, saved variables.
 * Panel auto-opens on lifecycle === "commit" | "complete" | "error", closes on "loading".
 *
 * TEMPLATE GUIDELINES:
 * - Receive output via privateContext state from ActionContent or useCard hook
 * - Display formatted output (JSON, YAML, structured error messages)
 * - Auto-scroll to show latest results
 * - Preserve results when user collapses panel (unmountOnExit={false} in Collapse)
 *
 * LIFECYCLE TIMING:
 * - Opens automatically when lifecycle transitions to commit/complete/error
 * - Resets visibility on lifecycle change (via [panel.lifecycle, panel.open] state)
 * - User can toggle open/close manually; preference resets with new lifecycle
 *
 * OUTPUT CONTENT:
 * - Replace the placeholder with action results.
 * - NEVER log sensitive data (secrets, tokens) even if privateContext contains them
 */
function ResultsPanelContent({ baseCardContext, privateContext }: UseProtoCard) {
  const lifecycle = baseCardContext.lifecycle;
  const defaultOpen = lifecycle === "commit" || lifecycle === "complete" || lifecycle === "error";
  const [panel, setPanel] = useState({ lifecycle, open: defaultOpen });
  if (panel.lifecycle !== lifecycle) {
    setPanel({ lifecycle, open: defaultOpen });
  }

  return (
    <SectionErrorBoundary section="Results">
      <CollapsiblePanel label="Results" id="proto-card-results" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
        <Typography>Results will be shown here...</Typography>
      </CollapsiblePanel>
    </SectionErrorBoundary>
  );
}

function ResultsPanel(props: UseProtoCard) {
  return <ResultsPanelContent {...props} />;
}

/**
 * CARD CONTENT MAIN COMPONENT
 *
 * Layout and composition of the card's visible sections.
 * Order: Intro → PrerequisitesPanel → ActionContent → ResultsPanel
 *
 * TEMPLATE: Replace the ActionContent markers with your card's specific actions.
 * Keep this structure; only the content between markers changes.
 *
 * SECTION STRUCTURE:
 * 1. <Intro />
 *    - Card description; always visible even if blocked
 *
 * 2. <PrerequisitesPanel />
 *    - Replace content inside the markers to show your prerequisites
 *    - Only show card-level prerequisites that block the whole card
 *
 * 3. <ActionContent />
 *    - Replace the entire ActionContent component with your buttons and inputs
 *    - Each action should trigger lifecycle transition or dispatch a card-specific event
 *
 * 4. <ResultsPanel />
 *    - Replace content inside the markers to display action outputs
 *    - Show logs, created resources, variable assignments, error details
 */
function CardContentMain({ baseCardContext, privateContext }: UseProtoCard) {
  return (
    <>
      <Intro />
      <PrerequisitesPanel baseCardContext={baseCardContext} privateContext={privateContext} />
      <ActionContent baseCardContext={baseCardContext} privateContext={privateContext} />
      <ResultsPanel baseCardContext={baseCardContext} privateContext={privateContext} />
    </>
  );
}

/**
 * CARD ENTRYPOINT
 *
 * Template: Copy this structure for new cards. Only change:
 * 1. useProtoCard → use[YourCard]() hook
 * 2. CardContentMain → CardContentMain (or rename as needed)
 * 3. blockedIntro prop if you have a custom blocked state message
 * 4. action prop: Set to the external link/action shown in BaseCard header
 *
 * DEVELOPER DIRECTIVE: CardEntrypoint uses CardEntrypointProps from BaseCard.
 * - Import: `import BaseCard, { type CardEntrypointProps } from "../../components/baseCard"`
 * - Use function syntax: `function CardEntrypoint({ appCtx }: CardEntrypointProps)`
 * - Do NOT use arrow functions or bare parameter types: `(appCtx: AppContext) => {...}` will not work with JSX
 * This pattern ensures React can properly instantiate the component via JSX syntax.
 *
 * BaseCard props:
 * - baseCardContext: Shared state from hook (lifecycle, prerequisites, initialised)
 * - appContext: Global app state
 * - blockedIntro: Custom message shown when card is blocked (optional)
 * - action: External link or action shown in card header (optional)
 * - children: CardContentMain with your card's specific UI
 */
function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const cardHook = useProtoCard(appCtx);
  const { dispatch } = cardHook.privateContext;
  const { appContext } = cardHook.privateContext;

  return (
    <BaseCard
      baseCardContext={cardHook.baseCardContext}
      appContext={appContext}
      privateContext={cardHook.privateContext}
      blockedIntro={<Intro />}
      ribbonButtonsPanel={
        <>
          <RefreshButton dispatch={dispatch} appContext={appContext} />
          <OpenExternalSiteButton />
        </>
      }
    >
      <CardContentMain baseCardContext={cardHook.baseCardContext} privateContext={cardHook.privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
