# Core Infra read/write access refactor plan

Temporary implementation plan. Scope is CoreInfraV2 only; shared implementations and other cards remain unchanged.

## Design contract

Follow the [card RBAC rules](../card_design_rules.md#rbac-authentication-and-authorization) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Keep facts, lifecycle resolution, issue resolution, action guards and UI presentation separate.

- Access prechecks are advisory. Gaps and inconclusive checks produce warnings; users may explicitly Run, Re-run or retry regardless.
- Actual read failures use the normal error-reporting path. Only affected resource states become unknown; successful reads remain available.
- Actual update failures are operation errors. Preserve completed work and allow explicit retry.
- Missing write access must not invalidate independently verified completion.
- Successful updates and read verification have separate outcomes. Preserve the approved "Updated, verify manually" completion policy.
- Backend authorization enforces access. Client guards still require valid inputs/targets, legal transitions and no conflicting operation.
- Rechecks remain silent. Interactive authentication, consent and elevation follow the card rules and applicable authority checks. This plan does not introduce a requirement for separate buttons or a blanket ban on interactive flows initiated by Run/Re-run.

## Implementation sequence

### 1. Split configuration by operation purpose

In [config.ts](./config.ts):

- Replace the combined caller-access declaration with explicit read/verification and update requirements.
- Keep ARM actions, Graph delegated scopes and Entra role actions distinct. Do not infer purpose from permission-name suffixes.
- Inventory actual card-load reads and update calls, including reads used internally by updates and post-update verification.
- Declare the narrowest supported requirements. Where uncertain, use restrictive candidates and validate against the actual operations; investigate denials rather than automatically broadening permissions.
- Split domain requirements: `microsoft.directory/domains/allProperties/allTasks` is not a read-only permission. Verify suitable narrower candidates rather than treating that action as read access.
- Do not request provider registration or resource-creation access on the read path.
- Keep `coreInfraGrants` separate: it verifies permissions required by deployed identities, not the caller's authority to perform updates.
- Keep published permission declarations consistent with the operations without changing the cross-card contract unnecessarily.

### 2. Preserve structured scope and access results

In [useAzureAccessCheck.ts](./useAzureAccessCheck.ts) and local access types:

- Make scope resolution aware of read versus update purpose. Read checks must not add creation requirements while locating missing resources or groups.
- Preserve principal, exact scope, actions and data actions in confirmed gaps.
- Distinguish successful not-found answers from denied or failed reads.
- Preserve safe failure category, operation, status/code and affected source/scope where available. Do not claim a particular missing permission solely from a denial.
- Retain diagnostic text interpretation only where explicitly approved and structured source data is unavailable; never parse prose to construct presentation.

### 3. Separate access-hook paths

In [useAzureCardAccessV2.ts](./useAzureCardAccessV2.ts):

- Carry explicit purpose (`read` or `update`) through requests, query keys, results and issues.
- Keep read and update checks independently refreshable and prevent their cache data from mixing.
- Represent precheck gaps and inconclusive checks as advisory warnings, distinct from actual operation failures.
- Retain structured data and callbacks, not display-message assembly.
- Preserve silent rechecks and existing explicit interaction/authority requirements. Do not silently expand scopes, elevate access or add an authorization bypass.

### 4. Read current state on card load

In [useCoreInfraV2.ts](./useCoreInfraV2.ts), [useDomainPart.ts](./useDomainPart.ts), [useFrontendPart.ts](./useFrontendPart.ts) and directly dependent local readers:

- Start current-state reads on card load independently of update-access results.
- Read checks inform users; do not make a successful permission precheck a new gate before attempting the actual read.
- Preserve per-resource read outcomes as pending, present, absent or unknown, with an associated structured issue for a failed read.
- Remove failure-to-missing and failure-to-confirmed conversions, including inventory, frontend, domain and identity paths where they affect this distinction.
- Saved or inferred values may identify a target but must not turn a failed read into verified state.
- Run update-access prechecks independently; their warnings can coexist with read errors.
- Keep verification of deployed identities' grants separate from caller access.
- Refresh the relevant reads and prechecks without writes or output-save callbacks.
- These card-load reads guide the user's update decision; they are not optimistic-concurrency guards. Updates retain explicit, last-write-wins semantics.

### 5. Replace task-array wiring with explicit resource orchestration

In [provisioningParts.ts](./provisioningParts.ts), [provisioning.ts](./provisioning.ts), [useProvisioning.ts](./useProvisioning.ts) and their card-local callers:

- Move static resource labels, task descriptions and status wording into the owning UI. Keep meaningful technical identifiers, typed parameters and structured outcomes in the operation layer.
- Group update and verification logic by resource. Prefer explicit `updateResource` and `verifyResource` entry points; if one function is clearer, use a discriminated `mode: "update" | "verify"` rather than a boolean.
- The update path performs the requested update and then verifies it. The verify path is strictly read-only and must never provision or repair.
- Preserve update success separately from verification success. Failed verification must not retry a successful write or discard known resource outputs; retain the approved manual-verification completion policy.
- Replace string-based `dependsOn` and caller-cast `output<T>(key)` lookups with ordinary async functions passing typed resource results directly into dependent operations.
- Make the card's execution order readable through named calls and `await`. Use `Promise.all` only for independent operations that do not conflict.
- Inventory non-data ordering requirements before removing the task graph: provider registration, shared-resource writes, locks and stage-output save sequencing still need explicit handling. Preserve existing propagation handling where required.
- Make the Function App's site-origin input depend on the static-website operation that obtains the actual endpoint, not merely storage-account creation. Never substitute the current browser origin or fabricate an endpoint.
- Preserve partial progress, transient-update retry policy, failed-only retry, dependency blocking, concurrency protection and successful-stage output-save behavior. Read-only refresh/recheck must not repeat writes or save outputs.
- Keep orchestration in explicitly invoked async code. React renders state and progress; do not trigger or chain infrastructure writes through `useEffect`, component mounting or render changes.
- Use existing TanStack Query patterns for card-load reads, caching and refresh, including dependent reads where appropriate. Keep reducer/resolver ownership of workflow facts, lifecycle and issues; do not add another generic workflow framework.
- Remove obsolete task-array/scheduler machinery only once its required behavior is represented and tested in the replacement.

### 6. Align resolvers, transitions and action guards

In [stateMachine.ts](./stateMachine.ts) and [useCoreInfraV2.ts](./useCoreInfraV2.ts):

- Define and document ordered, first-match lifecycle rules from current facts and workflow outcomes.
- Resolve structured issues independently, with priority within each owning scope. Do not collapse read errors and update-access warnings into one global notification.
- Preserve actual failure facts even when another lifecycle rule, such as successful updates awaiting manual verification, takes precedence.
- Do not let missing update permissions invalidate independently verified completion.
- Allow Run/Re-run/retry despite denied or inconclusive prechecks and failed initial reads, including from an error lifecycle.
- Remove access-readiness guards and warning-derived button blockers while retaining required input, valid-target, transition and conflicting-operation guards.
- Ensure hook/reducer guards and transition graph agree; enabling the button alone is insufficient.
- Choosing to proceed does not clear issues, fabricate read results or grant access.

### 7. Render purpose and outcomes explicitly

In [AzureAccessCheck.tsx](./AzureAccessCheck.tsx), [CoreInfraV2.tsx](./CoreInfraV2.tsx) and [ResourceProvisioning.tsx](./ResourceProvisioning.tsx):

- Identify whether access guidance concerns reading current state or making updates.
- Show access-precheck warnings separately from actual read/update errors through the normal owning-section error presentation.
- Show unknown status on each resource whose read failed; retain confirmed results for unaffected resources.
- Keep Run/Re-run available despite access warnings or initial read errors when non-access guards permit an attempt.
- Clearly distinguish update success, verification success and unconfirmed verification.
- Render resource/task labels and descriptions locally from meaningful operation identifiers, without returning presentation strings from resource operations.
- Build guidance and links from typed issue data near the UI. Obtain approval for new user-facing wording before changing it.

### 8. Validate and update the quality review

Add focused card-owned tests for:

- Read requirements containing no creation/provider-registration permissions.
- Restrictive read access with insufficient update access.
- Exact denied scopes/actions/principals preserved through the access flow.
- Successful, not-found and failed reads producing present, absent and unknown resource states respectively.
- Mixed successful and failed resource reads, with no fabricated completion.
- Simultaneous actual-read errors and write-access warnings in independent issue scopes.
- Inconclusive prechecks remaining advisory rather than becoming actual-read errors.
- Run/Re-run/retry executing despite those warnings/errors, with valid inputs and operation-conflict guards still enforced.
- Actual update denials becoming operation errors while completed updates are retained.
- Independently verified completion surviving write-access warnings.
- Successful updates awaiting manual verification retaining the approved completion policy.
- Refresh/rechecks remaining read-only and silent, with no repeated writes or stage-output saves.
- Resolver priorities and legal transitions for all newly reachable warning/error-to-run paths.
- Typed resource-result chaining, including static-website endpoint availability before Function App origin configuration.
- Independent operations retaining parallel execution while conflicting shared-resource writes remain ordered.
- Failed-only and transient retries preserving successful work; a dependent failure or verification failure must not repeat a successful update.
- Partial progress and stage-output saves remaining correct after replacing the task graph.
- React rerenders/remounts not initiating updates, and explicit verification paths performing no writes.

Run targeted Core Infra tests, TypeScript and focused lint. Check unchanged consumers where needed to confirm isolation. Update [the quality review](./coreinfrav2-quality-review.md) with verified behavior and remaining gaps. Remove this temporary plan after implementation is completed or superseded.
