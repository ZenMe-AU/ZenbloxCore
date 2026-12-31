# AccessPassV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`).

## Confirmed gaps

1. **Card-chaining gate**
   - The card starts in `loading`, and `sync-prerequisites` currently changes immediately to `blocked` as soon as `checkPrerequisites` reports the Azure prerequisite, before the shared resolver can distinguish an unregistered/loading prerequisite from a settled incomplete one.
   - The hook and state machine still use `prerequisiteIds`, `prerequisites`, `unmet` and `actualUnmet`; migrate to the scope-explicit `cardPrereqIds`, `unmetCardPrerequisites`, `cardPrereqData`, and the shared `pendingCardPrereqIds`/settled unmet contract. Action-level names, if used locally, become `actionPrereqDefs`, `ActionPrereqDefinition`, `actionPrereqAssessment`, `ActionPrereqAssessment`, and `assessActionPrereqs`; keep card and action scopes distinct. Leave no old names in this card.
   - Preserve settled Azure-login priority, but keep this card `loading` for unregistered/loading Azure Login. Treat a settled incomplete Azure Login as `blocked`, and allow force-unlock only for settled unmet card prerequisites.
   - Card-local tasks: publish `loading` on the first AppContext registration; use the shared pending result before `status.ts`/state resolution; publish and consume the renamed card prerequisite fields. Add a hook/state test matrix for unregistered Azure Login, loading Azure Login, settled complete, and settled signed-out/blocked; add force-unlock tests proving it leaves pending loading intact and can override only settled unmet prerequisites. Re-test shared BaseCard cleanup that clears controlled/local force-unlock once the underlying lifecycle leaves `blocked`, and does not restore it on a later return to `blocked`.
2. **Hook return contract**
   - [useAccessPassV2.ts:172-196](./useAccessPassV2.ts#L172-L196) returns a flat object (`...state.privateContext`, `baseCardContext`, `appContext`, queries and commands), and `UseAccessPassV2` in [types.ts:97](./types.ts#L97) has the same flat shape. The rules require exactly `{ baseCardContext, privateContext }`.
   - [AccessPassV2.tsx:209-211](./AccessPassV2.tsx#L209-L211) passes the whole hook result as `privateContext`.
3. **Correlation ID**
   - The hook keeps one mutable ID in a ref ([useAccessPassV2.ts:62](./useAccessPassV2.ts#L62)), and `refresh(correlationId)` overwrites it ([useAccessPassV2.ts:186](./useAccessPassV2.ts#L186)), so a later refresh relabels earlier in-flight failures.
   - The Create click creates an ID for telemetry only ([SetAccessPass.tsx:73-75](./SetAccessPass.tsx#L73-L75)); [useSetAccessPass.ts](./useSetAccessPass.ts) and [api.ts](./api.ts) do not receive it.
   - Create one ID per user action and pass it through the workflow events, API helpers, token requests and logs.
4. **Raw errors in UI and logs**
   - `toTapErrorMessage` returns the raw message when no rule matches ([logic.ts:79](./logic.ts#L79)); `run-failed` shows it in the user row ([useSetAccessPass.ts:98-99](./useSetAccessPass.ts#L98-L99)).
   - `logFailure` logs the unredacted error object ([useAccessPassV2.ts:47](./useAccessPassV2.ts#L47)), and `reportUiError` logs the raw message ([useAccessPassV2.ts:160-162](./useAccessPassV2.ts#L160-L162)).
   - Return contextual text for the unknown case and log a sanitised category with the card, operation and correlation ID.
5. **Cross-card import**: [useAccessPassV2.ts:16](./useAccessPassV2.ts#L16) imports `PRIVILEGED_GROUP` from `../CreateAdminUsersV2/config`. AppContext is the only cross-card contract; own the value locally or publish it.
6. **Permission guidance**
   - The 403 messages tell the user to "Ensure" they hold Authentication Administrator or Privileged Authentication Administrator ([logic.ts:59](./logic.ts#L59), [logic.ts:72](./logic.ts#L72)), with no Entra or PIM activation guidance.
   - The Prerequisites issue for a denied read already links PIM ([AccessPassV2.tsx:60](./AccessPassV2.tsx#L60)); give the operation errors the same guidance without implying eligibility.
7. **Error isolation**: no section or card-level error boundaries around `Intro` ([AccessPassV2.tsx:28](./AccessPassV2.tsx#L28)), `PrerequisitesPanel` ([AccessPassV2.tsx:40](./AccessPassV2.tsx#L40)), the user list, `ResultsPanel` ([AccessPassV2.tsx:88](./AccessPassV2.tsx#L88)) or the hook ([AccessPassV2.tsx:206-211](./AccessPassV2.tsx#L206-L211)).
8. **Tests**
   - The targeted unit run currently fails all 22 `useAccessPassV2` tests because the hook/test harness still expects the exact two-context shape while the implementation is flat.
   - Add tests for a render failure in each section, correlation propagation through a pass creation, unknown-error fallback text, pending versus settled prerequisites, and force-unlock pending/settled behavior.
   - Re-run and update the theme browser expectation only after confirming the current token and gradient contract.
9. **Shared code**: the user row renders `StepRow` ([SetAccessPass.tsx:13](./SetAccessPass.tsx#L13), [SetAccessPass.tsx:85](./SetAccessPass.tsx#L85)), a shared UI component under `cards/` (see the [StepRow review](../StepRow/steprow-quality-review.md)).

## Verification and roadmap

- `permissions` is published as `partial` ([useAccessPassV2.ts:156](./useAccessPassV2.ts#L156)); audit `cardAccess` ([config.ts:19](./config.ts#L19)) before marking it complete.

## Confirmed alignment

- [status.ts:75-80](./status.ts#L75-L80) resolves lifecycle and issue by first-match rules. Completion means verified internal PrivilegedAccounts membership only ([status.ts:37](./status.ts#L37)); pass-creation access and failed user or policy reads do not remove it, and a failed membership read cannot complete.
- Theme-only styling; local [consoleUrls.ts](./consoleUrls.ts); telemetry only on the explicit Create click ([SetAccessPass.tsx:74-75](./SetAccessPass.tsx#L74-L75)).
