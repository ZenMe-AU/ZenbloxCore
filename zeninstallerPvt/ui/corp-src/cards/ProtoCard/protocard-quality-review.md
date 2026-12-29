# ProtoCard Quality Review

Reviewed against the [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md), [UI design decisions](../../../README.md#design-decisions), and [repository design decisions](../../../../../README.md#design-decisions). ProtoCard is a template for new cards, so unresolved examples can spread.

## Remaining gaps

1. **Render recovery and error guidance.** [ProtoCard.tsx](./ProtoCard.tsx) isolates the intro, prerequisites, action content, results and card entrypoint, and reports failures without exposing unknown error details. Its render fallbacks have no retry or recovery action, and action and prerequisite failures use generic text rather than contextual guidance. Agree on user-facing copy and safe recovery behavior before adding controls; a render retry must not silently restart work or imply rollback.

2. **Misleading lifecycle summary.** [summaryFor](./stateMachine.ts) returns “Ready to proceed” for `action`, `commit`, `complete` and `error`. Agree on state-appropriate user-facing text before changing it.

3. **Card-info contract requires shared-owner work.** ProtoCard passes its hook return as `privateContext`, but [CardInfo.tsx](../../components/baseCard/CardInfo.tsx) ignores that prop and renders `hookContext JSON` from `getHookContextJson`. ProtoCard's current accessor serializes reducer state rather than the actual hook return. Coordinate a shared BaseCard fix that displays and safely redacts the private context, excluding the separately displayed contexts and dispatch. Removing the accessor alone would make the existing view unavailable.

4. **Shared diagnostic tests remain failing.** Two ProtoCard browser tests and two shared CardInfo tests fail because the expected private-context viewer is absent; the latter also checks unserialisable contexts. Shared BaseCard integration tests exercising the same contract fail independently of ProtoCard's state. Re-run these tests after the shared fix. Scoped ProtoCard lint has no errors but retains eight spelling warnings.

## Confirmed alignment

- The hook returns the private context directly, including `baseCardContext`, `appContext` and `dispatch`; card-local state and the BaseCard projection are separated ([useProtoCard.ts](./useProtoCard.ts), [stateMachine.ts](./stateMachine.ts), [types.ts](./types.ts)).
- Selected prerequisite IDs are published to AppContext and covered by a transitive prerequisite test. User actions and system checks use separate W3C-format correlation IDs; a user edit retains its ID for its follow-up check.
- The reducer has a guarded transition graph and no logging side effects. Section and entrypoint failures are isolated, unknown errors are sanitised, and caught errors classified as safe are attached to diagnostics and telemetry.
- Template comments reflect advisory access checks and keep operation-step failures in action content. The broken refresh example was removed, and [RIBBON_DESIGN.md](./RIBBON_DESIGN.md) reflects BaseCard ribbon ownership.
- ProtoCard unit tests cover loading accessibility, dependency changes, lifecycle transitions, correlation, failure isolation and sanitisation. The UI TypeScript build passes.

## Cross-cutting scope

- The repository requires a `business-context.md` for each UI or user-accessible API ([decision](../../../../../Documentation/Decisions/business-context.md)). No such file was found at the installer UI module root. Clarify the application-level business context and whether this developer-only prototype needs separate coverage.
- [AppContext](../../appContext.ts) supplies `{ status: "not-declared" }` when ProtoCard publishes no permission declaration. This is not a permissions audit.

## Verification commands

From `zeninstallerPvt\ui`:

- `pnpm exec vitest run --project unit corp-src\cards\ProtoCard\test` — 24 passed.
- `pnpm exec vitest run --project web corp-src\cards\ProtoCard\test\protoCardResults.browser.test.tsx` — two failures on the shared viewer contract.
- `pnpm exec vitest run --project unit corp-src\components\baseCard\test\CardInfo.test.tsx` — four passed, two failed on the shared viewer contract.
- `pnpm exec eslint corp-src\cards\ProtoCard` — no errors, eight spelling warnings.
- `pnpm exec tsc -b --pretty false` — passed.
