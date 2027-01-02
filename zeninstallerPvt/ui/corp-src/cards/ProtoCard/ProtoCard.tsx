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
 * 1. useProtoCard returns the card's private context, including baseCardContext and appContext.
 *
 * 2. PREREQUISITES (Card-level): Block the entire card if unmet.
 *    - Affects baseCardContext.lifecycle (blocked ↔ ready)
 *    - Examples: GitHub repo not selected, Azure login required
 *
 * 3. ACCESS PERMISSIONS: Show advisory checks in Prerequisites and allow explicit attempts.
 *    - The service enforces authorization; verified completion is independent of change access.
 *
 * 4. UI PANELS: Use CollapsiblePanel with built-in lifecycle reset
 *    - PrerequisitesPanel: Show what's required before card is usable
 *    - ActionContent: Buttons, inputs, progress, and operation-step errors
 *    - ResultsPanel: Persistent results and their save or verification controls
 *
 * 5. RESULTS OUTPUT: Show persistent outputs in Results and operation-step failures in ActionContent.
 */

import { useState, type ReactElement, Component, type ReactNode } from "react";
import { Box, Button, TextField, Typography, Alert } from "@mui/material";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import type { BaseCardContext, Lifecycle } from "../../components/baseCard/useBaseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ViewLink from "../../components/ViewLink/ViewLink";
import { getAppInsights } from "../../monitor/applicationInsights";
import { canTransition, cardId, InvalidTransitionError } from "./stateMachine";
import type { UseProtoCard } from "./types";
import { useProtoCard } from "./useProtoCard";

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
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

function logFailure(section: string, operation: "render" | "action" | "prerequisite", error: unknown, correlationId: string | undefined, systemInitiated: boolean) {
  const safeError = error instanceof InvalidTransitionError ? error : { name: "UnexpectedError" };
  console.error(`[ProtoCard ${section}]`, `${operation} error`, { section, correlationId, systemInitiated, error: safeError });
  try {
    getAppInsights()?.trackException({
      exception: error instanceof InvalidTransitionError ? error : new Error(`ProtoCard ${operation} error`),
      properties: { cardId, section, correlationId, systemInitiated },
    });
  } catch (telemetryError) {
    console.error("[ProtoCard] Could not record failure telemetry.", {
      correlationId,
      error: telemetryError instanceof InvalidTransitionError ? telemetryError : { name: "UnexpectedError" },
    });
  }
}

