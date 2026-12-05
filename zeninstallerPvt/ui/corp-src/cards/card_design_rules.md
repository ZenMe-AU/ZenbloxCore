# Card Design Standards

**🔵 START HERE: Prefer [ProtoCard](./ProtoCard/ProtoCard.tsx) as your template when building new cards with BaseCard.**
ProtoCard demonstrates all standards in this document with detailed developer directives. Copy its structure, follow its component pattern, and study its inline comments for each section.

This document describes the card architecture demonstrated by ProtoCard and gives a migration guide for cards moving to the BaseCard model.

BaseCard is the primary base design, and ProtoCard is the preferred standard for new cards using it. [BaseGithubActions](../components/baseGithubActions/BaseGithubActions.tsx) is the specialised base design for GitHub Actions deployment stages; it uses BaseCard for card presentation. The ProtoCard contract below describes the primary design, not the existing specialised stage interface. See the [UI design decision](../../README.md#design-decisions).

## Design Goals

- Each card owns its workflow state machine and domain behavior.
- Follow domain-driven boundaries: card folders are bounded modules; card-specific domain behavior and dependencies remain inside the owning card unless a cross-card boundary is explicitly required.
- Shared code is used only in rare situations and requires explicit approval. Do not move card-specific behavior into shared components, hooks, utilities, or types for convenience or anticipated reuse.
- BaseCard owns shared card presentation: expansion, status chrome, loading and blocked content, force-unlock display, and the card info panel.
- `AppContext` is the only cross-card contract. A card explicitly publishes the smallest typed projection that another card needs. It owns the card registry and the typed shared data cards publish for other cards to consume, including titles and lifecycle/status needed for prerequisite discovery and checks.
- `baseCardContext` is the public BaseCard state consumed by the entrypoint and card UI.
- `privateContext` is the card-local runtime model: services, callbacks, local workflow/UI state, and the current AppContext snapshot. It is not the cross-card publication contract.
- Shared rules, especially prerequisite evaluation, have one implementation.
- **Error handling:** Exception messages are internal implementation details and must never be displayed to users as raw text. All errors shown in the UI must be mapped through dedicated formatter functions that produce user-friendly, contextual messages appropriate for each error type. Formatters reside in the card or shared error-handling module and handle exception-to-UI-message translation consistently. Formatters MUST log the original technical error details to the browser console for debugging, ensuring developers can diagnose issues while users see only user-friendly messages.

## Ownership

### AppContext

- **Card registry and static card IDs:** `SharedCardDataById` is the source of truth for registered card IDs. Derive `AppContextCardId` from this registry; do not maintain a parallel ID union for new cards.
- **Cross-card data:** Cards publish only the smallest typed projection another card needs. Prerequisite consumers read the registry's titles, lifecycle/status, and shared data.
- **Private data:** Keep callbacks, dispatch, local workflow state, and card-only UI data out of AppContext.

### Card state machine

- **Workflow state:** Own card-specific events, transitions, and transition guards.
- **Card ID and title constants:** Define `cardId` and `cardTitle` as top-level `const` values in the state machine file. Use these constants in all state configuration, logging, and cross-card identification. This ensures card identity can be changed in one place and is consistent for console debugging and error reporting.
- **Public BaseCard projection:** Keep card ID, title, prerequisite IDs, unmet prerequisite IDs, summary, lifecycle, state-machine snapshot, and completion data under `baseCardContext`. Do not mirror them in `privateContext`.

### Card hook

- **Runtime wiring:** Subscribe to AppContext with `useSyncExternalStore`, evaluate prerequisites with the shared `checkPrerequisites` helper, and dispatch reducer events.
- **Publication:** Publish the card's title, lifecycle/status, and typed cross-card projection after render.
- **Return contract:** Return exactly `{ baseCardContext, privateContext }`.

### Card `privateContext`

- **Card-local model:** Own fetched collections, selections, loading/error flags, query projections, commands, callbacks, dispatch, and the current AppContext snapshot.
- **Publication boundary:** Private context is not shared automatically; only explicitly published AppContext data is available to other cards.

### BaseCard

- **Shared presentation:** Own expansion, status chrome, loading and blocked content, prerequisite links, the force-unlock display override, and the card info panel.
- **Override behavior:** Cards may provide intro or content slots. Force unlocking changes only BaseCard display state; it never completes prerequisites or the workflow.
- **Shared rule:** Prerequisite matching is implemented once in `checkPrerequisites`; cards do not reimplement it.

### Card components

- **Card-specific UI:** Own panels, forms, actions, and domain presentation using `baseCardContext` plus any required `privateContext`.

## Context and State

A card state machine typically keeps its workflow lifecycle at the top level and the standard BaseCard fields under `baseCardContext`:

```ts
export type State = BaseCardState<Lifecycle> & {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & {
    unmetCardPrerequisites: string[];
  };
  privateContext: PrivateContext;
};
```

The `lifecycle` omission is intentional: the reducer stores the workflow lifecycle once, then `getBaseCardContext` projects it into the public context. Prerequisite IDs remain the shared `BaseCardContext` field; do not omit and redeclare them with a card-specific copy.

`privateContext` is private by visibility, not by serialization. It may contain serializable card-internal UI/query data as well as callbacks and runtime services. Other cards must never depend on it. When another card needs a value, publish an intentional, typed projection through AppContext instead of moving that value into `baseCardContext`.

TanStack Query owns server-state caching, deduplication, cancellation, and refresh status. The hook projects the query result needed by its own UI into `privateContext`; it publishes only stable cross-card output to AppContext after the card's workflow confirms that output.

The shared `Lifecycle` union includes `forceUnlocked`. A card's graph should cover the states required by its workflow and any BaseCard display-state behavior it chooses to demonstrate. <CardName> includes `blocked -> forceUnlocked -> blocked` so its card info panel can describe the override. BaseCard owns the actual force-unlock UI state; it does not dispatch a force-unlock event into <CardName>'s reducer.

## BaseCard Contract

A migrated card entrypoint should pass the standard BaseCard context and runtime AppContext snapshot to BaseCard, then render the card's normal content as children:

```tsx
return (
  <BaseCard
    baseCardContext={card.baseCardContext}
    appContext={card.privateContext.appContext}
    blockedIntro={<Intro />}
    loadingContent={<CardLoading />}
    action={<CardAction />}
  >
    <CardContent baseCardContext={card.baseCardContext} privateContext={card.privateContext} />
  </BaseCard>
);
```

BaseCard selects content according to its display lifecycle:

- `loading`: render `loadingContent` or the default spinner.
- `blocked`: always render the card's `Intro` through the required `blockedIntro={<Intro />}` prop, followed by prerequisite links and BaseCard's force-unlock control; use `blockedContent` to replace the default prerequisite list when needed.
- `forceUnlocked`: render BaseCard's undo notice and the card children. The underlying prerequisite IDs remain unmet.
- Other lifecycle states: render the card children.

Pass the AppContext snapshot when BaseCard needs registered card titles for prerequisite links. It is a read-only snapshot, not the store or a dispatch channel.

## Prerequisites: Card-Level vs. Action-Level

**Important distinction for developers (internal architecture):**

There are two fundamentally different types of prerequisites that drive different UX behaviors:

### Card-Level Prerequisites
- **Definition:** Preconditions that make the entire card unusable and must be satisfied before the card UI is visible.
- **Examples:** Missing Azure account login, missing GitHub repository selection, missing subscription.
- **Result:** Card enters `blocked` lifecycle state → entire card is hidden; only `blockedIntro` is shown via BaseCard.
- **Implementation:** Card-level prerequisites are stored in `baseCardContext.prerequisiteIds` and checked via the shared `checkPrerequisites` helper.

### Action-Level Prerequisites
- **Definition:** Preconditions required only to execute a specific action (like "run", "save", "deploy") but do not block the card itself.
- **Examples:** Missing Azure RBAC roles, missing consent scopes, unregistered resource providers, missing service principal access.
- **Result:** Card remains `ready` or other non-blocked state → entire card UI is visible and interactive.
- **Implementation:** Action-level prerequisites are checked via `useCardResourceAccessV2()` or card-specific access checks (e.g., `useRbacCheck()`); they report status as "ready", "warning", or "error".

**When to use each:**
- Use **card-level prerequisites** when the user cannot meaningfully interact with the card at all without the prerequisite (e.g., no account = no subscriptions to pick).
- Use **action-level prerequisites** when the user can inspect and configure the card, but a specific operation (like creating resources or assigning roles) requires additional permissions or setup that may be fixable within the card's context (e.g., missing RBAC roles can be granted by a tenant admin, then rechecked).

**UI vs. Internal Terminology:**
- **In code and architecture:** Use precise terminology: "card-level prerequisites" vs. "action-level prerequisites" to be explicit about scope and behavior.
- **In the UI:** Always label panels and messages as "Prerequisites" or "Required permissions" without exposing the internal distinction. The user does not need to know whether a gap blocks the card or just an action—they only need to know what to fix before proceeding. Cards naturally expose the difference through their UX: card-level prerequisites hide the UI; action-level prerequisites show warnings and disable buttons.
- **Example:** A Prerequisites panel showing both card selections and access checks is correct; the user sees one unified list of what's needed. Do not create separate "Card Prerequisites" and "Action Requirements" labels in the UI.

## State Machine Pattern

Define the card's state, events, initial state, graph, transition guard, and reducer in `stateMachine.ts`.

- Keep events focused on card-owned workflow and data changes.
- Store standard prerequisite IDs and unmet IDs in `baseCardContext`.
- Make prerequisite edits return a new `baseCardContext` object and a new `prerequisiteIds` array.
- Use `canTransition` both in UI controls and in the reducer so disabled controls are not the only guard.
- Treat BaseCard's force-unlock display as separate from whether prerequisites are met; do not set `done` or publish `complete` because the user force-unlocked the card.
- Derive BaseCard summary and completion fields from the reducer/query state in `getBaseCardContext` rather than maintaining duplicate values.
- Keep domain records, query loading/error state, form inputs, and card commands out of `baseCardContext`.

<CardName>'s core events illustrate the pattern:

- `card-prerequisite`: update a selected prerequisite and return to loading.
- `sync-card-prerequisites`: store the latest result from the shared prerequisite check and return to loading.
- `check-prerequisites`: when loading completes, choose ready or blocked from the current unmet-ID list.
- `transition`: apply a user-requested workflow transition only when allowed.

## Hook Pattern

The card hook connects the pure state machine to React and AppContext:

1. Subscribe to AppContext with `useSyncExternalStore`.
2. Initialize the reducer with the card's initial state.
3. Call the shared `checkPrerequisites(appContext, baseCardContext)` and dispatch a sync event only when its result changes.
4. If the workflow is loading, schedule the card's prerequisite-check event in an effect and cancel the timer on dependency changes or unmount.
5. Publish the card's title, workflow status, and only the typed domain output required by other cards to AppContext in an effect.
6. Return `{ baseCardContext, privateContext }` to the entrypoint.

This is a two-key return contract, not a suggestion:

```ts
interface UseCard {
  baseCardContext: BaseCardContext<Lifecycle>;
  privateContext: {
    appContext: ReturnType<AppContext["getSnapshot"]>;
    // Card-specific runtime state, services, and callbacks.
  };
}

return { baseCardContext, privateContext };
```

Do not add card-specific fields beside `baseCardContext` or `privateContext`. A field used only by this card's component belongs in `privateContext`; a public serializable value belongs in `baseCardContext` (and, if needed by other cards, in the typed AppContext publication). This keeps component props uniform, makes ownership reviewable, and prevents legacy hook-shaped objects from entering migrated cards.

For every migrated hook, assert the exact top-level shape in a test:

```ts
expect(Object.keys(card)).toEqual(["baseCardContext", "privateContext"]);
```

Do not put the shared prerequisite matching algorithm in BaseCard's render path. Hooks and state-machine helpers need the result before rendering in order to gate operations and lifecycle transitions. BaseCard consumes that result to present blocked UI.

## Folder and File Names

Choose one canonical PascalCase `<CardName>` and use it consistently for the card folder, component filename, hook filename, and hook result type:

```text
cards/<CardName>/
  <CardName>.tsx
  use<CardName>.ts
```

Use `.tsx` for the hook file only if it contains JSX; otherwise use `.ts`. For example, <CardName> is organized as `cards/<CardName>/<CardName>.tsx` and `cards/<CardName>/Use<CardName>.ts`, and its hook result type is `Use<CardName>`. Do not use a different shortened or legacy name for the folder or paired files.

## Component Pattern

**→ See [ProtoCard](/zeninstallerPvt/ui/corp-src/cards/ProtoCard/ProtoCard.tsx) for a complete working example of every pattern below.**

- Every primary-design card implementation file follows ProtoCard's explicit top-level component shape and order:
  1. `Intro` for card-specific introduction content; every card must pass `<Intro />` to BaseCard as `blockedIntro`, so the intro remains visible when blocked. _(See ProtoCard.tsx: Intro)_
  2. `PrerequisitesPanel` when the card needs an editable prerequisite/lifecycle panel. _(See ProtoCard.tsx: PrerequisitesPanel)_
  3. `ResultsPanel` when the card needs a diagnostic/results panel. _(See ProtoCard.tsx: ResultsPanel)_
  4. `CardContentMain` to compose the intro, any panels, and the card's action content. _(See ProtoCard.tsx: CardContentMain)_
  5. `CardEntrypoint` to call the card hook and wrap `CardContentMain` in BaseCard. Must be a proper React component with the shared `CardEntrypointProps` from BaseCard. _(See ProtoCard.tsx: CardEntrypoint)_
  6. A default export of `CardEntrypoint`.
- The card implementation module exposes only that default export. Keep `Intro`, panels, `CardContentMain`, and other implementation details private; do not add named exports for test access.
- **CardEntrypoint must use CardEntrypointProps from BaseCard:** Import with `import BaseCard, { type CardEntrypointProps } from "../../components/BaseCard"`. Declare the component as `function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement`. This shared interface ensures consistency across all cards and enables React to properly instantiate the component via JSX syntax (e.g., `<CardName appCtx={appContext} />`). Do not define a local Props interface or use arrow functions that bypass the standard pattern.
- `PrerequisitesPanel` and `ResultsPanel` are optional. If implemented, both use the same destructured `UseCard` prop shape; neither creates another context contract or accepts pieces of the context as separate props.
- Keep `CardEntrypoint` small: call the card hook, render BaseCard, and pass normal content as children. Do not put reducer logic or whole panel implementations in the entrypoint.
- Pass `baseCardContext` to panels that need the standard BaseCard lifecycle or metadata.
- Pass `privateContext` to card components that need internal query/UI state, commands, dispatch, or runtime services.
- Compose normal card content in this order: intro, prerequisites panel, action content, results panel.
- Prerequisites contain inputs and access/consent checks needed before an operation. Action content contains the operation button plus its run progress, step output, failures, and retry controls. Run output is not the Results panel.
- Results contain persistent outputs, such as variables saved to the selected GitHub environment, along with their save/refresh controls and validation.
- Use `CollapsiblePanel` for prerequisite and results panels. Each panel expands automatically when it has outstanding actions and otherwise defaults to collapsed, except for the completion and error rules below. When the relevant lifecycle or attention state changes, apply its expansion default; allow manual toggling while that state is unchanged.
- When a card is initially rendered in `complete` (green), including after reload, its Results panel opens by default so the user can inspect the confirmed outputs, even when no work remains. Reopen Results on every transition into `complete`, including after the user previously collapsed it. Allow manual collapse while the card remains complete. Completion takes precedence over the normal collapse-with-no-outstanding-actions default.
- For errors, reveal the section owning the error: open Results for card-result errors (including persistence or result-verification failures), open Prerequisites for prerequisite errors, and keep operation-step errors visible in the action content. Do not open Results solely because an unrelated prerequisite or step failed, move step output into Results, or imply that saving results failed when the operation has not produced any.
- While an intermediate step has failed but automatic retries remain, keep the card in its in-progress lifecycle and show the step error and retry progress in the action content. Enter the card-level `error` state (red) only when retries are exhausted or the failure is terminal/non-retryable. This rule does not require adding automatic retries to a workflow that does not have them.
- In the ProtoCard simulation, `ready` represents prerequisite work, `commit` represents results awaiting confirmation, and `complete` reveals the confirmed results. Its generic `error` simulation represents a card-result error and opens Results. Real cards derive attention from their own missing inputs, access gaps, unsaved outputs, or invalid saved results, and apply the completion/error-ownership defaults separately.
- Missing generated results before the operation has run are an empty state, not an error or an unsaved-results warning. Show save/missing-output warnings only for generated output awaiting persistence or existing saved configuration needing repair.
- Keep panels mounted while collapsed so draft state and automatic saving continue to work.
- Keep card-specific UI in small components such as prerequisite panels, results, intro, and actions.
- Always provide `blockedIntro={<Intro />}`. Use BaseCard's `blockedContent` and `loadingContent` slots rather than copying shared blocked/loading controls into each card.
- State diagrams shown inside the card info panel should reflect the card's state graph. A custom diagram layout is optional; the default StateDiagram layout can be used when no card-specific arrangement is needed.

Use the card hook's result type consistently for the optional panels and main content. In the example below, `UseCard` is a placeholder for that type; <CardName> names it `Use<CardName>`.

```tsx
function PrerequisitesPanel({ baseCardContext, privateContext }: UseCard) {
  // Optional component: prerequisite controls and lifecycle diagnostics.
}

function ResultsPanel({ baseCardContext, privateContext }: UseCard) {
  // Optional component: read-only state/context diagnostics.
}

function CardContentMain({ baseCardContext, privateContext }: UseCard) {
  return (
    <>
      <Intro />
      <PrerequisitesPanel baseCardContext={baseCardContext} privateContext={privateContext} />
      {/* Card-specific action content */}
      <ResultsPanel baseCardContext={baseCardContext} privateContext={privateContext} />
    </>
  );
}

/**
 * CARD ENTRYPOINT
 *
 * React component that calls the card hook and renders BaseCard.
 * Uses CardEntrypointProps from BaseCard for consistency across all cards.
 * Type the entrypoint as a React component (function), not a bare function that returns ReactElement.
 */
function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const card = useCard(appCtx);
  return (
    <BaseCard baseCardContext={card.baseCardContext} appContext={card.privateContext.appContext}>
      <CardContentMain baseCardContext={card.baseCardContext} privateContext={card.privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
```

Import `CardEntrypointProps` from BaseCard:

```ts
import BaseCard, { type CardEntrypointProps } from "../../components/BaseCard";
```
```

When a panel is omitted, omit its function and its invocation from `CardContentMain`; preserve the remaining structure and prop shape.

## Migration Checklist

1. Define the card's domain lifecycle union and state graph.
2. Define reducer state with one top-level workflow lifecycle and a `baseCardContext` containing only the standard BaseCard fields.
3. Keep card-internal state, query projections, runtime dependencies, commands, and dispatch in `privateContext`.
4. Implement a pure reducer, transition guard, summary projection, and card-specific events.
5. Return exactly `{ baseCardContext, privateContext }`; move legacy top-level fields into `privateContext` and add an exact-shape assertion.
6. Subscribe to AppContext in the card hook, call the existing shared prerequisite checker, and publish only explicitly shared typed outputs to AppContext.
7. Ensure unmet prerequisite IDs are stored once in `baseCardContext` and drive blocked/ready transitions.
8. Render the card through BaseCard, passing its AppContext snapshot and always providing `blockedIntro={<Intro />}`; add loading/content overrides only when needed.
9. Remove duplicate card-level blocked panels and force-unlock handlers; BaseCard owns those shared behaviors.
10. Add reducer/transition tests, BaseCard blocked/force-unlock tests, and UI tests for prerequisite selection, live AppContext updates, and normal content rendering.
11. Verify no other card reads `privateContext` or card-specific fields from `baseCardContext`; cross-card dependencies must use AppContext.
12. Verify the card publishes its actual workflow lifecycle, not BaseCard's temporary force-unlocked display state.

## Validation

From `zeninstallerPvt/ui`, run the shared focused suites and type/lint checks:

```powershell
pnpm exec tsc -b
pnpm exec eslint corp-src/cards/<CardName> corp-src/components/BaseCard.tsx
pnpm exec vitest run corp-src/test/basecardlifecycle.test.ts
pnpm exec vitest run corp-src/cards/<CardName>/test
```

<CardName> also has colocated tests and a local Vitest config. Run those with:

```powershell
pnpm exec vitest run --config corp-src/cards/<CardName>/vitest.config.ts
```

Keep card-specific tests in the card's `test` folder so the normal UI Vitest configuration discovers them. Cross-card tests remain in `corp-src/test`.

## BaseGithubActions: Deployment Stage Cards

[BaseGithubActions](../components/baseGithubActions/BaseGithubActions.tsx) is the specialized base component for GitHub Actions deployment stage cards (e.g., GaSubscriptionBudget, GaCloudFront). It uses BaseCard internally for card presentation and extends the standard contract to handle deployment operations.

### Entry Pattern

BaseGithubActions cards follow the **appCtx-first** entry pattern like BaseCard cards:

```ts
// config.ts
export const GA_STAGE_CARD_ID = "stage_GA_StageName" satisfies CardId;

// GaStageName.tsx — wrapper component
import BaseGithubActions, { BaseGithubActionsEntrypointProps } from "../../components/baseGithubActions/BaseGithubActions";

type Props = Omit<BaseGithubActionsEntrypointProps, "stageDef">;

export default function GaStageName(props: Props) {
  return <BaseGithubActions {...props} stageDef={GA_STAGE} />;
}
```

The wrapper:
- Receives `BaseGithubActionsEntrypointProps` (which includes `appCtx: AppContext`)
- Omits the `stageDef` prop (provided by the wrapper itself)
- Passes all props plus the stage-specific `stageDef` to BaseGithubActions

### Access Checking Hook

[useBaseGithubActionsAccess](../components/baseGithubActions/useBaseGithubActionsAccess.ts) consolidates permission and provider checks into a single hook:

```ts
const accessContext = useBaseGithubActionsAccess({
  stageDef,
  variableValues,
  azureAccount,
});
// Returns: { managementAccess, planAccess, planAppError, providers }
```

This hook:
- Checks management permissions for the stage's Azure resources
- Checks plan app service principal access to the Terraform state location
- Checks for unregistered Azure resource providers
- Returns typed results for the content component to consume

The hook pattern allows access checking logic to remain centralized and reusable, while the component focuses on presentation and user interaction.

### Error Handling

BaseGithubActions logs technical errors to the console with the `base_github_actions` card ID prefix (`[base_github_actions]`) and displays user-friendly messages in the UI. Error formatters follow the same pattern as BaseCard cards: map exceptions to contextual, non-technical text.

### Differences from BaseCard

- **Scope:** BaseGithubActions manages a single deployment **stage** (plan + deploy cycle), not an independent card workflow. Prerequisite checks, variable state, and remote terminal integration are built-in.
- **Props:** BaseGithubActionsEntrypointProps includes 25+ props for stage operation, variable management, and permission checking. This is intentional: stages encapsulate complex deployment orchestration that BaseCard alone does not cover.
- **State Machine:** Currently, state is managed via props and internal component state. Future refactoring may extract this into a reducer like BaseCard cards, but the current approach prioritizes code clarity and iterative deployment-stage development.
- **Access Checking:** Consolidated into `useBaseGithubActionsAccess()` for single-source-of-truth permission logic. All stage-specific access rules are centralized in this hook.
- **Shared Rules:** Like BaseCard, BaseGithubActions applies shared prerequisite evaluation and publishes to AppContext for cross-card coordination.

### Design Rule Summary

✅ BaseGithubActions cards **must** receive `appCtx` as the first prop in their wrapper component.  
✅ Card wrappers **must** use `Omit<BaseGithubActionsEntrypointProps, "stageDef">` to avoid prop conflicts.  
✅ Error logging **must** use the `[base_github_actions]` prefix or card-specific error formatters.  
✅ GA card IDs **must** follow the pattern `stage_GA_<StageName>` and be defined in `config.ts`.  
✅ Permission and provider checks **must** use `useBaseGithubActionsAccess()` hook instead of calling access hooks directly.
