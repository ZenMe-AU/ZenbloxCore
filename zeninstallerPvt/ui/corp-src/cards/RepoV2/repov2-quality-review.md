# RepoV2 Quality Review

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **No `permissions` publication**: the AppContext update publishes title, lifecycle and the repository but no `permissions` declaration ([useRepoV2.ts:130-136](./useRepoV2.ts#L130-L136)); every initialised card must publish one (`partial` or `not-declared`).
2. **Raw errors in UI**
   - `Clone failed: ${error.message}` ([useGithubRepo.ts:155](./useGithubRepo.ts#L155)), `Failed to create branch: ${…}` ([useGithubRepo.ts:192](./useGithubRepo.ts#L192)) and `Could not verify repository template: ${…}` ([useGithubRepo.ts:203](./useGithubRepo.ts#L203)) show the raw message.
   - The raw error objects are logged ([useGithubRepo.ts:154](./useGithubRepo.ts#L154), [useGithubRepo.ts:191](./useGithubRepo.ts#L191)).
3. **Named exports**: [RepoV2.tsx:29](./RepoV2.tsx#L29) exports `CardContentMain`; [RepoDetail.tsx:95](./RepoDetail.tsx#L95) exports `Intro` beside its default export.
4. **Hook contract**: `UseRepoV2` is defined in [useRepoV2.ts:30](./useRepoV2.ts#L30) although [types.ts](./types.ts) exists; move it there with JSDoc.
5. **Correlation ID**: none for clone, create branch, environment changes or refresh.
6. **Error isolation**: no section or card-level error boundaries around `Intro` ([RepoV2.tsx:16](./RepoV2.tsx#L16)), `CardContentMain` ([RepoV2.tsx:29](./RepoV2.tsx#L29)), the repository and environment details, or the hook ([RepoV2.tsx:89](./RepoV2.tsx#L89)).
7. **Component structure**: no `PrerequisitesPanel` or `ResultsPanel`; the selected repository and environment are the card's published result ([useRepoV2.ts:110](./useRepoV2.ts#L110)).
8. **Styling**: `fontWeight: 600` in `sx` in [RepoDetail.tsx:51](./RepoDetail.tsx#L51), [RepoDetail.tsx:303](./RepoDetail.tsx#L303) and [RepoDetail.tsx:316](./RepoDetail.tsx#L316). Use theme variants.
9. **Tests**
   - The four test files in [test/](./test) pass, including the exact hook-shape test ([test/useRepoV2.test.tsx:116](./test/useRepoV2.test.tsx#L116)).
   - [test/RepoDetail.browser.test.tsx](../../test/RepoDetail.browser.test.tsx) tests the V1 and V2 detail components outside their owners; move the V2 cases into this card's `test/` folder.
   - Add tests for a render failure per section and the friendly text for each failed repository operation.

## Verification and roadmap

- `isEnvReady` ([useRepoV2.ts:56](./useRepoV2.ts#L56)) accepts an environment list kept from a previous load when a refresh fails (`envRefreshFailed`, [useGithubEnvironment.ts:72-73](./useGithubEnvironment.ts#L72-L73)); confirm a failed refresh cannot keep or establish completion from cached data.

## Confirmed alignment

- Completion requires a complete repository with a ready template and a selected environment without a branch mismatch; an error or busy summary prevents it ([useRepoV2.ts:90-91](./useRepoV2.ts#L90-L91)).
- Sub-hooks [useGithubRepo.ts](./useGithubRepo.ts) and [useGithubEnvironment.ts](./useGithubEnvironment.ts) are local; `RefreshButton` sits beside section labels ([RepoDetail.tsx:148](./RepoDetail.tsx#L148)).
- `cardId` and `cardTitle` in [stateMachine.ts:17-18](./stateMachine.ts#L17-L18).
