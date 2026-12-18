# PrivateZeninstallerV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** Backend, web and build hooks are local; `stateMachine.ts` derives completion from both part statuses. Verify that write-access failures do not override successfully verified parts and that essential read failures cannot complete.
- **Partially implemented:** `test/usePrivateZeninstallerV2.test.tsx` is local; verify required unit, integration and UI cases and shared dependency ownership.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` and `cardTitle` in `stateMachine.ts:20-21`, registered in `SharedCardDataById`; every workflow state maps to a BaseCard lifecycle in `stateGraph`.
- `BaseCard` with `blockedIntro={<Intro />}`, `CardEntrypointProps`; default export only.
- AppContext through `useCardAppContext` (shared `checkPrerequisites`); permissions published as `partial` (`usePrivateZeninstallerV2.ts:97`).
- `canPartTransition` guards both the Build/Deploy buttons and `partReducer` (`stateMachine.ts:139-144`, `useBackendPart.ts:42-43`).
- Reads use TanStack Query; part hooks (`useBackendPart`, `useWebPart`, `useLatestBuild`) and `deploy.ts` stay in the card folder.
- Exact hook shape test (`test/usePrivateZeninstallerV2.test.tsx:113`); reducers and `deriveStatus` tested; Playwright mock and integration specs in `pwtests/corp-src`.
- No "ask an administrator" wording; no consent prompt in the card.

## Gaps and required changes

1. **Component structure** (`PrivateZeninstallerV2.tsx`). Follow the ProtoCard order: `Intro`, `PrerequisitesPanel`, action content, `ResultsPanel`, `CardContentMain`, `CardEntrypoint`.
   - `CardContentMain` does not render `Intro`; each part repeats its half instead (`BackendIntro` at 133, `WebIntro` at 198). Render `<Intro appName={...} storageAccountName={...} />` once at the top of `CardContentMain`; `BackendIntro` and `WebIntro` stay as pieces of `Intro` only.
   - The Azure access check runs once for both parts (`usePrivateZeninstallerV2.ts:66`) but renders twice: in a backend-only `CollapsiblePanel` after the steps (169-171) and inline in the frontend part (199). Put it, the frontend's Build settings (`CloudVariableDetailV2`, 201-222) and the `VITE_GITHUB_CLIENT_ID` warning (230-235) in one `PrerequisitesPanel` before the action content.
   - The backend panel starts closed (`useState(false)`, 129) and only renders on access `warning`/`error`, so it is collapsed whenever it has outstanding actions. Open the Prerequisites panel automatically while access or a build setting needs attention.
   - Backend and Frontend (`Part`, 274-292) are action content (Build/Deploy, steps, errors), not panels; keep them in `CardContentMain` as action content.
   - The site link (252-266) is the card's persistent output; put it in a `ResultsPanel` that opens on every transition into `complete`.
   - `CardContentMain` takes the whole `UsePrivateZeninstallerV2` (295) and the entrypoint passes `baseCardContext` beside `privateContext` (316); take `Pick<UsePrivateZeninstallerV2, "privateContext">`. Declare `CardEntrypoint(...): ReactElement` (312).
2. **Raw exception text in the UI, and no console logging**. Raw messages come from `deploy.ts:55` (`messageOf(error)` into `deployError`, also written into the failing step's detail at `stateMachine.ts:167`), `deploy.ts:72` (`error.message` of a live read) and `useLatestBuild.ts:71, 76`; `useBackendPart.ts:66` and `useWebPart.ts:77` pass them to `ErrorText` (`PrivateZeninstallerV2.tsx:150, 249`) and `StepRow`. The card folder has no `console` call. Add a card-local formatter like `friendlySubsError` (`AzureSubscriptionV2/useAzureSubscriptionV2.ts:60`): log the technical message with `[${cardId}]` and the operation (build, deploy, live read), return user text. The card's own thrown messages (`useBackendPart.ts:48`, `useWebPart.ts:60`, `deploy.ts:163`) are already user text.
3. **No correlation ID**: create one in the Build and Deploy click handlers (`PrivateZeninstallerV2.tsx:94, 97`) and in the access retry (`usePrivateZeninstallerV2.ts:69`); pass it through `build`/`deploy`, the `build-started`/`deploy-started` events, `useLatestBuild`, `runDeploy`, `deployBackend`/`deployWeb`, `api/github`, `api/azureArm`, `api/azureBlob` and the logs.
4. **Styling** (`PrivateZeninstallerV2.tsx:280, 285`): `fontWeight` in `sx` for the part heading and summary, and `lineHeight` in `introSx` (38). Use or add theme variants.
5. **Hook return type and JSDoc**: `UsePrivateZeninstallerV2` and `PrivateContext` are in `usePrivateZeninstallerV2.ts:33-47`; `BackendPart`, `WebPart` and `Part` in the part hook files and `deploy.ts`. Move them to `types.ts`. The part hooks and types carry `//` line comments, not JSDoc; add what/where-set/where-implemented per property and `@see` on `build`, `deploy` and `access.retry`.
6. **Tests**: `test/usePrivateZeninstallerV2.test.tsx` covers the reducers, `deriveStatus` and build/deploy through the hook. Add component tests for the panel open rules (Prerequisites on an access warning or missing setting, Results on `complete`) and for the error formatter once added.
7. **Shared code**:
   - `StepRow` (`../StepRow/StepRow`): a card folder shared by five cards (C6).
   - `StatusIcon` from the V1 `components/Card/Card` (14), used by no other card, for the part headers only (not a second card chrome); copy it into the card folder.
   - Used only by this card, so they belong in the card folder (like AccessPassV2's local `api.ts`): `logic/buildStatus` (`getDeployCardPresentation`, `shouldReportBuildFailure`), `fetchDeployedBackend`, `deployZipToFunctionApp` and `updateFunctionAppSettings` in `api/azureArm`, and `readDeployedSite`, `recordDeployedSite`, `uploadStaticSite` and `ensureStaticSiteDataReadAccess` in `api/azureBlob`.
   - `CloudVariableDetailV2` sits loose in `cards/` (C12).
   - `AzureAccessCheck`, `ProcessRetryNotice`, `useGithubVariablesV2`, `useCardResourceAccessV2` (C11).
