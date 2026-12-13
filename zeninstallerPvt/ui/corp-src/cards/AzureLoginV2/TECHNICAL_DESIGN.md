# Azure Login V2 technical design

**Status: Refactor target.** This design includes the agreed publication gate, card-specific consent request standard and recovery options. It does not claim that the current card already implements the publication gate, advance notice, visible continue option, priority rules or all error handling below. See the [card design decisions](./README.md), [business context](./business-context.md), [card standards](../card_design_rules.md) and the [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md).

## Purpose and boundaries

The card signs in an account, selects and confirms a tenant, checks the delegated scopes published by installer cards and publishes a minimal identity and lifecycle through AppContext. It does not grant the signed-in user an Entra role, prove access to each card's operation, or share tokens through AppContext.

Preserve the current `{ baseCardContext, privateContext }` hook contract, the shape of the selected identity projection, supported account types, pinned-tenant and URL behaviour, and redirect handling. Change when the identity and tenant are published as described below. Keep decision logic and types card-local. Changes to shared BaseCard, authentication or API code require explicit approval; until then, shared-code-dependent parts are not complete.

### AppContext publication

Publish `azureTenantId` only when the selected account is verified in that tenant and either all currently published scopes are silently available or the user has explicitly chosen to continue after a failed consent attempt. Otherwise publish `null`. Publish `azureAccount` only under the same gate: its `tenantId` is also a tenant ID, and may refer to the account's home tenant rather than the selected tenant. Keep the account and confirmed tenant in card-private state for sign-in and consent checks.

Publish or clear the account, selected tenant and corresponding lifecycle together in the same AppContext update. Clear the projection on sign-out, account or tenant changes, loss of tenant verification, or loss of the applicable consent/continuation condition. A consent recheck or scope change must clear it while the grant is unverified unless the same identity and tenant have an active explicit continuation choice. Never republish a stale result from a previous identity, tenant or scope set.

Consent requests must use and revalidate the card's private selected identity and tenant, rather than requiring `azureTenantId` to have already been published. The initial combined tenant-and-consent request can start before tenant verification; that selection remains unverified until verification succeeds. The current request guard reads the published AppContext field; it must change with this gate to avoid making the first consent request impossible. Validate the latest identity, tenant and requested scopes at the action boundary and after asynchronous work, without treating private data as shared authorization.

## Card-specific consent request standard

Unlike other cards, Azure Login V2 does not perform an access, consent-authority or existing-permission preflight before requesting consent. Determining authority can itself require permissions that have not yet been granted; this card-specific approach reduces bootstrap friction. It does not assert authority or guarantee that Microsoft will accept the request. Collecting declared scopes is not a permission check.

Before the user selects or confirms a tenant, clearly explain that doing so initiates a consent request, that Microsoft may display a consent prompt, and that the account might need additional permissions to grant the request. A deliberate selection or confirmation starts the request without a separate preflight; Microsoft may not prompt if consent is already available. A pinned, URL-prefilled or restored tenant is not a user selection: require an explicit confirmation before an interactive request. Session restoration and silent rechecks must never initiate an interactive consent request. Do not claim a PIM role is eligible or activation guaranteed. Microsoft remains the authority for the actual consent decision. Other cards do not inherit this standard.

On failure, explain the relevant recovery path, including how to obtain or activate sufficient access in Entra or PIM where appropriate, and offer an explicit retry. Do not assume cancellation, session expiry, policy restrictions or service errors mean the account lacks authority. Before an interactive retry or another user-initiated consent request, make clear that consent will be requested. Keep comments at the code paths initiating potentially interactive consent and link them to this decision. Audit the current session restoration, tenant selection and confirmation, explicit request, sign-in and renewal paths; distinguish a sign-in prompt from one that could also request missing consent, and apply the advance notice to the latter.

## State and decisions

### Inputs

Derive card-local facts from configuration, the selected account and tenant, tenant verification, published scopes, silent consent checks, redirect outcomes, and the workflow state. Distinguish:

