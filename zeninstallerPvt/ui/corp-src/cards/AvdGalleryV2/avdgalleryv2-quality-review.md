# AvdGalleryV2 Quality Review

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`).

## Confirmed gaps

1. **Verification waits on change access**
   - The lifecycle stays `loading` while `access.status === "checking"` ([useAvdGalleryV2.ts:133](./useAvdGalleryV2.ts#L133)), and the request is the deploy request `avdGalleryAccess` with read-write actions ([config.ts:68](./config.ts#L68), [useAvdGalleryV2.ts:99](./useAvdGalleryV2.ts#L99)).
   - A verified deployment cannot show `complete` until the change-access check answers. Deploy is already gated on `access.status === "ready"` ([useAvdGalleryV2.ts:176](./useAvdGalleryV2.ts#L176)); verification should not wait for it.
2. **Raw errors**
   - The hook puts `locationsQuery.error?.message` into `privateContext.locationsError` ([useAvdGalleryV2.ts:182](./useAvdGalleryV2.ts#L182)), which card info displays; the UI itself shows friendly text.
   - The location and country lookups `console.warn` the raw error object ([useAvdGalleryV2.ts:110](./useAvdGalleryV2.ts#L110), [useAvdGalleryV2.ts:123](./useAvdGalleryV2.ts#L123)).
   - Keep only a flag or category in the context and log sanitised diagnostics with the operation.
3. **Correlation ID**: none. The Deploy action, its token requests and logs need a per-action ID.
4. **Error isolation**: [AvdGalleryV2.tsx](./AvdGalleryV2.tsx) has no section or card-level error boundaries around `Intro` ([AvdGalleryV2.tsx:21](./AvdGalleryV2.tsx#L21)), `Action` ([AvdGalleryV2.tsx:30](./AvdGalleryV2.tsx#L30)), `CardContentMain` ([AvdGalleryV2.tsx:43](./AvdGalleryV2.tsx#L43)) or the hook ([AvdGalleryV2.tsx:102](./AvdGalleryV2.tsx#L102)).
5. **Hook contract and card title**
   - `UseAvdGalleryV2` is defined in [useAvdGalleryV2.ts:32](./useAvdGalleryV2.ts#L32), not `types.ts`, with no JSDoc.
   - The title is `AVD_GALLERY_V2_TITLE` in [config.ts:59](./config.ts#L59), used at [stateMachine.ts:31](./stateMachine.ts#L31); the rules ask for a `cardTitle` constant in `stateMachine.ts`.
6. **Styling**: `Intro` sets `lineHeight` in `sx` ([AvdGalleryV2.tsx:23](./AvdGalleryV2.tsx#L23)); use a theme typography variant.
7. **Tests**
   - Three cases in [test/useAvdGalleryV2.test.tsx](./test/useAvdGalleryV2.test.tsx) fail: the header action link is `undefined` ([386](./test/useAvdGalleryV2.test.tsx#L386)), and the two PAW location cases ([400](./test/useAvdGalleryV2.test.tsx#L400), [415](./test/useAvdGalleryV2.test.tsx#L415)) find no location value. Fix the card or update the tests to the current UI.
   - Add tests for a render failure per section and for verified completion while deploy access is missing or unverified.
8. **Shared code**: the card uses `PrivAvdDeployContent` ([PrivAvdDeployCard.tsx](../../components/PrivAvdDeployCard/PrivAvdDeployCard.tsx)), `usePrivAvdDeployV2` and `usePrivAvdDone` ([hooks/util/usePrivAvdDeployV2.ts](../../hooks/util/usePrivAvdDeployV2.ts)), `useCardResourceAccessV2` ([hooks/util/useAzureCardAccessV2.ts](../../hooks/util/useAzureCardAccessV2.ts)), `useAzureTokenV2`, `useGithubVariablesV2`, `AzureAccessCheck` and the loose [cards/CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx), shared with PawImageV2 and PawDeployV2 ([AvdGalleryV2.tsx:9-15](./AvdGalleryV2.tsx#L9-L15), [useAvdGalleryV2.ts:12-15](./useAvdGalleryV2.ts#L12-L15)). Confirm each has explicit approval, a design document and tests.

## Verification and roadmap

- Completion comes from the shared `usePrivAvdDone` ([hooks/util/usePrivAvdDeployV2.ts:189](../../hooks/util/usePrivAvdDeployV2.ts#L189), called at [useAvdGalleryV2.ts:129](./useAvdGalleryV2.ts#L129)): a successful deploy report, or a failed or cancelled last deploy whose resources all exist in Azure. Confirm a failed resource read cannot complete the card and is shown as a read failure, not "not deployed".

## Confirmed alignment

- `permissions` published as `partial` with read token scopes and the deploy resource access ([useAvdGalleryV2.ts:168](./useAvdGalleryV2.ts#L168)).
- Location and API helpers ([location.ts](./location.ts), [api.ts](./api.ts)) are local and tested ([test/location.test.ts](./test/location.test.ts), [test/api.test.ts](./test/api.test.ts)).
