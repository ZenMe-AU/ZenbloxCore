# GithubLoginV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [root UI design decisions](../../../README.md), [card design rules](../card_design_rules.md), and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md).

## Confirmed gaps

1. **Card-chaining lifecycle**: GitHub Login is a leaf and already starts with a `loading` state in [stateMachine.ts](./stateMachine.ts), but the hook must continue publishing that first lifecycle to AppContext and remain loading until session restoration or authentication initialization settles. It has no card-level prerequisite to wait for.
   - Local task: keep the existing first AppContext publication as `loading`; preserve existing leaf lifecycle priorities and add loading→ready/action/complete/error transitions only where not already present.
   - Test: assert the first published lifecycle is `loading`, then loading resolves through the existing sign-in/session states and never transitions to `blocked` for a nonexistent or pending card prerequisite.
2. **Scope-explicit identifiers**: GitHub Login has no card/action prerequisite declarations currently requiring migration. It must consume the shared contract only through the `cardPrereqIds`/`cardPrereqData`/`unmetCardPrerequisites` names if downstream or shared hooks expose them.
3. **Named implementation exports**: `CardContentMain` remains a named export in [GithubLoginV2.tsx](./GithubLoginV2.tsx), and the test harness imports it directly. The card implementation module should expose only `CardEntrypoint` as the default export.
4. **Unused implementation symbol**: [GithubLoginV2.tsx](./GithubLoginV2.tsx) imports the `AppContext` type but does not use that type import. This does not remove AppContext registration: [useGithubLoginV2.ts](./useGithubLoginV2.ts) receives `AppContext` at runtime and registers/publishes through `useCardAppContext(appStore, initialCardContext)`. [GithubLoginV2.tsx](./GithubLoginV2.tsx) also defines `GithubSignupButton` but never renders it.
5. **Entrypoint style**: `CardEntrypoint` is an arrow function constant. The card standard requires a typed function declaration with `CardEntrypointProps`.
6. **Hook contract**: [useGithubLoginV2.ts](./useGithubLoginV2.ts) exposes `UseGithubLoginV2` only through `ReturnType<typeof useGithubLoginV2>`, and has no card-local `types.ts` contract with the required JSDoc for private-context properties and callbacks.
7. **Top-level private-context contract**: the hook returns the required top-level `baseCardContext` and `privateContext` keys, but `privateContext` is structurally assembled without a canonical documented type. Tests do not assert the exact top-level shape or that `privateContext.baseCardContext` and `privateContext.appContext` reference the matching public contexts.
8. **Unsanitised and inconsistent diagnostics**: [useGithubLoginV2.ts](./useGithubLoginV2.ts) logs the raw token-exchange error object, and the PAT, missing backend configuration, and login-failure paths log generic unstructured messages. Diagnostics must use safe card/operation context, a valid correlation ID, and an error category or code rather than credentials or raw exceptions.
9. **Correlation ID**: no correlation ID is created or propagated for direct-PAT sign-in, OAuth sign-in, refresh, logout, or system-initialised session restoration. Callback and asynchronous API work also lacks trace context. This conflicts with the accepted [correlation-ID decision](../../../../../Documentation/Decisions/correlation-id.md).
10. **Error isolation**: there are no local section boundaries around the intro, action content, or card entrypoint/hook failure scope. A render failure could take down more of the card than its owning section.
11. **Typed failure classification**: sign-in and verification failures currently become lifecycle state and generic console messages, but do not preserve structured card-local failure kind, operation purpose, safe status/code, or recovery information in the hook contract.
12. **Styling**: [GithubLoginV2.tsx](./GithubLoginV2.tsx) uses `lineHeight` and `fontWeight` in `sx`; lint requires theme typography variants or a Typography variant instead. Existing card text should remain theme-driven.
13. **Test coverage gaps**: the suite covers lifecycle, PAT and backend sign-in, OAuth callback, session expiry, stored-session verification, and logout isolation. It does not assert exact hook return shape, private/public context references, named-export removal, section render recovery, or sanitised diagnostics.

## Confirmed alignment

- [stateMachine.ts](./stateMachine.ts) defines card-local ID/title constants, lifecycle states, transitions and a guard/reducer.
- The card publishes `githubAccount`, `githubToken`, and `githubMode` through the typed [AppContext registry](../../appContext.ts); consumers use those fields rather than the private hook context.
- `githubToken` is held in `SensitiveToken`, and tests confirm it is absent from shared JSON and raw token text.
- PAT validation and UI-facing PAT/sign-in errors are card-owned and do not expose raw exceptions.
- OAuth sign-in uses PKCE, and tests verify verifier and redirect parameters plus independent card-session storage.
- Direct and backend sessions are isolated by card ID and the card-specific session-expiry event.
- The app-level card registry and downstream GitHub consumers are covered by tests in the same repository.

## Verification

- `pnpm exec vitest run corp-src/cards/GithubLoginV2/test` passes: 2 test files, 9 tests.
- `pnpm exec eslint corp-src/cards/GithubLoginV2` reports 2 errors and 19 warnings. The errors are the unused `AppContext` type import and unused `GithubSignupButton`; the remaining findings include the two theme typography violations and spelling warnings.
- No focused browser test was run as part of this review.

**Shared precondition:** Met. These tasks are independently actionable; the shared `COMPAT(prereq-names)` layer stays until every card has moved (see [CARD_CHAINING_PLAN.md](../CARD_CHAINING_PLAN.md)). GitHub Login has no card prerequisite or card-local force-unlock API; BaseCard force-unlock cleanup is shared behavior and needs no card-specific implementation here.
