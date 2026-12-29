# PawImageV2 Quality Review

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`).

## Confirmed gaps

1. **Raw errors in UI**
   - `galleryLocationQuery.error?.message` or `packageAccountQuery.error?.message` goes into the lifecycle error ([usePawImageV2.ts:159](./usePawImageV2.ts#L159)), the header summary "Couldn't check the PAW gallery location: …" ([usePawImageV2.ts:174](./usePawImageV2.ts#L174)) and `galleryLocationCheck.error` ([usePawImageV2.ts:204](./usePawImageV2.ts#L204)), which is shown in an alert ([PawImageV2.tsx:79-81](./PawImageV2.tsx#L79-L81)).
   - `vmSizesError` also holds the raw message in the context ([usePawImageV2.ts:194](./usePawImageV2.ts#L194)).
   - Show contextual text and log sanitised details.
2. **Verification waits on change access**: the lifecycle stays `loading` while the `pawImageAccess` check ([config.ts:92](./config.ts#L92)) is `checking` ([usePawImageV2.ts:155-156](./usePawImageV2.ts#L155-L156)). A verified image should not wait for the build-access check, which only needs to gate the build ([usePawImageV2.ts:191-192](./usePawImageV2.ts#L191-L192)).
3. **No diagnostics or correlation ID**: the card folder has no `console` call and no correlation ID. Log failures with the card, operation and a per-action ID created in the build handler.
4. **Error isolation**: no section or card-level error boundaries around `Intro` ([PawImageV2.tsx:21](./PawImageV2.tsx#L21)), `Action` ([PawImageV2.tsx:26](./PawImageV2.tsx#L26)), `CardContentMain` ([PawImageV2.tsx:39](./PawImageV2.tsx#L39)) or the hook ([PawImageV2.tsx:112](./PawImageV2.tsx#L112)).
5. **Hook contract and card title**
   - `UsePawImageV2` is defined in [usePawImageV2.ts:23](./usePawImageV2.ts#L23), not `types.ts`, with no JSDoc.
   - The title is `PRIVAVD_IMAGE_TITLE` in [config.ts:12](./config.ts#L12), used at [stateMachine.ts:24](./stateMachine.ts#L24), not `cardTitle` in `stateMachine.ts`.
6. **Styling**: `Intro` sets `lineHeight` in `sx` ([PawImageV2.tsx:22](./PawImageV2.tsx#L22)); use a theme typography variant.
7. **Tests**
   - Seven cases in [test/usePawImageV2.test.tsx](./test/usePawImageV2.test.tsx) fail. Fix the card or update the tests to the current UI:
     - the gallery-location link ([159](./test/usePawImageV2.test.tsx#L159))
     - the build VM size picker cases ([288](./test/usePawImageV2.test.tsx#L288), [310](./test/usePawImageV2.test.tsx#L310), [326](./test/usePawImageV2.test.tsx#L326), [363](./test/usePawImageV2.test.tsx#L363))
     - a setting cleared and saved empty ([377](./test/usePawImageV2.test.tsx#L377))
     - the header action link ([421](./test/usePawImageV2.test.tsx#L421)), which also fails in AvdGalleryV2 and PawDeployV2
   - Add tests for a render failure per section and for verified completion while build access is missing or unverified.
8. **Shared code**: `PrivAvdDeployContent` ([PawImageV2.tsx:13](./PawImageV2.tsx#L13)), `usePrivAvdDeployV2` and `usePrivAvdDone` ([usePawImageV2.ts:16](./usePawImageV2.ts#L16)), `useCardResourceAccessV2` ([usePawImageV2.ts:15](./usePawImageV2.ts#L15)), `useAzureTokenV2` ([usePawImageV2.ts:13](./usePawImageV2.ts#L13)), `useGithubVariablesV2` ([usePawImageV2.ts:14](./usePawImageV2.ts#L14)) and `AzureAccessCheck` ([PawImageV2.tsx:9](./PawImageV2.tsx#L9)) are shared with AvdGalleryV2 and PawDeployV2. Confirm each has explicit approval, a design document and tests.

## Verification and roadmap

- Completion comes from the shared `usePrivAvdDone` with the latest gallery image version and package storage account ([usePawImageV2.ts:153](./usePawImageV2.ts#L153)); confirm a failed read of either cannot complete the card.
- Confirm the Prerequisites panel opens for a gallery-location error: `collapsePrerequisitesByDefault` is set for both `mismatch` and `error` ([PawImageV2.tsx:88](./PawImageV2.tsx#L88)).

## Confirmed alignment

- Azure helpers ([azure.ts](./azure.ts), [api.ts](./api.ts)) are local and `azure.ts` has its own tests ([test/azure.test.ts](./test/azure.test.ts)).
- `permissions` published as `partial` ([usePawImageV2.ts:186](./usePawImageV2.ts#L186)).
