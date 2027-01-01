# AzureAppRegistrationV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`).

## Confirmed gaps

1. **Card-chaining lifecycle**: the hook currently calls `!!prerequisites` and derives `blocked` from it ([useAzureAppRegistrationCardV2.ts:238-244](./useAzureAppRegistrationCardV2.ts#L238-L244), [stateMachine.ts:129](./stateMachine.ts#L129)), so unregistered/loading Azure Login, Repo or Subscription prerequisites become blocked before they settle.
   - Local task: keep BaseCard `loading` while `pendingCardPrereqIds` is non-empty; publish `unmetCardPrerequisites` and the existing blocked summary only after card prerequisites settle. Preserve existing running/checking/error/unsaved/verified priorities and add/loading transitions where the graph requires them.
   - Test: first registration loading; each direct prerequisite unregistered/loading/settled incomplete/complete; transitive chain downstream remains loading until upstream settle; a settled blocker becomes blocked.
2. **Scope-explicit identifiers**: replace `prerequisites`, `unmet` and `blockedSummary` with `cardPrereqData`, `pendingCardPrereqIds`, `unmetCardPrerequisites`/`actualUnmetCardPrereqIds`, and the shared blocked-summary name. Keep action-level RBAC/consent in card-local `actionPrereqAssessment` data.
3. **Force-unlock**: this card has no controlled force-unlock state. BaseCard may override only settled unmet card prerequisites; it must not reveal or run app registration while card prerequisites are pending or upstream data is unavailable.
4. **Read versus change access**
   - `verified` requires `managementAccess.status === "ready"` ([useAzureAppRegistrationCardV2.ts:375](./useAzureAppRegistrationCardV2.ts#L375)), so a correct registration with matching saved client IDs and the Reader role cannot complete without role-assignment access.
   - Discovery ([useAzureAppRegistrationCardV2.ts:283-290](./useAzureAppRegistrationCardV2.ts#L283-L290)) and the service principal lookup in [useRbacCheck.ts:7](./useRbacCheck.ts#L7) go through `api/azureGraph` with `APP_SCOPES` (`Application.ReadWrite.All`, `AppRoleAssignment.ReadWrite.All`, [config/azureConfig.ts:17](../../config/azureConfig.ts#L17)). Verify with read scopes and use management access only to gate the run.
2. **Verification without a read**: after a run, `liveRbac.markReady` ([useAzureAppRegistrationCardV2.ts:356](./useAzureAppRegistrationCardV2.ts#L356), [useRbacCheck.ts:44](./useRbacCheck.ts#L44)) writes `ready` into the RBAC query cache instead of reading the role assignment back. Recheck after the run.
3. **Additional consent authority**: `runAppRegistration` calls `ensureScopeConsent` for `APP_SCOPES` ([useAzureAppRegistrationCardV2.ts:149](./useAzureAppRegistrationCardV2.ts#L149)), and on a consent error `requestAppConsent` redirects with `acquireTokenRedirect` ([useAzureAppRegistrationCardV2.ts:116-119](./useAzureAppRegistrationCardV2.ts#L116-L119), [useAzureAppRegistrationCardV2.ts:227](./useAzureAppRegistrationCardV2.ts#L227)), without first confirming that the selected user can consent to those permissions in the selected tenant.
4. **Raw errors and logging in render**
   - A failed run step shows `err.message` unless it is a recognised 403 ([useAzureAppRegistrationCardV2.ts:219-221](./useAzureAppRegistrationCardV2.ts#L219-L221)).
   - `discoveryError` and `rbacError` hold raw messages in the context and summary ([useAzureAppRegistrationCardV2.ts:314](./useAzureAppRegistrationCardV2.ts#L314), [useAzureAppRegistrationCardV2.ts:376](./useAzureAppRegistrationCardV2.ts#L376)).
   - The hook calls `console.error` for them during render ([useAzureAppRegistrationCardV2.ts:315](./useAzureAppRegistrationCardV2.ts#L315), [useAzureAppRegistrationCardV2.ts:377](./useAzureAppRegistrationCardV2.ts#L377)), so it logs on every render. Format user text and log once per failure from an effect or the operation boundary.
5. **Correlation ID**: none for the run, consent or rechecks.
6. **Error isolation**: no section or card-level error boundaries around `Intro` ([AzureAppRegistrationCardV2.tsx:26](./AzureAppRegistrationCardV2.tsx#L26)), `PrerequisitesPanel` ([AzureAppRegistrationCardV2.tsx:85](./AzureAppRegistrationCardV2.tsx#L85)), `ResultsPanel` ([AzureAppRegistrationCardV2.tsx:118](./AzureAppRegistrationCardV2.tsx#L118)), `ActionContent` ([AzureAppRegistrationCardV2.tsx:168](./AzureAppRegistrationCardV2.tsx#L168)) or the hook ([AzureAppRegistrationCardV2.tsx:243](./AzureAppRegistrationCardV2.tsx#L243)).
7. **Permission guidance**: the access warning ([AzureAppRegistrationCardV2.tsx:194](./AzureAppRegistrationCardV2.tsx#L194)) names the roles needed but not how to activate them through Entra or PIM.
8. **Naming and hook contract**
   - The folder is `AzureAppRegistrationV2`, but the files are `AzureAppRegistrationCardV2.tsx` and `useAzureAppRegistrationCardV2.ts` while the type is `UseAzureAppRegistrationV2`.
   - The type is defined in [useAzureAppRegistrationCardV2.ts:70](./useAzureAppRegistrationCardV2.ts#L70), not `types.ts`, without full JSDoc.
9. **Styling**: `Intro` sets `lineHeight` in `sx` ([AzureAppRegistrationCardV2.tsx:28](./AzureAppRegistrationCardV2.tsx#L28)).
10. **Tests**
    - "distinguishes the app's Reader role from the operator's subscription access" ([test/AzureAppRegistrationCardV2.test.tsx:180](./test/AzureAppRegistrationCardV2.test.tsx#L180)) expects an "Access control (IAM)" link ([test/AzureAppRegistrationCardV2.test.tsx:189](./test/AzureAppRegistrationCardV2.test.tsx#L189)), and "treats a read denied for a known access gap as a prerequisite" ([test/azureAppRegistrationV2StateMachine.test.ts:94](./test/azureAppRegistrationV2StateMachine.test.ts#L94)) expects `ready`. Both fail; fix the card or update the tests.
    - Add tests for verified completion with management access missing or unverified, an incomplete setup without write access, denied discovery and RBAC reads, and consent with confirmed, denied and unverified authority.
11. **Shared code**: `StepRow` under `cards/` ([AzureAppRegistrationCardV2.tsx:23](./AzureAppRegistrationCardV2.tsx#L23)), `AzureAccessCheck` ([AzureAppRegistrationCardV2.tsx:10](./AzureAppRegistrationCardV2.tsx#L10)), `useCardResourceAccessV2` ([useAzureAppRegistrationCardV2.ts:24](./useAzureAppRegistrationCardV2.ts#L24)), `useGithubVariablesV2` ([useAzureAppRegistrationCardV2.ts:23](./useAzureAppRegistrationCardV2.ts#L23)) and the loose [cards/CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx) ([AzureAppRegistrationCardV2.tsx:22](./AzureAppRegistrationCardV2.tsx#L22)).

## Confirmed alignment

- `CardContentMain` ([AzureAppRegistrationCardV2.tsx:223](./AzureAppRegistrationCardV2.tsx#L223)) renders `Intro`, `PrerequisitesPanel`, `ActionContent`, then `ResultsPanel`; default export only; `cardId` and `cardTitle` in [stateMachine.ts](./stateMachine.ts).
- A run's result counts only for the scope it was made for ([useAzureAppRegistrationCardV2.ts:305](./useAzureAppRegistrationCardV2.ts#L305)).

**Shared precondition:** Met. These card-local tasks can proceed independently; the shared `COMPAT(prereq-names)` layer stays until every card has moved (see [CARD_CHAINING_PLAN.md](../CARD_CHAINING_PLAN.md)).
