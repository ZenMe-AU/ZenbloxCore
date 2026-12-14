# Correlation ID per User Action

- Status: Accepted
- Date: 2026-12-12

## Context

Diagnosing a failure requires collecting every log, telemetry event, token request and API call caused by one user action, across UI, hooks, API helpers, Microsoft services and backend functions. Existing logs carry a session-wide trace ID, so effects of separate actions cannot be told apart.

## Decision

A correlation ID identifies one user-initiated action and everything it causes.

- **Created** once, in the UI event handler that starts work in response to a user action: a click, a submitting key press or a confirmation. Passive input, such as typing, hovering or focus changes, does not create one.
- **Format:** a random 128-bit value in W3C trace-context form (32 lowercase hex characters, matching the Application Insights `operation_Id`). It contains no user data.
- **Propagated** explicitly as a parameter through every layer the action reaches:
  - state machine events
  - hooks and queries
  - API helpers
  - MSAL token requests (`correlationId`)
  - outbound HTTP calls (`traceparent`, plus `client-request-id` for Microsoft Graph and Azure Resource Manager, which return it in errors and support cases)
  - backend functions
- **Recorded** in every log, telemetry event and error produced while handling the action, including asynchronous steps that complete later.
- **Work not started by a user** (initial loads, polling, redirect recovery) gets its own correlation ID and is marked system-initiated.
- **Retries** are new user actions, so they get a new ID. When the user starts a retry, the ID of the failed action is recorded as `parentId`.
- **Distinct from** `session_Id` (one browser session) and `user_Id` (one account). Use those to collect all activity of a user or session. Use the correlation ID to trace one action end to end.

## Adoption

Introduce correlation IDs as part of each refactor rather than as a separate retrofit. Actions exposed by hooks, for example `refresh()` or `createPass()`, accept a `correlationId` argument instead of creating one internally.

## Consequences

- One query on the correlation ID returns the complete trace of an action, including Microsoft service-side logs.
- Errors shown to users can include the correlation ID for support, while raw details stay in logs.
- Every layer's function signatures carry an extra parameter.

## Existing Gaps

- `zeninstallerPvt/ui/corp-src/monitor/telemetry.ts` sets `correlationId` to the session-wide trace ID.
- Access Pass logs prerequisite-check failures with the Refresh click's ID, but does not pass IDs to its per-user workflow logs or Graph calls.
