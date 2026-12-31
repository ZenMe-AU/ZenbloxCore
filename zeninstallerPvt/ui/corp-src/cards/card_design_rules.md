# Card Design Standards

## AI Agents, DO NOT CHANGE THIS FILE without first discussing any proposed changes with a human and obtaining explicit instruction for each change to this and any other design files. We follow explicit SDLC, design changes and code changes never happen in one step, there's always a review of the design before code changes are made.

**🔵 START HERE: Prefer [ProtoCard](./ProtoCard/ProtoCard.tsx) as your template when building new cards with BaseCard.**
ProtoCard demonstrates most of the card structure with detailed developer directives.

This document describes the card architecture demonstrated by ProtoCard and gives a migration guide for cards moving to the BaseCard model.

When creating or refactoring a card, follow the [State and Error Handling Guide](./STATE_AND_ERROR_HANDLING_GUIDE.md) for state management, error capture, issue prioritisation, console logging, and section error boundaries.

BaseCard is the primary base design, and ProtoCard is the preferred standard for new cards using it. [BaseGithubActions](../components/baseGithubActions/README.md) is the specialised base design for GitHub Actions cards; it uses BaseCard for card presentation. The ProtoCard contract below describes the primary design, not the existing specialised GA card interface. See the [UI design decision](../../README.md#design-decisions).

## Design Goals

- The application follows a modular, domain-driven design: reusable components are composed into self-contained cards, with each card representing a clear domain boundary. Cards are themselves reusable components, designed to be portable, composable and reusable.
- Shared functionality belongs to a clearly defined, purpose-named reusable component. Sharing is exceptional and requires explicit approval, a design document and clearly defined test cases.
- BaseCard owns shared card presentation: expansion, status chrome, loading and blocked content, force-unlock display, and the card info panel.
- `AppContext` is the only cross-card contract. A card explicitly publishes the smallest typed projection that another card needs. It owns the card registry and the typed shared data cards publish for other cards to consume, including titles and lifecycle/status needed for prerequisite discovery and checks.
- `baseCardContext` is the public BaseCard state consumed by the entrypoint and card UI.
- `useXXX` is the hook (or private context) of the card-local runtime model (services, callbacks, workflow/UI state, baseCard context, and current appContext snapshot); This hook and private context is one and the same, not sub-objects of each other. The hook is not the cross-card publication contract, that's within app context.
- Shared rules, especially prerequisite evaluation, have one implementation.
- **Error handling:** Cards must construct user-friendly, contextual messages and recovery guidance appropriate for each error type in the owning UI component or its local presentation formatter. In addition to a clear error description, Hooks, API helpers and state machines must provide sanitised typed error information and structured parameters, not only preformatted prose for the UI to decode. Do not (without explicit design instructions) infer links, layout, actions or behaviour by splitting, regex-matching or inspecting formatted text from upstream components. The actual caught error must be logged to the console and telemetry, known sensitive information must be sanitised, for example tokens from servers, or secrets input from the UI before logging. See the State and Error Handling Guide for details.
- **Correlation ID:** Create a correlation ID in the event handler of each user action that starts work, and pass it explicitly through state machine events, hook actions, API helpers, token requests and HTTP calls. Include it in every log and telemetry event. Introduce it in every card refactor. See [Correlation ID per User Action](../../../../Documentation/Decisions/correlation-id.md).- **Permission guidance:** Describe the access required and guide users to obtain or activate it through Entra or PIM when appropriate, without telling them to ask an administrator to perform the action. Do not imply that a role is eligible or activation is guaranteed.
- **Touch and compact layout:** Design cards for finger touch: make buttons and other interactive targets large enough to tap reliably, with sufficient horizontal and vertical separation from other interactive controls. Limit unnecessary whitespace around non-interactive content so information fits on small screens without sacrificing readability.

## Ownership

### Application Ownership Boundary

The application owns composition and application-wide integration. Playwright functional UI tests that exercise multiple cards together belong to the application boundary; tests focused on one card or component belong to that owner.

**Application startup checks:** Before loading the dashboard or cards, the application must have valid configuration. Missing or invalid configuration blocks startup with an application-unavailable error and console diagnostics. Log connection or monitoring initialisation failures to the console, but do not block startup when configuration is valid. Additional startup checks may be added over time.

#### AppContext

- **Card registry and static card IDs:** `SharedCardDataById` is the source of truth for registered card IDs. Derive `AppContextCardId` from this registry; do not maintain a parallel ID union for new cards.
- **Cross-card data:** Cards publish only the smallest typed projection another card needs. Prerequisite consumers read the registry's titles, lifecycle/status, and shared data.
- **Permissions:** Each initialised card exposes `permissions`. Publish existing card declarations without changing access checks; `partial` means the listing has not been audited for completeness, and `not-declared` means no listing has been published, not that no permissions are required. Azure token scopes, resource access and plan-application Graph permissions are distinct; GitHub OAuth scopes apply to OAuth sign-in, not necessarily a supplied PAT. Resource-dependent listings can change with card settings. They are not evidence of consent or authority.
- **First consent:** Cards publish their needed delegated token and `appConsent` scopes for their operations and prerequisite checks, including `RoleManagement.Read.Directory` in `appConsent` when checking Entra roles. Azure Login uses these declarations at tenant validation to request all required consent in one go.
- **Additional consent:** If consent is missing, a card may request additional consent only after first confirming that the selected user, in the selected tenant and for the exact requested permissions, can provide consent before requesting it. Signing in, clicking an action, or holding an Azure subscription role is not confirmation of Entra consent authority. If authority is missing or cannot be verified without ungranted permissions, do not open a consent prompt; explain the required access or PIM activation and allow a silent recheck. Azure Login V2 follows its [card-specific consent request standard](./AzureLoginV2/README.md) instead.
- **Private data:** Keep callbacks, dispatch, local workflow state, and card-only UI data out of AppContext.

### UI Component Boundary

UI components live in their own folders under `components`, and cards live in their own folders under `cards`. Each owns its implementation, public contract, unit tests, integration tests, UI tests and snapshots. Keep component-specific tests and snapshots in the owning component's folder. All shared components require explicit approval, a design document in their folder and clearly defined test cases.

#### Shared UI component: BaseCard

- **Shared presentation:** Own expansion, status chrome, loading and blocked content, prerequisite links, the force-unlock display override, and the card info panel.
- **Override behavior:** Cards may provide intro or content slots. Force-unlock is available only while the card's underlying lifecycle is `blocked`. An opted-in card exposes its force-unlock state in `baseCardContext`; BaseCard owns applying and clearing the display override. The override may bypass settled prerequisite incompletion and expose available prerequisite data, while retaining the actual unmet prerequisites. It must not bypass prerequisites that are unregistered or still `loading`, complete upstream cards, supply missing data, or bypass access checks. When the underlying lifecycle leaves `blocked`, BaseCard must clear the force-unlock state for both controlled and display-only overrides. Returning to `blocked` must not restore a previous override; the user must explicitly force-unlock again.
- **Shared rule:** Prerequisite matching is implemented once in `checkPrerequisites`; cards do not reimplement it.

#### Card subcomponent: state machine

- **Workflow state:** Own card-specific events, transitions, and transition guards.
- **Card ID and title constants:** Define `cardId` and `cardTitle` as top-level `const` values in the state machine file. Use these constants in all state configuration, logging, and cross-card identification. This ensures card identity can be changed in one place and is consistent for console debugging and error reporting.
- **Public BaseCard projection:** Keep card ID, title, prerequisite IDs, unmet prerequisite IDs, summary, lifecycle, state-machine snapshot, and completion data under `baseCardContext`. The hook return type (the private context of the hook) references this projection; do not duplicate its fields there.

#### Card subcomponent: hook

- **Hook return type:** Define the card hook's return type (e.g. `UseAccessPassV2`) in types.ts. This is the canonical contract for the card's local runtime state. The hook return type is the private context of the hook.
- **Hook return contract:** The hook returns the hook return type directly (not wrapped). Components receive this hook return type (the private context of the hook), sometimes called `privateContext` as a variable name.
- **Runtime wiring:** Subscribe to AppContext with `useSyncExternalStore`, evaluate prerequisites with the shared `checkPrerequisites` helper, and dispatch reducer events.
- **Card-local model:** The hook owns all fetched collections, selections, loading/error flags, query projections, commands, callbacks, and dispatch. Include references to the current `baseCardContext` and AppContext snapshot.
- **State subset:** If a component (e.g. `State.card`) owns only a subset of the hook return type, use `Pick<HookReturnType, ...>` to derive from the canonical definition instead of duplicating shape.
- **JSDoc per property:** Document each property with:
  - What it represents (data, state, callback, etc.)
  - Where it's set (which event, query result, computed value)
  - Where it's implemented (which file/function)
- **Function linking:** For callback properties, include `@see` JSDoc tags pointing to their implementation file and location.
- **Publication:** Publish the card's title, lifecycle/status, and typed cross-card projection to AppContext after render.
- **Publication boundary:** Private context is not shared automatically; only explicitly published AppContext data is available to other cards.
- **Direct imports:** When importing the hook, perform direct import of any functions on the hook rather than destructuring them. This enables IDE navigation and clearer traceability.

#### Sensitive data handling

- **Classification:** Apply the repository's [data classification annotations](../../../../Documentation/Decisions/data-classification.md). Use distinct TypeScript branded types named `SensitivePii` and `SensitiveSecret` to identify the applicable categories in card-owned code; data can belong to both. Keep types card-local unless sharing is explicitly approved.
- **Retention:** Keep sensitive data in a card-owned closure or a class `#private` field. Provide accessors only where needed. Neither a brand nor a private field protects a raw value after it has been returned or passed elsewhere. In exceptional cases a shared sensitive-field wrapper such as `SensitiveToken` can be used when a secret must be exported, it then rely on consumers to treat it with care. 
- **Private Hook interface:** Do not expose secret values, their refs or wrappers, or accessors that return them through the hook return type (`privateContext`), by exception use `SensitiveToken`. Sensitive PII may be exposed when it's needed to be available for the UI or diagnostics.
- **App Context:** Do not publish secret values or their wrappers to AppContext, by exception use `SensitiveToken`. Necessary use at boundaries such as authenticated requests or approved browser storage still requires careful handling. Everything except `SensitiveToken` on App context may be logged. 

#### Card subcomponents: UI

- **Card-specific UI:** Own panels, forms, actions, and domain presentation using `baseCardContext` plus the hook return type (the private context of the hook).

#### Card quality and roadmap

Each card maintains `<cardname>-quality-review.md` in its own folder as the record of its known quality gaps, bugs, enhancements and roadmap tasks with enough context and evidence to understand and verify each item. Keep the review current: revalidate existing items during each review and remove resolved gaps, implementation-status markers are not required.

### Internal Component Boundary

Non-UI shared components live in their own purpose-named folders, such as `auth` or `monitor`, rather than generic holding folders such as `hooks`, `config` or `api`. Each owns its implementation, public contract, design document, unit tests and integration tests in its folder. Shared components require explicit approval and clearly defined test cases.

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

`card` (the hook return type, the private context of the hook) is private by visibility, not by serialization. It may contain serializable card-internal UI/query data as well as callbacks and runtime services. Other cards must never depend on it. When another card needs a value, publish an intentional, typed projection through AppContext instead of moving that value into `baseCardContext`.

BaseCard's card info appears below card content and contains independently collapsible state diagram, dependency diagram, and context sections. The context section stacks the hook return type (the private context of the hook) and `baseCardContext` beside `appContext`, with horizontal scrolling on narrow screens. Each uses `@uiw/react-json-view` with collapsible JSON nodes. The hook context viewer excludes `dispatch` and the other separately displayed context references. `SensitiveToken` most not be displayed, while all other fields are excpected to the displayed regardless of whether they are sensitive or PII.

TanStack Query owns server-state caching, deduplication, cancellation, and refresh status. The hook projects the query result needed by its own UI into the hook return type (the private context of the hook); it publishes only stable cross-card output to AppContext after the card's workflow confirms that output.

The shared `Lifecycle` union includes `forceUnlocked` for BaseCard's display override; it is not a card workflow state. A card's graph should cover the states required by its workflow and any BaseCard display-state behavior it chooses to demonstrate. <CardName> includes `blocked -> forceUnlocked -> blocked` to describe toggling the override while the underlying lifecycle remains blocked, not a workflow transition. BaseCard owns the actual force-unlock UI state, clears it when the underlying lifecycle leaves `blocked`, and does not dispatch a force-unlock event into <CardName>'s reducer.

## BaseCard Contract

A migrated card entrypoint should pass the standard BaseCard context and runtime AppContext snapshot to BaseCard, then render the card's normal content as children:

```tsx
return (
  <BaseCard
    baseCardContext={card.baseCardContext}
    appContext={card.appContext}
    privateContext={card}
    blockedIntro={<Intro />}
    loadingContent={<CardLoading />}
    action={<CardAction />}
  >
    <CardContent privateContext={card} />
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
- **Read and change access:** Separate the permissions and token scopes needed to read and verify the environment from those needed to create, update or deploy it. Access warnings must allow an explicit user attempt as described in [RBAC, authentication and authorization](#rbac-authentication-and-authorization). Permissions required by the deployed environment itself remain part of verification.

**When to use each:**
- Use **card-level prerequisites** when the user cannot meaningfully interact with the card at all without the prerequisite (e.g., no account = no subscriptions to pick).
- Use **action-level prerequisites** when the user can inspect and configure the card, but a specific operation (like creating resources or assigning roles) requires additional permissions or setup that may be fixable within the card's context (e.g., missing RBAC roles can be granted by a tenant admin, then rechecked).

**UI vs. Internal Terminology:**
- **In code and architecture:** Use precise terminology: "card-level prerequisites" vs. "action-level prerequisites" to be explicit about scope and behavior.
- **Code naming:** Include `card` or `action` in prerequisite-related identifiers to make their scope clear. Add a role term—such as IDs, definitions, unmet set, or assessment—when useful, and avoid ambiguous generic names when both scopes are present. These labels guide names, comments, and code structure; they do not require a combined prerequisite object.
- **In the UI:** Always label panels and messages as "Prerequisites" or "Required permissions" without exposing the internal distinction. The user does not need to know whether a gap blocks the card or just an action—they only need to know what to fix before proceeding. Cards naturally expose the difference through their UX: card-level prerequisites hide the UI; action-level access checks show warnings while allowing explicit user attempts under the RBAC rules below. Other action prerequisites may still disable buttons.
- **Example:** A Prerequisites panel showing both card selections and access checks is correct; the user sees one unified list of what's needed. Do not create separate "Card Prerequisites" and "Action Requirements" labels in the UI.

## RBAC, authentication and authorization

1. **Distinguish authentication from authorization.** Authentication (AuthN) establishes who is signed in; authorization (AuthZ) determines what that identity may do. Distinguish sign-in/token failures, missing consent, missing permissions and checks that could not establish access.

2. **Check before access is needed.** Pre-emptively check authentication and authorization prerequisites and present gaps or inconclusive checks as actionable warnings. Allow users to explicitly run or re-run despite those warnings; the operation's actual result may clarify the requirement. A user choosing to proceed does not establish access or grant permissions.

3. **Failures during operations are errors.** If authentication or authorization fails when access is actually needed, report an error in the owning operation. Preserve completed work, identify the affected step and provide recovery and retry actions. Earlier warnings must not prevent an explicit retry.

4. **Use least privilege.** Declare the narrowest permissions and scopes needed for each operation, separating read/verification from write/change requirements. Where requirements are uncertain, start with a restrictive candidate and validate against the actual operation. Investigate denials; never automatically broaden access. Follow the [Privileged Access Management](../../../../Documentation/EnterpriseArchitecture/privileged-access-management.md) principles.

5. **Read on card load to inform updates.** Read the current state when the card loads and show the results so users can decide whether to perform an update. Updates apply explicit changes using last-write-wins semantics; they do not depend on the card-load read as a concurrency guard. A failed read must be shown as unknown, not absent, and users must be able to proceed explicitly despite that uncertainty. A user choosing to proceed must not cause the card to fabricate a read result or bypass service-enforced authorization.

6. **Keep completion independent of change access.** Missing write access must not invalidate independently verified completion. Even if the user chooses to proceed despite the check, the output must be clear whether Update succeeded and whether the result was read and verified. Follow explicitly approved card policies regarding successful updates that are still awaiting manual verification.

7. **Provide structured recovery guidance.** Carry typed failure kinds, operation purpose, affected scopes and required permissions to the owning UI. Guide users through sign-in, Entra or PIM without assuming eligibility or consent authority. Rechecks remain silent; interactive sign-in, consent and elevation require explicit user actions and applicable authority checks.

8. **Trusted backend security** The solution relies on the backend systems security models and do not implement an additional security gate. Therefore users are allowed to ignore warnings and continue with actions if they wish. Outcomes are simply and clearly reported to enable users to choose corrective actions where needed.

## State Machine Pattern

Define the card's state, events, initial state, graph, transition guard, and reducer in `stateMachine.ts`.

- **Registration and chained loading:** A card's first registered BaseCard lifecycle must be `loading`. It must remain `loading` while any card-level prerequisite is not yet registered or is itself `loading`. Once all prerequisites are registered and no longer loading, evaluate whether they are complete and apply the card's own lifecycle rules. A settled but incomplete prerequisite may then cause the card to transition to `blocked`.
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
- `check-prerequisites`: after every prerequisite is registered and no longer loading, choose ready or blocked from the current unmet-ID list.
- `transition`: apply a user-requested workflow transition only when allowed.

## Hook Pattern

The card hook connects the pure state machine to React and AppContext:

1. Subscribe to AppContext with `useSyncExternalStore`.
2. Initialize the reducer so the first registered BaseCard lifecycle is `loading`.
3. Distinguish pending prerequisites (not registered or still `loading`, listed in `pendingCardPrereqIds` from `useCardAppContext`) from settled unmet prerequisites; pending prerequisites keep this card in `loading`. Check `pendingCardPrereqIds` first, because `unmetCardPrerequisites` still includes those IDs.
4. Call the shared `checkPrerequisites(appContext, baseCardContext)` and dispatch a sync event only when its result changes. Resolve to `ready` or `blocked` only after all card-level prerequisites are registered and no longer loading.
5. If the workflow is loading, schedule the card's prerequisite-check event in an effect and cancel the timer on dependency changes or unmount.
6. Publish the card's title, workflow status, and only the typed domain output required by other cards to AppContext in an effect.
7. Return the card-local runtime model directly to the entrypoint; the hook return is the private context.

The hook return includes both context references and card-specific fields at the top level:

```ts
interface UseCard {
  baseCardContext: BaseCardContext<Lifecycle>;
  appContext: ReturnType<AppContext["getSnapshot"]>;
  // Card-specific runtime state, services, and callbacks.
}

return { baseCardContext, appContext, /* card-specific fields */ };
```

Card-specific fields belong directly in the hook return, not in a nested `privateContext` wrapper. Keep `baseCardContext` to standard BaseCard fields and publish any cross-card output through AppContext.

For every migrated hook, test that the context references are available directly:

```ts
expect(card).toHaveProperty("baseCardContext");
expect(card).toHaveProperty("appContext");
```

Do not put the shared prerequisite matching algorithm in BaseCard's render path. Hooks and state-machine helpers need the result before rendering in order to gate operations and lifecycle transitions. BaseCard consumes that result to present blocked UI.

## Folder and File Names

Choose one canonical PascalCase `<CardName>` and use it consistently for the card folder, component filename, hook filename, and hook result type:

```text
cards/<CardName>/
  <CardName>.tsx
  use<CardName>.ts
```

Use `.tsx` for the hook file only if it contains JSX; otherwise use `.ts`. For example, <CardName> is organized as `cards/<CardName>/<CardName>.tsx` and `cards/<CardName>/use<CardName>.ts`, and its hook result type is `Use<CardName>`. Do not use a different shortened or legacy name for the folder or paired files.

## Coding Style

### Comments

Keep comments minimal. Explain intent or constraints that the code cannot convey; do not describe how the code works. Prefer concise, single-line comments at the end of the relevant code line. Use paragraph comments only above functions to describe their intent. Update affected comments when changing code.

## Styling and Theme

**The MUI theme is the single source of truth for colour, typography, and shape; `sx` is for layout and dynamic values only.** All typography formatting, colours, and styling must come from the theme, never hardcoded in component props or inline styles.

- **Typography variants:** Use predefined theme variants such as `sectionLabel`, `fieldLabel`, `body1`, `body2`, `subtitle1`, etc. Never hardcode `fontFamily`, `fontSize`, `fontWeight`, or colors within `sx`. For example, use `<Typography variant="sectionLabel">Section Title</Typography>` instead of `<Typography sx={{ fontSize: "1rem", fontWeight: 600 }}>Section Title</Typography>`.
- **Colours:** Use theme palette tokens such as `primary.main`, `success.main`, `text.secondary`, `divider`, never hex literals or raw `rgb()` values in `sx`.
- **Custom overrides:** When a component needs styling that doesn't match a theme variant, add the variant to `theme.ts`, never hardcode it in `sx`.
- **Layout and dynamic values:** Use `sx` only for layout (`display`, `flexDirection`, `gap`, `padding`, `margin`) and dynamic conditional styles. ESLint enforces this rule by blocking `hex` colors, `fontFamily`, and `fontSize` inside `sx` attributes in cards and components.
- **Section refresh:** Place `RefreshButton` beside the section label, keeping it finger-friendly and separated from other interactive controls. Give it a descriptive accessible name, such as "Refresh users". Use `iconOnly` when the text should be hidden. See [UI_UX.md](../../UI_UX.md) for the shared component's behavior.

## Component Pattern

**→ See [ProtoCard](./ProtoCard/ProtoCard.tsx) for the component structure; use the flat hook return contract below until ProtoCard is migrated.**

## Component Structure and Props Contract

The card hook returns its type (e.g. `UseAccessPassV2`), which is the hook return type (the private context of the hook). Components receive this as a property, often named `card` or `privateContext`. All card components receive the hook return type as the single primary parameter. It contains `baseCardContext`, `appContext`, `dispatch`, and all card-specific state. This keeps the component contract simple and maintains a single source of truth for card runtime state.

Every primary-design card implementation file follows ProtoCard's explicit top-level component shape and order:
  1. `Intro` for card-specific introduction content; every card must pass `<Intro />` to BaseCard as `blockedIntro`, so the intro remains visible when blocked. _(See ProtoCard.tsx: Intro)_
  2. `PrerequisitesPanel` when the card needs an editable prerequisite/lifecycle panel. _(See ProtoCard.tsx: PrerequisitesPanel)_
  3. `ResultsPanel` when the card needs a diagnostic/results panel. _(See ProtoCard.tsx: ResultsPanel)_
  4. `CardContentMain` to compose the intro, any panels, and the card's action content. _(See ProtoCard.tsx: CardContentMain)_
  5. `CardEntrypoint` to call the card hook and wrap `CardContentMain` in BaseCard. _(See ProtoCard.tsx: CardEntrypoint)_
  6. A default export of `CardEntrypoint`.

**Component responsibilities:**
- **Panels and main content:** Use `{ privateContext: UseCard }` to receive the hook return as a prop. Access `baseCardContext` via `privateContext.baseCardContext`.
- **CardEntrypoint:** Must use `CardEntrypointProps` from BaseCard. Import with `import BaseCard, { type CardEntrypointProps } from "../../components/BaseCard"`. Declare as `function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement`. This shared interface ensures consistency across all cards and enables React to properly instantiate the component via JSX syntax (e.g., `<CardName appCtx={appContext} />`). Keep it small: call the card hook, render BaseCard, and pass the hook return type (the private context of the hook) to child components. Do not put reducer logic or whole panel implementations in the entrypoint.
- **PrerequisitesPanel and ResultsPanel:** Optional. If implemented, both receive the hook return via `{ privateContext: UseCard }`. Access `baseCardContext` and other state through `privateContext`.
- **Pass the hook return type to all card components** that need internal query/UI state, commands, dispatch, or base card context metadata. `baseCardContext` is embedded within the hook return type (the private context of the hook), accessible via `privateContext.baseCardContext`.
- **Card-specific UI:** Own panels, forms, actions, and domain presentation using the hook return type (the private context of the hook).

**Panel content guidelines:**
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
- The card implementation module exposes only the default export (CardEntrypoint). Keep `Intro`, panels, `CardContentMain`, and other implementation details private; do not add named exports for test access.

**Component example:**
In the example below, `UseCard` is a placeholder for that type; <CardName> names it `Use<CardName>`.

```tsx
function PrerequisitesPanel({ privateContext }: { privateContext: UseCard }) {
  const { baseCardContext, dispatch } = privateContext;
  // Optional component: prerequisite controls and lifecycle diagnostics.
}

function ResultsPanel({ privateContext }: { privateContext: UseCard }) {
  const { baseCardContext } = privateContext;
  // Optional component: read-only state/context diagnostics.
}

function CardContentMain({ privateContext }: { privateContext: UseCard }) {
  return (
    <>
      <Intro />
      <PrerequisitesPanel privateContext={privateContext} />
      {/* Card-specific action content */}
      <ResultsPanel privateContext={privateContext} />
    </>
  );
}

/**
 * CARD ENTRYPOINT
 *
 * React component that calls the card hook and renders BaseCard.
 * Uses CardEntrypointProps from BaseCard for consistency across all cards.
 * Type the entrypoint as a React component (function), not a bare function that returns ReactElement.
 * 
 * The hook return is the private context. Its baseCardContext and appContext
 * properties are also passed separately to BaseCard.
 */
function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const card = useCard(appCtx);
  return (
    <BaseCard baseCardContext={card.baseCardContext} appContext={card.appContext} privateContext={card} blockedIntro={<Intro />}>
      <CardContentMain privateContext={card} />
    </BaseCard>
  );
}

