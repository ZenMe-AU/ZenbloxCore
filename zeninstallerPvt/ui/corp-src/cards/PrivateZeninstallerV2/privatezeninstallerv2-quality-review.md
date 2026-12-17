# PrivateZeninstallerV2 Quality Review

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` registered; `BaseCard`, `blockedIntro`, `CardEntrypointProps`; default export only.
- Exact hook shape test (`test/usePrivateZeninstallerV2.test.tsx:113`); `CollapsiblePanel` used.
- Part hooks (`useBackendPart`, `useWebPart`, `useLatestBuild`) stay local and are JSDoc-documented.

## Gaps and required changes

1. **Styling** (`PrivateZeninstallerV2.tsx:280, 285`): `fontWeight` in `sx` for the part heading and summary. Add a theme variant.
2. **Raw exception text** (`useBackendPart.ts:66`, `useWebPart.ts:77`, `useLatestBuild.ts:21`): `error?.message` is passed to UI state. Use a formatter.
3. **Component structure**: three intros (`BackendIntro`, `WebIntro`, `Intro`) plus `BackendContent`, `WebContent`, `Part` in a 321-line file; the rules list one `Intro`, optional panels, `CardContentMain`. Split into the standard shape and treat Backend/Web as panels.
4. **Shared `Card` component** (`components/Card/Card`) is used inside a BaseCard; confirm it is not a second card chrome.
5. **No correlation ID**: create in Build and Deploy clicks; pass through `deploy.ts`, `api/github`, `api/azureArm` and logs.
6. **Hook return type** in `usePrivateZeninstallerV2.ts` not `types.ts`.
7. **Single test file**: only one test file for 8 modules; add tests for part hooks and deploy logic.
8. **Shared code**: `StepRow`, `AzureAccessCheck`, `ProcessRetryNotice`.
