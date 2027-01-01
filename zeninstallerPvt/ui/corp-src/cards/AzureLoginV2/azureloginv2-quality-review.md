# AzureLoginV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the root UI decisions in [UI_UX.md](../../../UI_UX.md), the [card design rules](../card_design_rules.md), the [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md), and the card's own [README](./README.md) and [TECHNICAL_DESIGN.md](./TECHNICAL_DESIGN.md).

## Confirmed gaps

1. **Card-chaining lifecycle**: Azure Login is a leaf and starts its state machine as `loading`, but its hook publication and tests must explicitly establish the shared first-registered lifecycle rule. There are no upstream card-level prerequisites to wait for.
   - Local task: preserve first AppContext publication as `loading`; ensure the hook resolves the existing state-machine lifecycle only after initialization/session restoration, and add loading/selected/confirming/consent transitions as needed rather than `blocked`.
   - Test: assert first registration is loading and that subsequent signed-out, tenant-selection, confirmation, consent and complete/error outcomes publish in dependency order.
2. **Scope-explicit identifiers**: Azure Login publishes `prerequisiteIds`, but its downstream contract must migrate to `cardPrereqIds`; it has no action-prerequisite field on BaseCard. The shared contract accepts both names until every card has moved.
3. **Correlation ID**
   - Only the tenant-listing query creates one ([useAzureLoginV2.ts:167-171](./useAzureLoginV2.ts#L167-L171)), and the section boundary creates a fresh ID per render failure ([AzureLoginV2.tsx:31-32](./AzureLoginV2.tsx#L31-L32)).
   - Sign-in, tenant confirmation ([useAzureLoginV2.ts:305](./useAzureLoginV2.ts#L305)), consent request ([useAzureLoginV2.ts:507](./useAzureLoginV2.ts#L507)), consent skip, sign-out ([useAzureLoginV2.ts:422](./useAzureLoginV2.ts#L422)) and sign-in again ([useAzureLoginV2.ts:594](./useAzureLoginV2.ts#L594)) do not create or propagate an ID to MSAL requests or Graph calls.
4. **Correlation propagation**
   - User sign-in now accepts a correlation ID and sanitised sign-in failures include it, but tenant confirmation, consent requests, refresh, logout and sign-in-again still do not create and propagate one consistently.
   - Propagate the same ID through MSAL, tenant APIs, Graph calls and every log/telemetry event for one action; retries need a new ID with the failed action as parent.

## Verification and roadmap

- The complete Azure Login test folder passes: 3 test files, 46 tests.
- The UI TypeScript build passes.
- Azure Login card lint has no errors; remaining output is warnings, mainly spelling and the existing refresh callback dependency finding.
- Live Azure CLI testing distinguished successful MSA-only sign-in with no accessible subscription/account from `AADSTS700171` explicit consent rejection.
- Live verification is limited to the tested account; it does not prove membership or subscription access for other tenants.

## Confirmed alignment

- The no-organization-tenant classification and warning have been removed. Tenant discovery and confirmation remain normal for every signed-in account.
- Live Azure CLI verification confirmed `jake.vosloo@outlook.com` has a real home organization tenant and additional tenant memberships, despite also using Microsoft account sign-in.
- Azure Login V2 no longer imports `AzureAccount` or `AzureTenant` from the deprecated central [types.ts](../../types.ts). Account types use MSAL `AccountInfo`; tenant types and the hook contract are card-local.
- Tenant instructions provide both the Entra Tenant ID lookup and the Azure organization-account creation link.
- The no-organization-tenant warning uses one composed message: the Azure account link is inline between the account warning and the join-existing-tenant guidance.
- Info notices use normal theme text; links retain their identifying link styling. The generic tenant-list failure is suppressed while the no-organization-tenant notice owns that fact.
- `friendlyTenantError` distinguishes `AADSTS50020`, `AADSTS700171`, and `AADSTS90072`.
- The stale `unconfigured` test expectations and implementation mismatch have been removed; state-machine tests pass.
- `UseAzureLoginV2` now has a card-local `types.ts` contract and the implementation module exposes only the default entrypoint.
- The unused `AzureLoginActionButton` base-card context parameter is removed.
- `CardBoundary` ([AzureLoginV2.tsx:25](./AzureLoginV2.tsx#L25)) wraps the intro ([AzureLoginV2.tsx:89](./AzureLoginV2.tsx#L89)), `blockedIntro` ([AzureLoginV2.tsx:299](./AzureLoginV2.tsx#L299)), the sign-in and consent section ([AzureLoginV2.tsx:91-282](./AzureLoginV2.tsx#L91-L282)) and, through the default export, the whole entrypoint ([AzureLoginV2.tsx:307-308](./AzureLoginV2.tsx#L307-L308)). Its fallback is user-friendly and logs the section without the raw error. The default-export wrapper is the required card-level boundary, not a second entrypoint.
- Errors shown to the user are written by the card ("Couldn't start Azure sign-in. Try again.", [useAzureLoginV2.ts:301](./useAzureLoginV2.ts#L301)); `friendlyTenantError` ([useAzureLoginV2.ts:134](./useAzureLoginV2.ts#L134)) maps AADSTS failures, and console logs omit raw error objects.
- The consent request rechecks identity, tenant and scopes before redirecting ([useAzureLoginV2.ts:507-512](./useAzureLoginV2.ts#L507-L512)), and documents the authority-precheck exception in code ([useAzureLoginV2.ts:386](./useAzureLoginV2.ts#L386)).
- `cardId` and `cardTitle` in [stateMachine.ts:21-22](./stateMachine.ts#L21-L22).

## Consent Scope Policy

- Each card owns and declares the read and write consent scopes required by its own operations, when it chooses to publish those requirements.
- Azure Login combines all card-published read scopes, all card-published write scopes, and existing consent requirements that have not been differentiated by read/write, removes duplicates, and requests the combined scope set once.
- [consent.ts:18](./consent.ts#L18) implements the combined consent collection under the card's documented consent request standard ([README.md:7](./README.md#L7)).

**Shared precondition:** Met. The card tasks above can proceed independently; the shared `COMPAT(prereq-names)` layer stays until every card has moved (see [CARD_CHAINING_PLAN.md](../CARD_CHAINING_PLAN.md)). Azure Login is a leaf and has no card-local force-unlock override; verify shared BaseCard clearing only where force-unlock is exercised on a downstream card.
