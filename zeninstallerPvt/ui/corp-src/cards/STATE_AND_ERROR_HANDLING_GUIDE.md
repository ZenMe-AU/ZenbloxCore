# State and Error Handling Guide

This guide describes the common approach to card state, error capture, issue prioritisation and console logging for developers creating or refactoring cards. It complements the authoritative [card design standards](./card_design_rules.md); existing cards may not yet follow every detail.

The [Access Pass V2 architecture](./AccessPassV2/ARCHITECTURE.md) demonstrates the core fact-and-rule pattern for one card. Its specific lifecycle, priorities, issue types and implementation choices are examples, not defaults for every card.

## Goals

- Make it clear what the card knows, what it is doing, and what needs attention.
- Make lifecycle and issue priority explicit and predictable when conditions overlap.
- Separate observed results, workflow history, user-facing guidance and technical diagnostics.
- Keep independent operations and their failures in their owning scope.
- Make failures diagnosable without exposing secrets or raw exceptions to users.
- Preserve card ownership: a common design does not require shared implementation.

## Overview

```mermaid
flowchart LR
  Q[Query results and prerequisites] --> F[Current facts]
  W[Workflow state and events] --> F
  F --> R[Pure resolution]
  R --> L[Desired lifecycle]
  R --> I[Prioritised issues]
  L --> G[Transition graph and guards]
  G --> S[Card workflow state]
  S --> B[BaseCard projection]
  I --> U[Owning UI section]
  B --> U
  B --> A[AppContext publication]
  O[Operation failure] --> C[Capture and classify]
  C --> W
  C --> Q
  C --> D[Console diagnostic]
```

The arrows describe responsibilities, not a required file layout or React scheduling technique. A card can calculate facts and resolution during render, but logging, network requests and publication are effects, not resolver work.

## Ownership and sources of state

| Concern | Owner | Purpose |
|---|---|---|
| Server results | TanStack Query or the owning service | Cache and report the current result, fetching state and failure of a read. |
| Workflow state | Card state machine | Record card-owned events and history that cannot be reconstructed from current reads, such as a running operation, confirmed input or step outcome. |
| Facts | Card-local projection | Describe the inputs to decisions, derived from current query results, prerequisites and workflow state. |
| Lifecycle | Card workflow and BaseCard projection | Represent the current stage of the card's workflow and map it to BaseCard presentation. |
| Issues | Card-local resolution | Describe current conditions requiring attention and where they belong. |
| Technical diagnostic | Failing operation's boundary | Record safe details needed to diagnose a failed operation. |
| Cross-card data | AppContext | Publish only the typed lifecycle and data other cards need, not private card state or errors by default. |

`baseCardContext` is the public presentation projection; `privateContext` contains the card's runtime model and references the current BaseCard context and AppContext snapshot. BaseCard owns shared presentation, including its force-unlock display override. Force unlock does not satisfy prerequisites, grant access, or complete the workflow.

The specialised BaseGithubActions design owns workflow behaviour for its GA cards. Its shared machine is the relevant owner for those cards; card definitions do not each need a separate machine.

## Facts and freshness

A fact is a current observation used by a decision. A check may, for example, be **checking**, **satisfied**, **unsatisfied**, or **failed**. An unsatisfied result is a successful check with an unfavourable answer; a failed check means the answer could not be established. Cards may need different or more detailed facts.

- Derive facts from their authoritative inputs rather than copying query data, loading flags or errors into another reducer merely to resolve status.
- Preserve information needed to distinguish unknown, pending, negative and failed results. Do not treat unavailable or stale data as successful verification.
- Record workflow events when their history matters. For example, an operation's running step or a user's confirmation cannot necessarily be reconstructed from a query.
- Associate results with the account, tenant, resource or other scope that produced them. On a scope change, invalidate or reset dependent state and prevent late results from the old scope from being applied to the new one.
- Define refresh behaviour explicitly: whether a prior result remains visible, whether it is still sufficient for completion, and which actions are disabled while verification is pending or has failed.

Rebuilding a fact does not by itself make its source fresh. Query keys, invalidation, cancellation and result-scope checks determine whether the underlying observation still applies.

## Lifecycle resolution and transitions