- no account, an expired session and an authentication failure;
- selected tenant versus verified account in that tenant;
- consent checking, all available, missing consent, interaction required and check failure;
- an actual failed or rejected consent attempt versus a failure to load configuration or start an unrelated operation;
- the user's explicit continuation choice for the current identity and tenant.

Query data remains in its owner; reducer state retains workflow history and the explicit choice. Identify identity and tenant on asynchronous work, and ignore or cancel results that no longer belong to the current selection. Changes to scope declarations start a fresh silent check; do not treat cached results for an older scope set as proof of consent for the new set.

### Lifecycle priority

The following is the target first-match order. The card's state graph and event guards must support the transitions it implies. A recorded failure remains an issue even if a later rule permits continuation.

| Priority | Condition | Card lifecycle |
| --- | --- | --- |
| 1 | Authentication configuration is unavailable | `unconfigured` / BaseCard `error` |
| 2 | Session restoration is running | `loading` |
| 3 | No signed-in account | `signed-out` / `ready`, or `signing-in` / `action` during sign-in |
| 4 | Tenant not verified, or verification in progress | `selecting-tenant` / `action`, or `confirming-tenant` / `commit` |
| 5 | All current scopes are available silently for the verified identity and tenant | `consent-granted` / `complete` |
| 6 | Consent failed and the user explicitly chose to continue for that identity and tenant | `consent-skipped` / `complete` with a persistent warning |
| 7 | Otherwise | `tenant-confirmed` / `action`, with the applicable issue or checking indication |

Login or tenant-confirmation failures use the card's `error` state where appropriate; they do not prove consent failed. Do not let stale results or a skipped choice for a previous identity or tenant satisfy completion. Continue is available only after a failed consent attempt and only with a verified account and tenant; it is not an automatic fallback for checking, an empty permission list, expired authentication, configuration failure or a generic network error.

`consent-skipped` means the user chose to proceed without a full consent grant. It must not be presented as `consent-granted`, cause a granted-consent link to appear, or say all permissions are available. It deliberately publishes BaseCard `complete` so existing card prerequisites can unblock. Because [checkPrerequisites](../../components/useBaseCard.ts) checks that status rather than actual permissions, this is a readiness override, not authorization: each downstream card must independently check and guard its own operations. Audit affected consumers during refactoring; do not make a destructive operation safe merely by hiding its button.

When scopes change, perform a silent recheck and retain the explicit continuation only for the same verified identity and tenant; keep the limited-capability warning visible. If all current scopes become available, transition to `consent-granted` and remove the warning. Sign-out, account change or tenant change clears the choice. A user can retry consent after choosing to continue; an unsuccessful retry must not silently erase the choice or fabricate a grant.

### Issue priority

Resolve issues independently of lifecycle. Within the card's sign-in and consent scope, show the first applicable issue in this order; preserve other facts so the next issue appears when the current one clears.

| Priority | Issue | Guidance |
| --- | --- | --- |
| 1 | Missing configuration or unrecoverable session failure | Explain that sign-in is unavailable and identify a safe next step. |
| 2 | Expired session or failed sign-in | Offer sign-in again; distinguish expiry from missing consent. |
| 3 | Tenant verification failed | Explain that the selected tenant could not be verified and allow selection or retry. |
| 4 | Permission listing or consent check failed | Explain the check could not complete and offer a silent recheck. |
| 5 | Consent request rejected or failed | Explain that consent was not granted; offer retry, PIM guidance and, when identity and tenant are verified, continue without consent. |
| 6 | Continuation selected while consent remains unavailable | Persistently explain that some operations may be unavailable; offer retry or silent recheck. |

When a subsequent silent check establishes that consent is required, offer an explicit consent action; it is not itself proof that an interactive request has already failed. Do not infer insufficient authority from every rejection: cancellation, session expiry, policy restrictions and service errors have different recovery paths. Use structured MSAL error codes where possible and a safe unknown-failure category otherwise.

## User and code flows

### Sign-in and selection

