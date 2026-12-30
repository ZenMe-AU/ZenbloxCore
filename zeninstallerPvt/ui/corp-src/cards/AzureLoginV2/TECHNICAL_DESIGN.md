# Azure Login V2 technical design

**Status: Partial refactor.** The flows below describe the current implementation. The remaining standards gaps are listed separately. See the [card decisions](./README.md), [business context](./business-context.md), [card standards](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md).

## Purpose and ownership

The card signs in an account, selects and verifies a tenant, requests and checks the delegated scopes declared by installer cards, and publishes a minimal identity and lifecycle through AppContext. The card does not grant an Entra role, establish access to other cards' operations or share tokens through AppContext.

The hook returns `baseCardContext` and `privateContext`. Its reducer owns sign-in, tenant selection, confirmation and continuation history; TanStack Query owns tenant and silent-consent results. Consent scopes are collected from current card declarations, deduplicated and grouped by resource. Pipeline application permissions are not included.

## Publication

The card publishes `azureAccount` and `azureTenantId` together when the projected lifecycle is complete: either current scopes are available silently or the user chose to continue after a consent failure. Both fields are `null` otherwise; the account projection also contains a tenant ID. The tenant ID is the user's selection and carries no cross-card guarantee of verification or access.

The card withdraws the projection during a new tenant confirmation and sign-out. Without explicit continuation, an unverified scope change, consent recheck or expired session also suspends completion. Explicit continuation keeps the selected tenant available, including when a later sign-in is required.

## Consent and recovery

The user sees notice before tenant selection that selection or confirmation requests consent and that Microsoft may ask for approval. Selecting or confirming first requests ARM and every declared scope silently from cached and refresh tokens. If all succeed, the tenant is confirmed without a Microsoft prompt. Otherwise the card requests combined tenant-and-consent approval without a permission or consent-authority precheck. Tenant IDs from a URL, a pinned configuration or session restoration do not themselves initiate an interactive request.

### Pop-up and redirect

Sign-in, tenant consent and **Request consent** use a Microsoft pop-up so the page stays loaded. The pop-up returns to the [redirect bridge](../../../redirect.html), so `<installer URL>redirect.html` (for example `http://localhost:5174/core/redirect.html`) must be a single-page application redirect URI on the Entra app. Core Infra adds it to private installer apps when that step runs; other registrations need it added manually.

A blocked pop-up falls back to the full-page redirect immediately. A pop-up that closes or times out without an answer, including when the redirect URI is not registered, shows an error, and the next attempt redirects. Renewing an expired session and other cards' consent requests still redirect.

Silent token requests pass the same bridge page as their redirect URI, so MSAL's hidden-iframe fallback can return through it. Entra also checks that URI on refresh-token requests, so `acquireSilent` retries without it when the app has not registered it (`AADSTS50011`). Iframe renewal does not work without the registered URI, or in browsers that block third-party cookies.

Redirect context in session storage identifies the selected account, tenant and scope set without storing tokens. A failed redirect does not establish that the account is valid in that tenant. The card verifies the tenant silently using an ARM token; if verification fails, the selected tenant remains unverified. Restoration and rechecks do not automatically open an interactive prompt.

Consent redirect failure is associated with the selected account, tenant and scope set. After a failure, the user can request consent again or continue with the selected tenant even if tenant verification fails. Failure guidance links to PIM and does not claim that a role is eligible or activation guaranteed. Continuing does not grant permissions.

The `consent-skipped` state records the explicit choice. Session storage retains it for the same account and tenant across reloads; tenant changes and sign-out clear it. A later successful silent consent check takes precedence.

## State and errors

The state machine represents configuration, restoration, sign-in, tenant selection and verification, consent granted, consent skipped and errors. A pure resolver selects the first matching lifecycle and issue independently. Lifecycle priority is configuration, restoration, error, signing in, signed out, confirming tenant, selecting tenant, consent granted, consent skipped, then tenant confirmed. Issue priority is configuration, session, tenant, consent check, consent request, then continuation. A successful grant takes precedence over explicit continuation; otherwise a selected tenant stays incomplete until the user continues. Consent checks use current account, tenant and scope-keyed query results, and a new tenant confirmation starts a fresh check. Selection versions reject late confirmation work from an older selection.

Consent-listing and consent-check failures take precedence over a recorded redirect failure in the displayed consent message. Tenant-listing failures are reported separately and the UI offers cached tenant IDs or manual entry. User-facing sign-in, tenant, consent and renewal errors do not display raw exception messages. Card operation failures are logged to the browser console without raw exception objects.

Local render boundaries isolate the card entrypoint, introduction, configuration and sign-in/consent content. BaseCard isolates its shared card-info section. Their fallbacks allow a render retry without starting an operation and log a sanitised system-initiated diagnostic.

Each tenant-list query creates a correlation ID and passes it through the tenant API helper to the ARM HTTP request. The request includes W3C `traceparent` and a matching GUID-form `client-request-id`; a failed tenant list logs the same ID. The preceding token request does not yet receive that ID.

## Verification

The focused state-machine, hook and consent tests cover scope collection, tenant confirmation, publication gating, silent rechecks, redirect failure, explicit continuation, tenant changes, sign-out, strict-mode restoration and card-local render boundaries. BaseCard and API tests cover card-info isolation and tenant-request correlation headers. The tests use mocked authentication and do not establish live tenant permissions.

## Remaining standards gaps

- Action and system correlation IDs are not propagated through all reducer events, queries, token requests and outbound HTTP calls; most console diagnostics do not yet include correlation IDs or structured error categories.
- Full correlation propagation requires changes to shared authentication as well as the remaining card workflows and API calls. Token requests do not yet receive the tenant-list correlation ID.
- The shared [Azure access hook](../../hooks/util/useAzureCardAccessV2.ts) and [AWS SSO card](../AwsSsoV2/useAwsSsoV2.ts) can initiate consent through `ensureScopeConsent` without confirming consent authority. [Azure App Registration](../AzureAppRegistrationV2/useAzureAppRegistrationCardV2.ts) also starts an interactive request from its error path. Those existing downstream flows do not yet meet the general consent-authority standard.
- The complete UI build and the broader card integration suite are not verified by the focused card tests.
