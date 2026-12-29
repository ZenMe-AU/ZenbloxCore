# ProtoCard Quality Review

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). ProtoCard is the template for new cards, so its gaps spread to every card copied from it. Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`).

## Confirmed gaps

1. **State shape**: `State` is a flat `BaseCardContext & { error }` ([stateMachine.ts:25](./stateMachine.ts#L25)); the rules' Context and State pattern keeps the workflow lifecycle at the top level with the standard fields under `baseCardContext` and card data under `privateContext`.
2. **Correlation ID**: one ID per mount in a ref ([useProtoCard.ts:25](./useProtoCard.ts#L25)), stamped on every event by `dispatchWithCorrelation` ([useProtoCard.ts:45](./useProtoCard.ts#L45)), so all actions share it. The guide requires a new ID in each user action's event handler and forbids a card-wide current ID.
3. **Error boundary fallback and coverage**
   - `SectionErrorBoundary` ([ProtoCard.tsx:73](./ProtoCard.tsx#L73)) shows `error.message` in the fallback ([ProtoCard.tsx:99](./ProtoCard.tsx#L99)) and logs the raw message and stack ([ProtoCard.tsx:85-88](./ProtoCard.tsx#L85-L88)).
   - `Intro` ([ProtoCard.tsx:142](./ProtoCard.tsx#L142)), `blockedIntro` ([ProtoCard.tsx:490](./ProtoCard.tsx#L490)) and the entrypoint ([ProtoCard.tsx:480](./ProtoCard.tsx#L480)) have no boundary, and there is no card-level boundary around the hook.
   - The fallback should be user-friendly with a safe recovery action, as AzureLoginV2's `CardBoundary` does ([AzureLoginV2/AzureLoginV2.tsx:25](../AzureLoginV2/AzureLoginV2.tsx#L25)).
4. **Side effects in the reducer**: the `transition` case logs and throws ([stateMachine.ts:116-120](./stateMachine.ts#L116-L120)), and `ui-error` logs ([stateMachine.ts:124-125](./stateMachine.ts#L124-L125)), inside the reducer. Keep the reducer pure; guard and log at the event handler, which already catches.
5. **Hook contract**
   - `UseProtoCard` is defined in [useProtoCard.ts:12](./useProtoCard.ts#L12), not `types.ts`, without per-property JSDoc.
   - Components take the whole `UseProtoCard` (for example [ProtoCard.tsx:237](./ProtoCard.tsx#L237), [ProtoCard.tsx:447](./ProtoCard.tsx#L447)) rather than `Pick<UseProtoCard, "privateContext">`.
   - `serializeContext` is imported and unused ([useProtoCard.ts:8](./useProtoCard.ts#L8)).
6. **No permissions publication**: the AppContext update has no `permissions` ([useProtoCard.ts:38-42](./useProtoCard.ts#L38-L42)); the template should show `not-declared` or a `partial` example.
7. **Card info context**: `getBaseCardContext` supplies `getHookContextJson` ([stateMachine.ts:62](./stateMachine.ts#L62), [stateMachine.ts:142](./stateMachine.ts#L142)), so BaseCard's [CardInfo.tsx:64](../../components/baseCard/CardInfo.tsx#L64) shows a "hookContext JSON" viewer of the reducer state instead of the "privateContext JSON" viewer.
8. **Tests**
   - [test/ProtoCard.test.tsx](./test/ProtoCard.test.tsx) expects the nested shape (`blocked.baseCardContext.unmetCardPrerequisites`, [test/ProtoCard.test.tsx:90](./test/ProtoCard.test.tsx#L90)), so three cases fail ([80](./test/ProtoCard.test.tsx#L80), [110](./test/ProtoCard.test.tsx#L110), [123](./test/ProtoCard.test.tsx#L123)) until item 1 is fixed.
   - [test/protoCardResults.browser.test.tsx:15](./test/protoCardResults.browser.test.tsx#L15) expects "privateContext JSON" ([test/protoCardResults.browser.test.tsx:37](./test/protoCardResults.browser.test.tsx#L37)), so both widths fail until item 7 is fixed.
   - Add a render-failure test per section, including the blocked intro.

## Verification and roadmap

- Demonstrate read verification independently of change access (an action-level access check that disables an action without affecting `complete`) and an essential-read failure that shows the issue and cannot complete.
- Demonstrate a dedicated error formatter, and the consent authority check before any consent prompt.

## Confirmed alignment

- Component order `Intro`, `PrerequisitesPanel`, `ActionContent`, `ResultsPanel`, `CardContentMain`, `CardEntrypoint` ([ProtoCard.tsx:142-480](./ProtoCard.tsx#L142-L480)); default export only ([ProtoCard.tsx:503](./ProtoCard.tsx#L503)); `blockedIntro={<Intro />}`.
- Panels follow the expansion rules: Prerequisites opens on `ready` ([ProtoCard.tsx:323](./ProtoCard.tsx#L323)), Results on `commit`, `complete` and `error` ([ProtoCard.tsx:403](./ProtoCard.tsx#L403)).
- `cardId` and `cardTitle` in [stateMachine.ts:16-17](./stateMachine.ts#L16-L17); exact hook-shape test in [test/appContext.test.tsx:116](./test/appContext.test.tsx#L116).
