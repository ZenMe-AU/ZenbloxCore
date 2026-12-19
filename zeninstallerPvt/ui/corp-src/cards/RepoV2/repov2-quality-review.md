# RepoV2 Quality Review

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` and card-ID registry usage (`SharedCardDataById`); `BaseCard`, `blockedIntro={<Intro />}`, `CardEntrypointProps`.
- `types.ts` present; sub-hooks (`useGithubRepo`, `useGithubEnvironment`) split by domain with JSDoc; `RefreshButton` beside section labels.
- Exact hook shape test (`test/useRepoV2.test.tsx:116`); local `githubUrls.ts`.

## Gaps and required changes

1. **Named export** `export function CardContentMain` (`RepoV2.tsx:29`); expose only the default export.
2. **Raw exception text** (`useGithubRepo.ts:155, 192, 203`): `Clone failed: ${error.message}`, `Failed to create branch: ${…}`, `Could not verify repository template: ${…}` are stored as user-visible errors. Use formatters; log details only.
3. **Styling**: `fontWeight` in `sx` at `RepoDetail.tsx:51, 303, 316`. Use theme variants.
4. **No `permissions` declaration** found in `useRepoV2.ts`; publish one (`partial` or `not-declared`) as every initialised card must.
5. **No correlation ID**: create in create/clone/branch/refresh clicks; pass through `api/github`, `api/backend` and logs.
6. **Hook return type** `UseRepoV2` is in `useRepoV2.ts`; `types.ts` holds other types. Move it there.
7. **Panels**: no `CollapsiblePanel`; repository/environment selections are the card's results, so apply the Results completion/error rules.
8. **Component size**: `RepoDetail.tsx` is 422 lines; split to small components.
