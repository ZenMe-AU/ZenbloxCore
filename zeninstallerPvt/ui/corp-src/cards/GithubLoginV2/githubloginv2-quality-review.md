# GithubLoginV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** State-machine and hook tests are local; verify required unit, integration and UI cases and approved ownership of shared OAuth, token and refresh dependencies.
- **Implementation unverified:** Completion depends on a verified account/session; distinguish session reads from subsequent repository write permissions and test expired/denied sessions.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` registered; `BaseCard`, `blockedIntro={<Intro />}`, `CardEntrypointProps`.
- `RefreshButton` used; permissions published (GitHub `oauthScopes`, status `partial`); local `githubUrls.ts`.
- Console error logging with card context; no raw `.message` in components.

## Gaps and required changes

1. **Named export** `export function CardContentMain` (`GithubLoginV2.tsx:40`); expose only the default export and test through the entrypoint.
2. **Entrypoint style** (`:269`): `const CardEntrypoint = (...) =>` rather than the `function CardEntrypoint` shape in the rules.
3. **Styling**: `fontWeight: 600` in `sx` (`:235`). Use a theme variant.
4. **No exact hook-shape test**: add `expect(Object.keys(card)).toEqual(["baseCardContext", "privateContext"])` to `test/useGithubLoginV2.test.tsx`.
5. **No correlation ID**: sign-in, sign-up, profile and sign-out clicks should create and propagate one through `api/github`, `api/backend` and OAuth helpers.
6. **Hook return type** in `useGithubLoginV2.ts`; move to `types.ts` with JSDoc.
7. **Shared code**: `logic/oauth`, `logic/tokenStore`, `logic/browserStore`, `hooks/util/useRefreshIndicator`.
8. **Token handling**: confirm no token appears in card context (redaction by `SensitiveToken` type).
