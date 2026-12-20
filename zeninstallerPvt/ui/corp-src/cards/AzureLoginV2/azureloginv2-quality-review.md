# AzureLoginV2 Quality Review

Static review against the [card design rules](../card_design_rules.md), the [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) and the card's own [README](./README.md) and [TECHNICAL_DESIGN.md](./TECHNICAL_DESIGN.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`).

## Confirmed gaps

1. **Correlation ID**
   - Only the tenant-listing query creates one ([useAzureLoginV2.ts:167-171](./useAzureLoginV2.ts#L167-L171)), and the section boundary creates a fresh ID per render failure ([AzureLoginV2.tsx:31-32](./AzureLoginV2.tsx#L31-L32)).
   - Sign-in, tenant confirmation ([useAzureLoginV2.ts:305](./useAzureLoginV2.ts#L305)), consent request ([useAzureLoginV2.ts:507](./useAzureLoginV2.ts#L507)), consent skip, sign-out ([useAzureLoginV2.ts:422](./useAzureLoginV2.ts#L422)) and sign-in again ([useAzureLoginV2.ts:594](./useAzureLoginV2.ts#L594)) do not create or propagate an ID to MSAL requests or Graph calls.
2. **Named export**: [AzureLoginV2.tsx:54](./AzureLoginV2.tsx#L54) exports `CardContentMain`; the implementation module should expose only the default export.
3. **Hook contract**: `UseAzureLoginV2` is defined in [useAzureLoginV2.ts:95](./useAzureLoginV2.ts#L95), not `types.ts`, without per-property JSDoc.
4. **Tests**
   - [test/azureLoginV2StateMachine.test.ts:79](./test/azureLoginV2StateMachine.test.ts#L79) and "does not grant consent when the Azure client ID is missing" ([test/useAzureLoginV2.test.tsx:135](./test/useAzureLoginV2.test.tsx#L135)) expect an `unconfigured` workflow state that [stateMachine.ts](./stateMachine.ts) does not have (the card reports `error`).
   - "reports an unavailable authentication client" ([test/useAzureLoginV2.test.tsx:145](./test/useAzureLoginV2.test.tsx#L145)) expects "Couldn't restore" text, and "isolates a section render failure" ([test/useAzureLoginV2.test.tsx:165](./test/useAzureLoginV2.test.tsx#L165)) expects the "Couldn't display sign-in and consent" fallback.
   - All four fail. Align the state graph and copy with the tests, or update the tests if the design changed. Then add tests for each user action's correlation ID in its logs and MSAL requests.

## Verification and roadmap

- [consent.ts:18](./consent.ts#L18) collects every card's published read and write scopes into one consent request, under the card's documented consent request standard ([README.md:7](./README.md#L7)). Decide how read-only verification by other cards fits this combined initial-consent design.

## Confirmed alignment

- `CardBoundary` ([AzureLoginV2.tsx:25](./AzureLoginV2.tsx#L25)) wraps the intro ([AzureLoginV2.tsx:89](./AzureLoginV2.tsx#L89)), `blockedIntro` ([AzureLoginV2.tsx:299](./AzureLoginV2.tsx#L299)), the sign-in and consent section ([AzureLoginV2.tsx:91-282](./AzureLoginV2.tsx#L91-L282)) and, through the default export, the whole entrypoint ([AzureLoginV2.tsx:307-308](./AzureLoginV2.tsx#L307-L308)). Its fallback is user-friendly and logs the section without the raw error. The default-export wrapper is the required card-level boundary, not a second entrypoint.
- Errors shown to the user are written by the card ("Couldn't start Azure sign-in. Try again.", [useAzureLoginV2.ts:301](./useAzureLoginV2.ts#L301)); `friendlyTenantError` ([useAzureLoginV2.ts:134](./useAzureLoginV2.ts#L134)) maps AADSTS failures, and console logs omit raw error objects.
- The consent request rechecks identity, tenant and scopes before redirecting ([useAzureLoginV2.ts:507-512](./useAzureLoginV2.ts#L507-L512)), and documents the authority-precheck exception in code ([useAzureLoginV2.ts:386](./useAzureLoginV2.ts#L386)).
- `cardId` and `cardTitle` in [stateMachine.ts:21-22](./stateMachine.ts#L21-L22).
