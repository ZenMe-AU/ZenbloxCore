# ProtoCard Quality Review

Reviewed against the [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md), [UI design decisions](../../../README.md#design-decisions), and [repository design decisions](../../../../../README.md#design-decisions). ProtoCard is a template for new cards, so unresolved examples can spread.

## Remaining gaps

1. **Card-chaining gate**
   - ProtoCard is already first registered with `loading`, and its tests cover custom dependency state. It still derives `unmetCardPrerequisites` from the current `checkPrerequisites` result and converts that result directly to loading/blocked without the approved pending-versus-settled distinction.
   - Migrate the template to `cardPrereqIds`, `unmetCardPrereqIds`, `cardPrereqData`, `pendingCardPrereqIds` and `actualUnmetCardPrereqIds` atomically with the shared resolver/naming migration. Action-level names become `actionPrereqDefs`, `ActionPrereqDefinition`, `actionPrereqAssessment`, `ActionPrereqAssessment`, and `assessActionPrereqs`; keep card and action scopes distinct. No old names or backwards-compatibility layer should remain.
   - Keep loading while selected prerequisite cards are unregistered/loading. Only after pending clears may settled incomplete prerequisites make the template blocked. Force-unlock must not bypass pending prerequisites.
   - Card-local tasks: use the shared pending/settled result in template sync/check events, add unregistered/loading versus settled-incomplete tests, and add force-unlock clearing tests that cover leaving `blocked` and not restoring an override on a later blocked return. No additional card-specific product behavior is needed beyond this template behavior.
2. **Render recovery and error guidance.** [ProtoCard.tsx](./ProtoCard.tsx) isolates the intro, prerequisites, action content, results and card entrypoint, and reports failures without exposing unknown error details. Its render fallbacks have no retry or recovery action, and action and prerequisite failures use generic text rather than contextual guidance. Agree on user-facing copy and safe recovery behavior before adding controls; a render retry must not silently restart work or imply rollback.

2. **Misleading lifecycle summary.** [summaryFor](./stateMachine.ts) returns “Ready to proceed” for `action`, `commit`, `complete` and `error`. Agree on state-appropriate user-facing text before changing it.

3. **Shared integration tests remain failing.** Two [BaseCard integration tests](../../integration/test/basecardlifecycle.test.ts) fail on card expansion and focus before the CardInfo assertions. These failures are independent of the private-context viewer. Scoped ProtoCard lint retains spelling warnings.

## Confirmed alignment

- The hook returns the private context directly, including `baseCardContext`, `appContext` and `dispatch`; card-local state and the BaseCard projection are separated ([useProtoCard.ts](./useProtoCard.ts), [stateMachine.ts](./stateMachine.ts), [types.ts](./types.ts)).
- Selected prerequisite IDs are published to AppContext and covered by a transitive prerequisite test. User actions and system checks use separate W3C-format correlation IDs; a user edit retains its ID for its follow-up check.
- The reducer has a guarded transition graph and no logging side effects. Section and entrypoint failures are isolated, unknown errors are sanitised, and caught errors classified as safe are attached to diagnostics and telemetry.
- Template comments reflect advisory access checks and keep operation-step failures in action content. The broken refresh example was removed, and [RIBBON_DESIGN.md](./RIBBON_DESIGN.md) reflects BaseCard ribbon ownership.
- CardInfo displays the supplied private context, excluding the separately displayed contexts and dispatch; it reports serialization failures without hiding card content.
- ProtoCard unit tests cover loading accessibility, dependency changes, lifecycle transitions, correlation, failure isolation and sanitisation. The UI TypeScript build passes.

## Cross-cutting scope

- The repository requires a `business-context.md` for each UI or user-accessible API ([decision](../../../../../Documentation/Decisions/business-context.md)). No such file was found at the installer UI module root. Clarify the application-level business context and whether this developer-only prototype needs separate coverage.
- [AppContext](../../appContext.ts) supplies `{ status: "not-declared" }` when ProtoCard publishes no permission declaration. This is not a permissions audit.

## Verification commands

From `zeninstallerPvt\ui`:

- `pnpm exec vitest run --project unit corp-src\cards\ProtoCard\test` — 24 passed.
- `pnpm exec vitest run --project web corp-src\cards\ProtoCard\test\protoCardResults.browser.test.tsx` — two passed.
- `pnpm exec vitest run --project unit corp-src\components\baseCard\test\CardInfo.test.tsx` — nine passed.
- `pnpm exec vitest run --project unit corp-src\integration\test\basecardlifecycle.test.ts` — ten passed, two failed on expansion and focus.
- `pnpm exec eslint corp-src\cards\ProtoCard` — no errors, eight spelling warnings.
- `pnpm exec tsc -b --pretty false` — passed.
