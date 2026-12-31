# Application Quality Review

Focused static review of application startup against the [application ownership boundary](./cards/card_design_rules.md#application-ownership-boundary). Tests were not run.

## Confirmed gap: monitoring startup gate

The application does not implement the required startup checks. [Monitoring initialisation](./monitor/applicationInsights.ts) validates configuration and starts the SDK but does not verify telemetry connectivity. When monitoring is unavailable, [App](./App.tsx) shows a warning and still renders the dashboard and cards; [BaseCard](./components/baseCard/BaseCard.tsx) locks cards individually and offers force-unlock.

- Before mounting the dashboard or cards, initialise monitoring and verify telemetry connectivity with an acknowledged startup test. Permit additional startup checks.
- On failure or timeout, show an application-unavailable error, log sanitised technical details to the console and offer no bypass. Do not expose configuration secrets.
- After the application gate is in place, remove monitoring-specific card locks and bypasses, including [RepoV2's local check](./cards/RepoV2/RepoV2.tsx), and update affected tests. Preserve force-unlock for settled unmet card prerequisites.
- Replace the existing [application test](./test/App.browser.test.tsx) that expects locked, force-unlockable cards. Test successful startup and missing, invalid, failed or timed-out checks; verify the dashboard and cards do not mount on failure, diagnostic output is sanitised, and startup proceeds only after telemetry acceptance is confirmed.
