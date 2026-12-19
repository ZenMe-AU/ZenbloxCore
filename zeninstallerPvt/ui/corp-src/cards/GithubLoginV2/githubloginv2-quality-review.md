# GithubLoginV2 Quality Review

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **Named export for tests**: [GithubLoginV2.tsx:40](./GithubLoginV2.tsx#L40) exports `CardContentMain`, and [test/useGithubLoginV2.test.tsx:12](./test/useGithubLoginV2.test.tsx#L12) imports it. The implementation module should expose only the default export; test through `CardEntrypoint`.
2. **Hook contract**: `UseGithubLoginV2` is `ReturnType<typeof useGithubLoginV2>` ([useGithubLoginV2.ts:405](./useGithubLoginV2.ts#L405)), not a documented type in `types.ts`.
3. **Entrypoint style**: `CardEntrypoint` is an arrow function constant ([GithubLoginV2.tsx:269](./GithubLoginV2.tsx#L269)); the rules use `function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement`.
4. **Unsanitised logs**: the token exchange failure logs the raw error object ([useGithubLoginV2.ts:219](./useGithubLoginV2.ts#L219)). Log a sanitised category with the operation; the exchange handles a token.
5. **Correlation ID**: none for sign-in ([useGithubLoginV2.ts:290](./useGithubLoginV2.ts#L290)), PAT sign-in, refresh or sign-out.
6. **Error isolation**: no section or card-level error boundaries around `Intro` ([GithubLoginV2.tsx:21](./GithubLoginV2.tsx#L21)), `CardContentMain` ([GithubLoginV2.tsx:40](./GithubLoginV2.tsx#L40)) or the hook ([GithubLoginV2.tsx:269](./GithubLoginV2.tsx#L269)).
7. **Styling**: `fontWeight: 600` in `sx` for the signed-in login ([GithubLoginV2.tsx:235](./GithubLoginV2.tsx#L235)), and `lineHeight` in `Intro` ([GithubLoginV2.tsx:25](./GithubLoginV2.tsx#L25)). Use theme variants.
8. **Tests**: [test/useGithubLoginV2.test.tsx](./test/useGithubLoginV2.test.tsx) and [test/useGithubLoginStateMachine.test.ts](./test/useGithubLoginStateMachine.test.ts) pass, but no test asserts `Object.keys(card)` equals `["baseCardContext", "privateContext"]`. Add the shape test and a render-failure test per section.
9. **Shared code**: `logic/oauth` ([useGithubLoginV2.ts:9](./useGithubLoginV2.ts#L9)), `logic/browserStore` ([useGithubLoginV2.ts:10](./useGithubLoginV2.ts#L10)), `logic/tokenStore` ([useGithubLoginV2.ts:11](./useGithubLoginV2.ts#L11)), `useRefreshIndicator` ([GithubLoginV2.tsx:15](./GithubLoginV2.tsx#L15)) and `RefreshButton` ([GithubLoginV2.tsx:14](./GithubLoginV2.tsx#L14)).

## Confirmed alignment

- The token is published as `SensitiveToken` (`githubToken`, [useGithubLoginV2.ts:389](./useGithubLoginV2.ts#L389)), so card info redacts it.
- PAT validation and sign-in errors shown to the user are written by the card ([GithubLoginV2.tsx:81](./GithubLoginV2.tsx#L81)), not raw exceptions.
- `cardId` and `cardTitle` in [stateMachine.ts:18-19](./stateMachine.ts#L18-L19); `permissions` published as `partial` with the OAuth scopes ([useGithubLoginV2.ts:387](./useGithubLoginV2.ts#L387)).