export default CardEntrypoint;
```

Import `CardEntrypointProps` from BaseCard:

```ts
import BaseCard, { type CardEntrypointProps } from "../../components/BaseCard";
```

When a panel is omitted, omit its function and its invocation from `CardContentMain`; preserve the remaining structure and prop shape.

## Migration Checklist

1. Define the card's domain lifecycle union and state graph.
2. Define reducer state with one top-level workflow lifecycle and a `baseCardContext` containing only the standard BaseCard fields.
3. Keep card-internal state, query projections, runtime dependencies, commands, and dispatch in the hook return type (the private context of the hook).
4. Implement a pure reducer, transition guard, summary projection, and card-specific events.
5. Return the private context directly from the hook, including `baseCardContext`, `appContext`, and card-specific fields; test that the context references are top-level.
6. Subscribe to AppContext in the card hook, call the existing shared prerequisite checker, and publish only explicitly shared typed outputs to AppContext.
7. Ensure unmet prerequisite IDs are stored once in `baseCardContext` and drive blocked/ready transitions.
8. Render the card through BaseCard, passing its AppContext snapshot and always providing `blockedIntro={<Intro />}`; add loading/content overrides only when needed.
9. Remove duplicate card-level blocked panels and force-unlock handlers; BaseCard owns those shared behaviors.
10. Add reducer/transition tests, BaseCard blocked/force-unlock tests, and UI tests for prerequisite selection, live AppContext updates, and normal content rendering.
11. Verify no other card reads the hook return type (the private context of the hook) or card-specific fields from `baseCardContext`; cross-card dependencies must use AppContext.
12. Verify the card publishes its actual workflow lifecycle, not BaseCard's temporary force-unlocked display state.

## Validation

From `zeninstallerPvt/ui`, run the shared focused suites and type/lint checks:

```powershell
pnpm exec tsc -b
pnpm exec eslint corp-src/cards/<CardName> corp-src/components/baseCard
pnpm exec vitest run corp-src/integration/test/basecardlifecycle.test.ts
pnpm exec vitest run corp-src/cards/<CardName>/test
```

<CardName> also has colocated tests and a local Vitest config. Run those with:

```powershell
pnpm exec vitest run --config corp-src/cards/<CardName>/vitest.config.ts
```

Keep card and component unit, integration and UI tests and snapshots in the owning card or component's folder. Internal components own their unit and integration tests. Application-level tests cover application-wide integration, including Playwright functional UI tests that exercise multiple cards together. The shared lifecycle suite above is an existing cross-cutting suite; owner-specific tests in it belong with their owner.
