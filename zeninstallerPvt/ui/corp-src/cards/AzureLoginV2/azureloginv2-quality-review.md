# AzureLoginV2 Quality Review

Static review against the root UI decisions in [UI_UX.md](../../../UI_UX.md), the [card design rules](../card_design_rules.md), the [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md), and the card's own [README](./README.md) and [TECHNICAL_DESIGN.md](./TECHNICAL_DESIGN.md).

## Confirmed gaps

1. **MSA-without-organization-tenant state**
   - A personal Microsoft account is not evidence that an Azure organization tenant exists.
   - [msal.ts](../../auth/msal.ts) defines the MSA consumer tenant ID and blocks ARM acquisition when no tenant override exists.
   - [useAzureLoginV2.ts](./useAzureLoginV2.ts) derives a cached organization tenant from `tenantProfiles` and can prefill it, but it has no dedicated no-organization-tenant fact or lifecycle/issue state.
   - With no organization tenant, the card can still offer manual tenant entry and proceed to a tenant-authority redirect. That can produce `AADSTS50020` because the account is not a member of the selected tenant.
   - Add a current fact derived from `account.tenantId === MSA_TENANT` and non-MSA `tenantProfiles`. When no organization tenant exists, show an actionable warning to create or join an organization tenant, publish no account/tenant identity, and prevent tenant confirmation and consent redirects.
   - The create-tenant action must link to https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account?icid=portal. Use concise guidance that the account can create an Azure organization tenant or join one through invitation and tenant access.

2. **Tenant and authentication failure mapping**
   - `friendlyTenantError` maps `AADSTS90072` but not `AADSTS50020`.
   - Add distinct user guidance:
     - `AADSTS50020`: this account is not in the selected tenant; use a member account or invite this account and grant it tenant/subscription access.
     - `AADSTS700171`: consent or authorization was declined; do not treat this as a missing tenant.
     - `AADSTS90072`: the account or current session cannot access the selected tenant.
     - Unknown failures: keep a generic retry message and log only sanitized diagnostic fields.
   - Do not infer tenant absence from `AADSTS50020`; that code proves the account is not a member of the selected tenant, not that the account has no organization tenant elsewhere.

3. **No-account versus authentication-failure distinction**
   - An MSA-only login can complete successfully while Azure CLI or MSAL returns no accessible account, subscription or tenant.
   - A declined device authorization is a terminal authentication failure (`AADSTS700171`) rather than a no-tenant result.
   - The card must preserve this distinction: empty organization-tenant data is a configuration warning, while redirect errors and session failures remain authentication or consent errors.

4. **Correlation ID**
   - Only the tenant-listing query creates one ([useAzureLoginV2.ts:167-171](./useAzureLoginV2.ts#L167-L171)), and the section boundary creates a fresh ID per render failure ([AzureLoginV2.tsx:31-32](./AzureLoginV2.tsx#L31-L32)).
   - Sign-in, tenant confirmation ([useAzureLoginV2.ts:305](./useAzureLoginV2.ts#L305)), consent request ([useAzureLoginV2.ts:507](./useAzureLoginV2.ts#L507)), consent skip, sign-out ([useAzureLoginV2.ts:422](./useAzureLoginV2.ts#L422)) and sign-in again ([useAzureLoginV2.ts:594](./useAzureLoginV2.ts#L594)) do not create or propagate an ID to MSAL requests or Graph calls.
5. **Named export**: [AzureLoginV2.tsx:54](./AzureLoginV2.tsx#L54) exports `CardContentMain`; the implementation module should expose only the default export.
6. **Unused entrypoint parameter**: [AzureLoginV2.tsx:287](./AzureLoginV2.tsx#L287) defines `AzureLoginActionButton` with `baseCardContext`, but does not use it. Remove the parameter or use it as intended.
7. **Hook contract**: `UseAzureLoginV2` is defined in [useAzureLoginV2.ts:95](./useAzureLoginV2.ts#L95), not `types.ts`, without per-property JSDoc.
8. **State graph/test mismatch**:
   - [test/azureLoginV2StateMachine.test.ts:62](./test/azureLoginV2StateMachine.test.ts#L62) expects an `unconfigured` workflow state that [stateMachine.ts](./stateMachine.ts) does not implement; the card reports `error`.
   - "does not grant consent when the Azure client ID is missing" in [test/useAzureLoginV2.test.tsx:135](./test/useAzureLoginV2.test.tsx#L135) also expects `unconfigured`.
   - "reports an unavailable authentication client" expects "Couldn't restore" copy, and "isolates a section render failure" expects the "Couldn't display sign-in and consent" fallback.
   - Align stale tests with the current design or restore the documented behavior consistently. At minimum, keep tests and state graph synchronized.
9. **Test coverage gaps**
   - No test covers an MSA account with only the consumer tenant and no organization tenant.
   - No test covers `AADSTS50020` or `AADSTS700171`.
   - No test covers successful authentication with an empty accessible tenant/subscription account list.
   - Existing personal-account coverage only verifies prefill of a cached organization tenant; it does not prevent redirect from an account that has no organization tenant.
   - Add correlation-ID assertions for sign-in, tenant confirmation, consent request, refresh, logout and sign-in-again actions.

## Verification and roadmap

- The Azure Login state-machine test has 7 passing tests and 1 stale mismatch: it still expects `unconfigured`, which is absent from `stateGraph`.
- ESLint currently reports 1 error and 42 warnings for the implementation: the unused `baseCardContext` entrypoint parameter and React Hook/dependency/spelling findings.
- The current implementation's live verification is limited to mocked authentication; it does not prove membership or subscription access.
- [consent.ts:18](./consent.ts#L18) collects every card's published read and write scopes into one consent request, under the card's documented consent request standard ([README.md:7](./README.md#L7)). Decide how read-only verification by other cards fits this combined initial-consent design.
- Live Azure CLI testing distinguished:
  - successful MSA-only sign-in with no accessible subscription/account,
  - `AADSTS700171` for explicit consent rejection,
  - and no accessible tenant/account when no active Azure CLI account remains.

## Confirmed alignment

- `CardBoundary` ([AzureLoginV2.tsx:25](./AzureLoginV2.tsx#L25)) wraps the intro ([AzureLoginV2.tsx:89](./AzureLoginV2.tsx#L89)), `blockedIntro` ([AzureLoginV2.tsx:299](./AzureLoginV2.tsx#L299)), the sign-in and consent section ([AzureLoginV2.tsx:91-282](./AzureLoginV2.tsx#L91-L282)) and, through the default export, the whole entrypoint ([AzureLoginV2.tsx:307-308](./AzureLoginV2.tsx#L307-L308)). Its fallback is user-friendly and logs the section without the raw error. The default-export wrapper is the required card-level boundary, not a second entrypoint.
- Errors shown to the user are written by the card ("Couldn't start Azure sign-in. Try again.", [useAzureLoginV2.ts:301](./useAzureLoginV2.ts#L301)); `friendlyTenantError` ([useAzureLoginV2.ts:134](./useAzureLoginV2.ts#L134)) maps AADSTS failures, and console logs omit raw error objects.
- The consent request rechecks identity, tenant and scopes before redirecting ([useAzureLoginV2.ts:507-512](./useAzureLoginV2.ts#L507-L512)), and documents the authority-precheck exception in code ([useAzureLoginV2.ts:386](./useAzureLoginV2.ts#L386)).
- `cardId` and `cardTitle` in [stateMachine.ts:21-22](./stateMachine.ts#L21-L22).