1. Initialise MSAL and process the redirect result once, or restore a cached session. Initial work is system-initiated. Report failures as failures, rather than silently presenting them as an empty session.
2. Load tenant choices. If listing fails, distinguish the failure from an empty list; allow a clearly labelled cached or manual fallback when safe, without claiming the list is complete.
3. Before tenant selection or confirmation, display the consent notice. The user's selection or confirmation initiates the combined tenant-and-consent request described below, without an authority or permission preflight. Prefilled, pinned and restored tenants require explicit confirmation before this request.
4. Verify the selected account in the tenant without treating the selected string or a failed consent redirect as proof. Separate identity confirmation from full delegated-scope consent. If tenant-specific authentication cannot be established because additional consent is needed, explain the limitation and let the user retry sign-in or consent. Do **not** publish a verified tenant or enable continuation using only an unverified tenant selection.

### Consent and recovery

1. On the user's tenant selection or confirmation, collect and deduplicate the current published delegated and `appConsent` scopes; do not include pipeline application permissions. Request consent for those scopes without first checking the user's permission, consent authority or existing grants. Capture the selected identity, tenant and scope set for the redirect, revalidate them before starting it, and reject stale outcomes after return.
2. Verify the account in the selected tenant and check the current scopes silently after the request. If all scopes are available, publish `consent-granted`. User-specific consent is sufficient; do not require organisation-wide consent. Later scope changes and rechecks are silent and never automatically prompt.
3. On rejection or failure, preserve enough non-secret redirect context to show the failure and recover the same selected tenant. Never automatically repeat a failed consent prompt. Explain likely remedies without asserting the cause: review access, activate an eligible role in PIM if available, then retry; link to PIM.
4. If the account and tenant are verified, offer **Continue without consent** only after that failed attempt. Explain that some cards or actions may not work. The user's explicit choice moves to `consent-skipped`; it does not request consent or grant permissions.
5. If the initial combined tenant-and-consent redirect fails before tenant verification, retain the tenant as a pending selection, not as verified. First re-establish identity in that tenant using a valid tenant-specific sign-in or silent token for already available scopes. If that cannot be done without another consent request, keep continuation unavailable and explain how to retry or choose another account or tenant.

The existing hidden `continueWithoutConsent` function and `consent-skipped` state provide a starting point, but currently have no production UI caller and do not enforce the failed-attempt condition. Do not expose them unchanged.

### Error isolation and diagnostics

- Classify and capture failures at the operation boundary; do not swallow tenant lookup, redirect, token or cache failures. Preserve expected cancellation and session-expiry distinctions.
- Render user-friendly messages, not raw exception strings. Log sanitised card, operation, category and correlation context without tokens, consent payloads or sensitive details. Do not log inside a render-time resolver.
- Put React error boundaries around the rendered intro and action sections, including blocked intro, and an outer boundary around the entrypoint/hook. BaseCard owns the card-info boundary; coordinate any shared-code changes separately. Boundaries do not replace handling rejected event or async operations.
- Generate a correlation ID per work-starting user action and one for system work; preserve the action ID across a redirect using non-secret scoped context, use a new ID with the prior ID as parent for a user retry, and propagate it through token/API calls as required by the [correlation decision](../../../../../Documentation/Decisions/correlation-id.md). Concurrent work must retain its own ID.

## Verification

Cover priority overlaps and every relevant state transition; missing, denied, cancelled and failed consent; PIM guidance and explicit retry; and silent rechecks. Verify that notice precedes tenant selection, that the user's selection or confirmation starts the request without a permission or authority preflight, and that restored, pinned and URL-prefilled tenants do not prompt without explicit confirmation. Test continuation only after failure and only for a verified identity and tenant; downstream readiness without implied permission; and a later successful consent check. Verify that neither `azureTenantId` nor the account projection containing a tenant ID is published before the gate, that consent can be requested before publication, that account, tenant and lifecycle are published and cleared together, and that stale results cannot republish them. Test scope, account and tenant changes, late redirect results, redirect failures before tenant confirmation, session expiry, and PIM retry.

Test sanitised logs, distinct action IDs, redirect recovery, render-boundary isolation and event/async error handling. Run the card's focused hook, consent, state-machine and UI tests, plus applicable type and lint checks. No tenant-specific live permission is assumed in automated tests.