Each card defines its own lifecycle, completion criteria and ordered rules. The resolver selects the **first matching rule**; the order is the policy, including when completion competes with loading, running or failure. There is no universal rule that completion always wins or always loses.

**Registration and prerequisite chaining:** A card's first registered BaseCard lifecycle is `loading`. While any card-level prerequisite is not registered or is still `loading`, the dependent card remains `loading`; do not classify a pending prerequisite as unmet and transition to `blocked`. Once all prerequisites are registered and no longer loading, resolve the card using its own ordered lifecycle rules. A prerequisite that has settled but is incomplete may then cause the dependent card to become `blocked`. This prerequisite-loading gate applies before the card-specific priority rules below.

For illustration, Access Pass V2 resolves its lifecycle in this order after the prerequisite-loading gate:

| Priority | Condition | Lifecycle |
|---|---|---|
| 1 | Azure sign-in prerequisite is registered, no longer loading, and unmet | `blocked` |
| 2 | Internal privileged membership is verified | `complete` |
| 3 | Any check is running | `loading` |
| 4 | Any check failed | `error` |
| 5 | Otherwise | `ready` |

Those rules define completion as verified membership, not as success of every access-pass operation. Another card may require successful verification of all outputs, or give an active operation or terminal failure priority over completion. Document the meaning and evidence for each card's `complete` state.

The resolver chooses the desired lifecycle; the state machine controls which transitions and actions are legal. Guards protect operations in the hook or reducer as well as disabling UI controls. User-initiated transitions and historical workflow events remain meaningful even when some status is derived from facts.

The resolution rules and transition graph must agree: for each reachable state and relevant fact change, the desired state must be reachable directly or through an intentional, documented intermediate transition. A rejected transition must not silently leave a stale or unsafe lifecycle. Synchronisation must converge without dispatch loops, and the published BaseCard state must reflect the actual workflow rather than a display override.

## Capturing and classifying errors

Servers are responsible for returning safe error messages and codes without credentials, secrets or other sensitive data. Remove sensitive details before sending the response to the browser.

Capture a failure where the operation has enough context to identify what failed. Propagate it to the owner that can update query or workflow state; do not turn an exception into a successful empty result. A failure may arise from a prerequisite check, an action step, result persistence or result verification.

Classification converts technical evidence into a card-local category suitable for a decision. It should use reliable structured codes or status information where available, with an explicit unknown-failure category. A denial does not by itself prove a particular missing role, and a missing permission does not prove that the selected user can grant consent.

Keep these concepts separate:

| Concept | Meaning | Example |
|---|---|---|
| Failure | An operation could not complete or a check could not establish an answer. | A policy read fails. |
| Negative fact | A check succeeded and found an unmet condition. | A policy is disabled. |
| Issue | A selected condition and its scope, severity and affected sources. | Policy needs attention. |
| Diagnostic | Safe technical context recorded for investigation. | Operation name, error code and correlation ID. |
| User guidance | Contextual, actionable explanation shown in the owning UI. | Explain the required permission or a recheck. |

Expected cancellation should be distinguished from an operational failure. If an interrupted operation may already have changed remote state, communicate that uncertainty and provide an appropriate recovery path; cancellation does not undo completed remote steps.

## Issue resolution and presentation

Issue rules are separate from lifecycle rules and independently use first-match priority. A card can therefore be complete while an issue is present, or be in an error lifecycle for a terminal workflow failure. Neither outcome is an exception to the pattern: each follows the card's rules.

An issue is structured, card-local data. It should identify its kind, severity, affected source or sources, and owning scope; add information only when it serves decisions or presentation. Resolver output contains no JSX or raw exception. Map issue kinds to user-friendly content and links in the UI, with exhaustive handling of the card's supported kinds.

Follow the **Error handling** rule in the [card design rules](./card_design_rules.md) for constructing messages and recovery guidance in the owning UI component or its local presentation formatter. Inferring links, layout, actions or behaviour from formatted upstream text requires explicit design instructions.

Define priority **within the scope that owns the issue**. For example, Access Pass V2 presents at most one prerequisite issue, in this order: consent, role, other check failure, disabled policy, then missing membership. It can group affected sources for a selected kind. This does not imply one issue for the entire card: an operation-step failure remains visible in its action content, and a result persistence failure belongs in Results.

