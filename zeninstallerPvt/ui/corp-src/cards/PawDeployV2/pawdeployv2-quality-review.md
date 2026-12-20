# PawDeployV2 Quality Review

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`).

## Confirmed gaps

1. **Verification waits on change access**: the lifecycle stays `loading` while the `pawDeployAccess` check ([config.ts:106](./config.ts#L106)) is `checking` ([usePawDeployV2.ts:72](./usePawDeployV2.ts#L72)). A verified deployment should not wait for the deploy-access check, which only needs to gate Deploy ([usePawDeployV2.ts:105](./usePawDeployV2.ts#L105)).
2. **No diagnostics or correlation ID**: the card folder has no `console` call and no correlation ID. Log failures with the card, operation and a per-action ID created in the Deploy handler and passed to the shared deploy hook and token requests.
3. **Error isolation**: no section or card-level error boundaries around `Intro` ([PawDeployV2.tsx:20](./PawDeployV2.tsx#L20)), `Action` ([PawDeployV2.tsx:25](./PawDeployV2.tsx#L25)), `CardContentMain` ([PawDeployV2.tsx:38](./PawDeployV2.tsx#L38)) or the hook ([PawDeployV2.tsx:81](./PawDeployV2.tsx#L81)).
4. **Hook contract and card title**
   - `UsePawDeployV2` is defined in [usePawDeployV2.ts:18](./usePawDeployV2.ts#L18), not `types.ts`, with no JSDoc.
   - The title is `PRIVAVD_PAW_TITLE` in [config.ts:12](./config.ts#L12), used at [stateMachine.ts:24](./stateMachine.ts#L24), not `cardTitle` in `stateMachine.ts`.
5. **Styling**: `Intro` sets `lineHeight` in `sx` ([PawDeployV2.tsx:21](./PawDeployV2.tsx#L21)); use a theme typography variant.
6. **Tests**
   - "links its header action to the deploy workflow, then to the last deploy run" ([test/usePawDeployV2.test.tsx:129](./test/usePawDeployV2.test.tsx#L129)) finds no header link. The same case fails in AvdGalleryV2 and PawImageV2, so the cause is likely in the shared header action.
   - Add tests for a render failure per section and for verified completion while deploy access is missing or unverified.
7. **Shared code**: `PrivAvdDeployContent` ([PawDeployV2.tsx:12](./PawDeployV2.tsx#L12)), `usePrivAvdDeployV2` and `usePrivAvdDone` ([usePawDeployV2.ts:13](./usePawDeployV2.ts#L13)), `useCardResourceAccessV2` ([usePawDeployV2.ts:12](./usePawDeployV2.ts#L12)), `useAzureTokenV2` ([usePawDeployV2.ts:10](./usePawDeployV2.ts#L10)), `useGithubVariablesV2` ([usePawDeployV2.ts:11](./usePawDeployV2.ts#L11)), `AzureAccessCheck` ([PawDeployV2.tsx:9](./PawDeployV2.tsx#L9)) and the loose [cards/CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx) ([PawDeployV2.tsx:13](./PawDeployV2.tsx#L13)) are shared with AvdGalleryV2 and PawImageV2. Confirm each has explicit approval, a design document and tests.

## Verification and roadmap

- Completion comes from the shared `usePrivAvdDone` ([usePawDeployV2.ts:71](./usePawDeployV2.ts#L71), [hooks/util/usePrivAvdDeployV2.ts:189](../../hooks/util/usePrivAvdDeployV2.ts#L189)); confirm a failed resource read cannot complete the card and is shown as a read failure.

## Confirmed alignment

- `permissions` published as `partial` ([usePawDeployV2.ts:94](./usePawDeployV2.ts#L94)); Deploy is gated by the state graph and the access check ([usePawDeployV2.ts:105](./usePawDeployV2.ts#L105)).
