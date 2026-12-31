# Application Quality Review

Focused review of application startup against the [application ownership boundary](./cards/card_design_rules.md#application-ownership-boundary).

## Monitoring startup gate

Implemented: [App](./App.tsx) waits for [monitoring initialisation and an acknowledged ingestion test](./monitor/applicationInsights.ts) before mounting the dashboard. A failure or timeout shows an application-unavailable error without a bypass and logs the caught exception to the console. [BaseCard](./components/baseCard/BaseCard.tsx) no longer locks cards based on monitoring status.

Remaining card-local follow-up: remove [RepoV2's monitoring check](./cards/RepoV2/RepoV2.tsx) and the compatibility field in AppContext when the card is refactored. Preserve force-unlock for settled unmet card prerequisites.

The [application test](./test/App.browser.test.tsx) covers the dashboard gate, and the [monitor tests](./monitor/test/applicationInsights.test.ts) cover acceptance, rejection and timeout using mocked ingestion responses. A live Application Insights endpoint has not been verified.