If a scope shows only the highest-priority issue, keep all current facts available for the next resolution. When the selected issue clears, the next matching issue becomes visible. Do not discard errors or hide a condition that the user needs to understand an action's failure or recovery.

Card-level prerequisites determine whether the card is blocked; other action prerequisites can disable a particular action without hiding usable card content. Operation guards enforce required inputs, valid targets, legal transitions and conflicting-operation constraints independently of presentation. Authentication and authorization prechecks are advisory, not an additional client-side security gate; users may explicitly proceed despite their warnings as described below.

Open the section that owns an error: Prerequisites for prerequisite failures, Results for result failures, and action content for operation-step failures. Retrying workflows remain in progress while automatic retries remain; a terminal failure or exhausted retries can move the workflow to its error state according to the card's rules.

Guidance should explain what the user can do, including Entra or PIM where appropriate, without claiming that a role is eligible or activation is guaranteed. Consent requests require the access confirmation specified in the card standards, except where the [Azure Login V2 consent request standard](./AzureLoginV2/README.md) applies; a recheck must remain silent.

## Read/write access and choosing to proceed

Follow the [RBAC, authentication and authorization rules](./card_design_rules.md#rbac-authentication-and-authorization). Declare read/verification and write/change requirements separately, using the narrowest permissions and scopes needed for the actual operations. Requirements for deployed identities are verification facts, separate from the caller's authority to read or update.

Read current state on card load and show the results so the user can decide whether to update. This read is not an optimistic-concurrency guard: updates apply explicit changes using last-write-wins semantics. Preserve each resource's read outcome independently; a failed read leaves that resource unknown, not absent, while successful reads remain available.

Keep prechecks, actual operations and resource facts distinct:

| Evidence | Issue | Resource or operation outcome |
|---|---|---|
| An authentication or authorization precheck finds a gap or cannot establish access. | Advisory warning for the affected read or update purpose. | Does not establish whether the actual operation will succeed. |
| An actual read fails, including a card-load read denied by the service. | Error through the normal error-reporting path, owned by the affected read section. | Affected resource state is unknown; do not infer absence or verified completion. |
| An actual update is denied or otherwise fails. | Error owned by the affected operation step. | That update failed; retain completed work and offer recovery or retry. |
| An update succeeds but its subsequent verification fails. | Verification issue, separate from the update outcome. | Report update success and unconfirmed verification distinctly; apply the card's approved manual-verification completion policy. |

Carry operation purpose, typed failure kind, affected sources/scopes and required permissions where known into the issue resolver. Retain safe diagnostic status/code information; a denial alone does not prove which permission is missing. Restrictive permission candidates can be refined from actual failures after investigation, never by automatically broadening access.

Resolve lifecycle and issues independently. Read errors and write-access warnings may coexist in their owning scopes; one global issue must not hide either. Missing write access must not invalidate independently verified completion. Document the card's first-match lifecycle priorities, including active work, actual failures, verified state and successful updates awaiting manual verification.

Users must be able to explicitly Run, Re-run or retry despite access warnings, inconclusive prechecks or failed initial reads, provided required inputs and operation-conflict guards are satisfied. Ensure the transition graph and hook/reducer guards allow these attempts, including from an error lifecycle; do not merely enable the button. Choosing to proceed does not clear issues, fabricate successful reads, grant permissions or bypass backend authorization. Backend systems enforce access and actual outcomes determine subsequent errors and results.

User choosing Run/Re-run actions may acquire tokens silently, but must not automatically open an interactive sign-in, consent or elevation flow. Those interactions remain explicit user actions subject to the applicable consent-authority rules.

Test mixed successful and failed resource reads, simultaneous read errors and write warnings, explicit attempts despite either condition, actual operation failures and preserved successful updates. Verify both issue priorities and legal transitions, and confirm the UI distinguishes update success from verification.

## UX error handling and section boundaries

Every card should be designed around these key sections, in the order specified by the card standards:

1. **Intro:** What the card does, including the intro shown while blocked.
2. **Prerequisites panel:** Inputs, dependencies and access needed before work can proceed.
3. **Action content:** The operation, progress, step failures and recovery controls.
4. **Results panel:** Persistent outputs and their save, refresh or verification controls.
5. **Card info:** BaseCard's diagnostic state, dependency and context views.

These are error-ownership and isolation scopes, not a requirement to show an empty panel: the card standards allow prerequisite and results panels to be omitted when a card does not need them. BaseCard owns card info, and BaseGithubActions owns the section layout for its GA cards.

Establish a React error boundary around each rendered key section, including the blocked intro and shared card info. A render failure in one section must show a local fallback without taking down the other sections or the rest of the application. Also provide a card-level boundary outside the entrypoint and card hook for failures that occur before section boundaries can render; a section boundary cannot catch errors in its own boundary or in its ancestors. Shared presentation owners are responsible for their own boundaries; this requirement does not by itself approve new shared code.

Each fallback must identify the affected section, explain in user-friendly language that it could not be displayed, and offer a safe recovery action when one is available. It must not expose raw exceptions or imply that an operation succeeded. Keep unaffected sections usable when required inputs, valid targets, legal transitions and conflicting-operation constraints are satisfied; enforce those guards independently of the UI. Access prechecks remain advisory under the read/write rules above; a render failure must not bypass backend authorization or silently start an operation.

Log a diagnostic with the card and section context, following the console and correlation guidance below. Resetting a boundary may retry rendering, but must not silently restart an operation, discard a running workflow, or imply that an interrupted remote operation was rolled back.

React error boundaries do not catch event-handler failures or arbitrary asynchronous failures. Capture those at their operation boundary and route them to the owning workflow, issue and UI as described above; do not rely on a render boundary as a substitute.

## Console diagnostics and correlation

Log technical details for an operational failure to the browser console with enough context to diagnose the card and operation. Attach the caught error to the console log by default, alongside the card, operation or step, and correlation ID. Log at a boundary that knows the failure is actionable; propagate the failure to its owner instead of logging the same exception repeatedly at every layer. If layers add meaningful diagnostics, make their distinct purpose clear.

A diagnostic should include a safe error category or code when available; include other context only when necessary and safe. If an error may contain sensitive data, including data from client-side requests or third-party responses, attach a sanitised representation instead and retain safe diagnostic details. Never log credentials, tokens, access passes, passwords or sensitive request or response bodies. Never display raw exceptions in the UI or put them in contexts exposed by card diagnostics.

Use the [correlation ID decision](../../../../Documentation/Decisions/correlation-id.md):

- The event handler creates one W3C-format ID for each user action that starts work; pass it explicitly through the event, hook, API and downstream calls.
- System-initiated work receives its own ID and is identified as system-initiated. A user-initiated retry receives a new ID with the failed action's ID as its parent.
- Include the ID in the action's logs and telemetry, including later asynchronous steps; propagate it to token requests and outbound calls as specified in the decision.
- Keep each concurrent operation's ID associated with that operation. A mutable card-wide current ID must not relabel an earlier in-flight failure after a later action starts.

The existing Access Pass implementation is an example of local resolution, not a complete example of correlation propagation; the correlation decision records its current gaps.

## Validation of a card design

For each card, describe and test:

- The lifecycle and issue priority order, completion evidence, and which issue scopes display one or multiple conditions.
- Overlapping rules, including completion with a separate issue, loading with failure, and multiple failures; the expected first match must be explicit.
- Transitions from every reachable state when prerequisites, facts or workflow events change; guard action execution independently of presentation.
- Recovery when an issue clears, a recheck succeeds, a retry fails, or retries are exhausted; ensure the next relevant issue appears.
- Identity or resource changes and late responses, refresh freshness, concurrent actions, and interrupted operations with possible partial effects.
- Render failures in each key section and the card entrypoint: verify the appropriate fallback, isolation, safe recovery and diagnostic logging; separately test event and asynchronous failures.
- Console diagnostics attach the caught error by default and use a sanitised representation when needed; verify correlation propagation and that secrets are not logged or raw exceptions exposed in UI or card contexts.

The authoritative standards continue to define the card contract, presentation, access checks and required validation. No shared types, helpers or components are implied by this document; shared code remains subject to explicit approval.
