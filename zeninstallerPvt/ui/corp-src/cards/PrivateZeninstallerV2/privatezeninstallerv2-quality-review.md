# PrivateZeninstallerV2 Quality Review

Reviewed against [card design standards](../card_design_rules.md) and the [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md).

## Remaining gaps

- **Card chaining:** `initialState` still starts `blocked`, although the approved lifecycle for this card is first registered `loading`. It also converts every unmet card prerequisite directly to `blocked` and does not distinguish pending unregistered/loading prerequisites from settled incomplete ones.
  - Change `initialState` to `loading` and gate `deriveStatus` on the shared pending/settled resolver before normal lifecycle resolution.
  - Migrate `prerequisiteIds`, `unmetCardPrerequisites`, `prerequisites`, `unmet`, and `actualUnmet` to `cardPrereqIds`, `unmetCardPrereqIds`, `cardPrereqData`, `pendingCardPrereqIds`, and `actualUnmetCardPrereqIds` atomically. Action-level names, if used locally, become `actionPrereqDefs`, `ActionPrereqDefinition`, `actionPrereqAssessment`, `ActionPrereqAssessment`, and `assessActionPrereqs`; keep card and action scopes distinct. This shared migration removes old identifiers; do not add a backwards-compatibility layer.
  - Card-local tests: first AppContext publication is `loading`; Azure Login, Repo, Azure Subscription and Core Infra each remain loading while unregistered/loading and become blocked only when settled incomplete; force-unlock cannot release pending prerequisites and clears when lifecycle leaves `blocked`, then stays cleared on a later blocked return; a three-card chain resolves in dependency order.
- **Correlation:** Build and Deploy generate separate action IDs and pass them through part events and operation error logs, but not through the GitHub and Azure helpers, MSAL, access checks or HTTP requests. Rechecks, variable actions and retries also lack end-to-end IDs and retry parent IDs. GitHub's browser API CORS response does not allow the `traceparent` request header, so adding it directly would block browser requests. Resolve transport support before claiming end-to-end correlation. See [the decision](../../../../../Documentation/Decisions/correlation-id.md).
- **Diagnostic detail:** [errors.ts](./errors.ts) logs operation, correlation ID, access-failure kind and structured Azure status without raw exceptions. Other failures, including GitHub errors and many storage errors, need safe structured diagnostic details to support troubleshooting.
- **Local ownership:** The local Azure access hook and [CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx) still use shared implementations; review their remaining dependencies. `CloudVariableDetailV2` also remains outside a purpose-named component folder.
- **Approved shared naming:** [naming.ts](../../logic/naming.ts) is approved for sharing but needs to become a full shared component.
- **Type documentation:** The canonical return types are in [types.ts](./types.ts), but property-level JSDoc and implementation links are incomplete.
- **State graph:** [stateMachine.ts](./stateMachine.ts) derives card lifecycle from both concurrent parts, but its displayed graph does not describe all possible transitions and `canTransition` checks only prerequisite gating.

## Verified alignment

- One introduction, prerequisites panel, Build/Deploy table with frontend and backend columns, and Results panel; workflow links and refresh are in the button panel.
- Build and Deploy are independently guarded and can run concurrently per part. A published package can be redeployed even when its version is already live; missing build settings prevent new builds, not deployment of an existing package. Separate error summaries appear in their respective cells, with details outside the table.
- Read verification is independent of change-access checks. Completion requires both verified deployments and the selected private site; deploy access can be missing, but a failed live read cannot establish completion. The Results panel opens when the deployments are ready and the user must switch sites. Backend and frontend deployment access are checked separately.
- Consent prompts are not offered without confirmed authority; access rechecks remain available. Section and card boundaries provide recovery controls.
- The GitHub provider, variable loading, workflow URLs, build status, deployment operations and Azure access hook have card-local implementations; shared implementations remain available to other cards.
- [Card-owned UI tests](./test/PrivateZeninstallerV2.test.tsx) cover panel behavior, action isolation, render failure isolation and endpoint URLs. [Browser tests](./test/PrivateZeninstallerV2.browser.test.tsx) check desktop and mobile layouts. [Hook tests](./test/usePrivateZeninstallerV2.test.tsx) cover access isolation, failed live reads, safe access errors, build and deploy behavior.
