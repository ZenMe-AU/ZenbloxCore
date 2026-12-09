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

import { useState, type ReactElement } from "react";
import JsonView from "@uiw/react-json-view";
import { darkTheme } from "@uiw/react-json-view/dark";
import { lightTheme } from "@uiw/react-json-view/light";
import { Box, Button, TextField, Typography } from "@mui/material";
import { useColorScheme } from "@mui/material/styles";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import type { BaseCardContext, Lifecycle } from "../../components/useBaseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ViewLink from "../../components/ViewLink";
import { canTransition } from "./stateMachine";
import type { UseProtoCard } from "./useProtoCard";
import { useProtoCard } from "./useProtoCard";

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
  const { dispatch } = privateContext;
  const state = { lifecycle: baseCardContext.lifecycle, baseCardContext };
  const [outputMessage, setOutputMessage] = useState("");

  const handleAction = (lifecycle: Lifecycle) => {
    dispatch({ type: "transition", lifecycle });
    setOutputMessage(`Transitioned to ${lifecycle}`);
  };

  return (
    <Box component="section" aria-label="Actions" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography variant="caption" color="text.secondary">
        Simulated lifecycle actions (no real operations).
      </Typography>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        {lifecycleNodes.map(({ lifecycle, label }) => {
          const current = baseCardContext.lifecycle === lifecycle;
          return (
            <Button
              key={lifecycle}
              size="small"
              variant={current ? "contained" : "outlined"}
              aria-current={current ? "step" : undefined}
              disabled={!canTransition(state, lifecycle)}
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
function PrerequisitesPanel({ baseCardContext, privateContext }: UseProtoCard) {
  const { appContext, dispatch } = privateContext;
  const state = { lifecycle: baseCardContext.lifecycle, baseCardContext };
  const lifecycle = baseCardContext.lifecycle;
  const registeredCards = Object.entries(appContext.cards)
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

  return (
    <CollapsiblePanel label="Prerequisites" id="proto-card-prerequisites" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      {/* ============================================================
          START PREREQUISITES PANEL CONTENT HERE
          ============================================================ */}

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
            onChange={(event) => dispatch({
              type: "card-prerequisite",
              index,
              cardId: event.target.value as BaseCardContext["prerequisiteIds"][number],
            })}
            size="small"
          >
            <option value="">No prerequisite</option>
            {registeredCards.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </TextField>
        ))}
      </Box>
      {/* ============================================================
          END PREREQUISITES PANEL CONTENT HERE
          ============================================================ */}
    </CollapsiblePanel>
  );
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
 * - Format: Stack privateContext and baseCardContext beside appContext in collapsible JSON viewers.
 * - Private JSON excludes dispatch and the separately displayed AppContext snapshot.
 *   ProtoCard has no card-local data yet, so its private JSON is an empty object.
 * - Example: baseCardContext, appContext, privateContext.results
 * - NEVER log sensitive data (secrets, tokens) even if privateContext contains them
 */
function ResultsPanel({ baseCardContext, privateContext }: UseProtoCard) {
  const { appContext } = privateContext;
  const { mode, systemMode } = useColorScheme();
  const lifecycle = baseCardContext.lifecycle;
  const defaultOpen = lifecycle === "commit" || lifecycle === "complete" || lifecycle === "error";
  const [panel, setPanel] = useState({ lifecycle, open: defaultOpen });
  if (panel.lifecycle !== lifecycle) {
    setPanel({ lifecycle, open: defaultOpen });
  }

  const contexts = [
    { name: "privateContext", value: Object.fromEntries(Object.entries(privateContext).filter(([key]) => key !== "appContext" && key !== "dispatch")) },
    { name: "baseCardContext", value: baseCardContext },
    { name: "appContext", value: appContext },
  ];

  return (
    <CollapsiblePanel label="Results" id="proto-card-results" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      {/* ============================================================
          START RESULTS PANEL CONTENT HERE
          ============================================================ */}
      <Box sx={{ overflowX: "auto" }}>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", minWidth: 540, gap: 2 }}>
          {[contexts.slice(0, 2), contexts.slice(2)].map((column, index) => (
            <Box key={index} sx={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              {column.map(({ name, value }) => (
                <Box key={name} role="region" aria-label={`${name} JSON`} sx={{ minWidth: 0 }}>
                  <Typography component="h4" sx={{ fontWeight: 600, mb: 1 }}>{name}</Typography>
                  <Box sx={{ p: 1, border: 1, borderColor: "divider", borderRadius: 1, overflow: "auto", typography: "caption" }}>
                    <JsonView
                      value={JSON.parse(JSON.stringify(value))}
                      collapsed={1}
                      displayDataTypes={false}
                      shortenTextAfterLength={0}
                      style={{ ...((mode === "system" ? systemMode : mode) === "light" ? lightTheme : darkTheme), backgroundColor: "transparent" }}
                    >
                      <JsonView.Arrow
                        role="button"
                        tabIndex={0}
                        aria-label="Toggle JSON node"
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            event.currentTarget.click();
                          }
                        }}
                      />
                    </JsonView>
                  </Box>
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      </Box>
      {/* ============================================================
          END RESULTS PANEL CONTENT HERE
          ============================================================ */}
    </CollapsiblePanel>
  );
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
  return (
    <BaseCard
      baseCardContext={cardHook.baseCardContext}
      appContext={cardHook.privateContext.appContext}
      blockedIntro={<Intro />}
      action={<ViewLink href="http://localhost" label="Open External Site" />}
    >
      <CardContentMain baseCardContext={cardHook.baseCardContext} privateContext={cardHook.privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
