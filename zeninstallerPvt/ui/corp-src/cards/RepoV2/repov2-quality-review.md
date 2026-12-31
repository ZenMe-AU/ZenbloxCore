# RepoV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **Card-chaining lifecycle**: Repo still reads the old `prerequisites`/`unmet` names from `useCardAppContext` and treats `!prerequisites` as `blocked` ([useRepoV2.ts:37](./useRepoV2.ts#L37), [useRepoV2.ts:91-95](./useRepoV2.ts#L91-L95)). This conflates an unregistered/loading GitHub prerequisite with a settled unmet prerequisite. Use `cardPrereqData`, `pendingCardPrereqIds` and `unmetCardPrerequisites` (plus `actualUnmetCardPrereqIds` where force-unlock is relevant); keep Repo in BaseCard `loading` until GitHub is registered and settled, then apply its existing card-specific priorities and `blocked` only for settled incompletion.
   - Local task: in [useRepoV2.ts](./useRepoV2.ts), gate lifecycle publication before `deriveLifecycle`; keep the Repo graph able to move loading↔blocked/ready/action/complete/error and publish `loading` on the first AppContext update.
   - Test: cover first registration as loading, unregistered GitHub, GitHub `loading`, settled GitHub incomplete, complete GitHub with Repo data/branch state, and a settled prerequisite that later regains or loses readiness.
2. **Scope-explicit identifiers**: Repo's state field is already `unmetCardPrerequisites`. Replace the `prerequisites`/`unmet` destructure from `useCardAppContext` with `cardPrereqData`/`unmetCardPrerequisites`, and publish `cardPrereqIds` instead of `prerequisiteIds`.
3. **No `permissions` publication**: the AppContext update publishes title, lifecycle and repository but no `permissions` declaration ([useRepoV2.ts:130-136](./useRepoV2.ts#L130-L136)); every initialised card must publish one (`partial` or `not-declared`).
4. **Raw errors in UI**
   - `Clone failed: ${error.message}` ([useGithubRepo.ts:155](./useGithubRepo.ts#L155)), `Failed to create branch: ${…}` ([useGithubRepo.ts:192](./useGithubRepo.ts#L192)) and `Could not verify repository template: ${…}` ([useGithubRepo.ts:203](./useGithubRepo.ts#L203)) show the raw message.
   - The raw error objects are logged ([useGithubRepo.ts:154](./useGithubRepo.ts#L154), [useGithubRepo.ts:191](./useGithubRepo.ts#L191)).
5. **Named exports**: [RepoV2.tsx:29](./RepoV2.tsx#L29) exports `CardContentMain`; [RepoDetail.tsx:95](./RepoDetail.tsx#L95) exports `Intro` beside its default export.
6. **Hook contract**: `UseRepoV2` is defined in [useRepoV2.ts:30](./useRepoV2.ts#L30) although [types.ts](./types.ts) exists; move it there with JSDoc.
7. **Correlation ID**: none for clone, create branch, environment changes or refresh.
8. **Error isolation**: no section or card-level error boundaries around `Intro` ([RepoV2.tsx:16](./RepoV2.tsx#L16)), `CardContentMain` ([RepoV2.tsx:29](./RepoV2.tsx#L29)), the repository and environment details, or the hook ([RepoV2.tsx:89](./RepoV2.tsx#L89)).
9. **Component structure**: no `PrerequisitesPanel` or `ResultsPanel`; the selected repository and environment are the card's published result ([useRepoV2.ts:110](./useRepoV2.ts#L110)).
10. **Styling**: `fontWeight: 600` in `sx` in [RepoDetail.tsx:51](./RepoDetail.tsx#L51), [RepoDetail.tsx:303](./RepoDetail.tsx#L303) and [RepoDetail.tsx:316](./RepoDetail.tsx#L316). Use theme variants.
11. **Tests**
   - The hook and detail unit suites are not fully green: [test/EnvDetail.test.tsx](./test/EnvDetail.test.tsx) has two refresh-position assertions failing, while the exact hook-shape test ([test/useRepoV2.test.tsx:116](./test/useRepoV2.test.tsx#L116)) remains covered.
   - [test/RepoDetail.browser.test.tsx](../../test/RepoDetail.browser.test.tsx) tests the V1 and V2 detail components outside their owners; move the V2 cases into this card's `test/` folder.
   - Add tests for a render failure per section and the friendly text for each failed repository operation.
   - Repo has no card-specific force-unlock implementation: BaseCard must prevent force-unlock while GitHub is pending and allow it only for a settled unmet GitHub prerequisite; test this through the card-chain/UI contract.

## Verification and roadmap

- `isEnvReady` ([useRepoV2.ts:56](./useRepoV2.ts#L56)) accepts an environment list kept from a previous load when a refresh fails (`envRefreshFailed`, [useGithubEnvironment.ts:72-73](./useGithubEnvironment.ts#L72-L73)); confirm a failed refresh cannot keep or establish completion from cached data.

**Shared precondition:** Met. The card-local tasks above can proceed independently; the shared `COMPAT(prereq-names)` layer stays until every card has moved (see [CARD_CHAINING_PLAN.md](../CARD_CHAINING_PLAN.md)).

## Confirmed alignment

- Completion requires a complete repository with a ready template and a selected environment without a branch mismatch; an error or busy summary prevents it ([useRepoV2.ts:90-91](./useRepoV2.ts#L90-L91)).
- Sub-hooks [useGithubRepo.ts](./useGithubRepo.ts) and [useGithubEnvironment.ts](./useGithubEnvironment.ts) are local; `RefreshButton` sits beside section labels ([RepoDetail.tsx:148](./RepoDetail.tsx#L148)).
- `cardId` and `cardTitle` in [stateMachine.ts:17-18](./stateMachine.ts#L17-L18).