class SectionErrorBoundary extends Component<SectionErrorBoundaryProps, SectionErrorBoundaryState> {
  constructor(props: SectionErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    const systemInitiated = !(error instanceof InvalidTransitionError);
    let correlationId: string | undefined;
    if (error instanceof InvalidTransitionError) {
      correlationId = error.correlationId;
    } else {
      try {
        correlationId = crypto.randomUUID().replaceAll("-", "");
      } catch (correlationError) {
        console.error("[ProtoCard] Could not create a correlation ID for a render failure.", {
          error: correlationError instanceof InvalidTransitionError ? correlationError : { name: "UnexpectedError" },
        });
      }
    }
    logFailure(this.props.section, "render", error, correlationId, systemInitiated);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Alert severity="error" sx={{ my: 2 }}>
          <Typography variant="subtitle2">Error in {this.props.section}</Typography>
          <Typography variant="caption" color="inherit">
            An unexpected error occurred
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
 * Keep progress and operation-step failures in this section.
 *
 * TEMPLATE GUIDELINES:
 * - Buttons trigger lifecycle transitions or card-specific operations
 * - Show advisory access checks and allow the user to attempt the operation
 * - Show operation progress and step failures here; keep persistent outputs in Results
 *
 * LIFECYCLE TRANSITIONS:
 * - ready → action: Simulated work begins
 * - action → commit: Results await confirmation
 * - commit → complete: Results are confirmed
 * - The state graph defines which error transitions are valid
 *
 */
function ActionContent({ baseCardContext, dispatch }: UseProtoCard) {
  const [outputMessage, setOutputMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const handleAction = (lifecycle: Lifecycle) => {
    let correlationId: string | undefined;
    try {
      correlationId = crypto.randomUUID().replaceAll("-", "");
      dispatch({ type: "transition", lifecycle, correlationId });
      setFailed(false);
      setOutputMessage(`Transitioned to ${lifecycle}`);
    } catch (error) {
      logFailure("ActionContent", "action", error, correlationId, false);
      setFailed(true);
      setOutputMessage("");
    }
  };

  return (
    <Box component="section" aria-label="Actions" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography variant="caption" color="text.secondary">
        Simulated lifecycle actions (no real operations).
      </Typography>
      {failed && <Alert severity="error" onClose={() => setFailed(false)}>An unexpected error occurred</Alert>}
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        {lifecycleNodes.map(({ lifecycle, label }) => {
          const current = baseCardContext.lifecycle === lifecycle;
          return (
            <Button
              key={lifecycle}
              size="small"
              variant={current ? "contained" : "outlined"}
              aria-current={current ? "step" : undefined}
              disabled={!canTransition({ lifecycle: baseCardContext.lifecycle, baseCardContext }, lifecycle)}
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
  );
}

/**
 * PREREQUISITES PANEL COMPONENT
 *
 * Shows all prerequisites (card-level AND action-level) needed before the card can proceed.
 * Panel auto-resets visibility when lifecycle changes (useEffect-like behavior via state).
 *
 * TEMPLATE GUIDELINES:
 * - Show both card-level prerequisites and advisory action-level access checks
 * - User sees everything labeled as "Prerequisites"—do NOT create separate "Card Prerequisites" and "Action Requirements" labels
 * - Card-level prerequisites can block the card; access checks must allow explicit attempts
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
 * - Operation-step progress and run logs (belong in ActionContent)
 */
function PrerequisitesPanelContent({ baseCardContext, appContext, dispatch }: UseProtoCard) {
  const lifecycle = baseCardContext.lifecycle;
  const registeredCards = Object.entries(appContext.cards)
    .filter(([cardId]) => cardId !== baseCardContext.cardId)
    .map(([cardId, card]) => ({
      id: cardId as BaseCardContext["cardId"],
      label: card?.initialised ? `${card.title} (${cardId})` : cardId,
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
  const [panel, setPanel] = useState({ lifecycle, open: lifecycle === "ready" });
  const [failed, setFailed] = useState(false);
  if (panel.lifecycle !== lifecycle) {
    setPanel({ lifecycle, open: lifecycle === "ready" });
  }

  const handlePrerequisiteChange = (index: 0 | 1, value: string) => {
    let correlationId: string | undefined;
    try {
      correlationId = crypto.randomUUID().replaceAll("-", "");
      const selected = registeredCards.find((card) => card.id === value);
      if (value !== "" && !selected) throw new Error("Invalid prerequisite selection");
      dispatch({ type: "card-prerequisite", index, cardId: selected?.id ?? "", correlationId });
      setFailed(false);
    } catch (error) {
      logFailure("Prerequisites", "prerequisite", error, correlationId, false);
      setFailed(true);
    }
  };

  return (
    <CollapsiblePanel label="Prerequisites" id="proto-card-prerequisites" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      <Typography role="status" sx={{ mb: 1 }}>
        Lifecycle: {baseCardContext.lifecycle}
      </Typography>
      <Typography sx={{ mb: 1 }}>
        Select cards to set them as prerequisites for this card. Blocked and ready follow prerequisite checks automatically.
      </Typography>
      {failed && <Alert severity="error" onClose={() => setFailed(false)}>An unexpected error occurred</Alert>}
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
  );
}

function PrerequisitesPanel(props: UseProtoCard) {
  return <SectionErrorBoundary section="Prerequisites"><PrerequisitesPanelContent {...props} /></SectionErrorBoundary>;
}

/**
 * RESULTS PANEL COMPONENT
 *
 * Shows persistent output from card actions, such as created resource IDs and saved variables.
 * Panel auto-opens on lifecycle === "commit" | "complete" | "error", closes on "loading".
 *
 * TEMPLATE GUIDELINES:
 * - Receive output via privateContext state from ActionContent or useCard hook
 * - Display persistent output and result-specific errors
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
function ResultsPanelContent({ baseCardContext }: UseProtoCard) {
  const lifecycle = baseCardContext.lifecycle;
  const defaultOpen = lifecycle === "commit" || lifecycle === "complete" || lifecycle === "error";
  const [panel, setPanel] = useState({ lifecycle, open: defaultOpen });
  if (panel.lifecycle !== lifecycle) {
    setPanel({ lifecycle, open: defaultOpen });
  }

  return (
    <CollapsiblePanel label="Results" id="proto-card-results" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      <Typography>Results will be shown here...</Typography>
    </CollapsiblePanel>
  );
}

function ResultsPanel(props: UseProtoCard) {
  return <SectionErrorBoundary section="Results"><ResultsPanelContent {...props} /></SectionErrorBoundary>;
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
 *    - Show card-level prerequisites and advisory action-level checks
 *
 * 3. <ActionContent />
 *    - Replace the entire ActionContent component with your buttons and inputs
 *    - Each action should trigger lifecycle transition or dispatch a card-specific event
 *
 * 4. <ResultsPanel />
 *    - Replace content inside the markers to display action outputs
 *    - Show persistent outputs and result-specific failures
 */
function CardContentMain(card: UseProtoCard) {
  return (
    <>
      <SectionErrorBoundary section="Intro"><Intro /></SectionErrorBoundary>
      <PrerequisitesPanel {...card} />
      <SectionErrorBoundary section="ActionContent"><ActionContent {...card} /></SectionErrorBoundary>
      <ResultsPanel {...card} />
    </>
  );
}

/**
 * CARD ENTRYPOINT
 *
 * Template: Copy this structure for new cards. Only change:
 * 1. useProtoCard → use[YourCard]() hook also called the cards' private context. It must not contain another private context inside.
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

  return (
    <BaseCard
      baseCardContext={cardHook.baseCardContext}
      appContext={cardHook.appContext}
      privateContext={cardHook} //private context is the card hook
      blockedIntro={<SectionErrorBoundary section="Intro"><Intro /></SectionErrorBoundary>}
      ribbonButtonsPanel={<OpenExternalSiteButton />}
    >
      <CardContentMain {...cardHook} />
    </BaseCard>
  );
}

export default function ProtoCard(props: CardEntrypointProps): ReactElement {
  return <SectionErrorBoundary section="ProtoCard"><CardEntrypoint {...props} /></SectionErrorBoundary>;
}
