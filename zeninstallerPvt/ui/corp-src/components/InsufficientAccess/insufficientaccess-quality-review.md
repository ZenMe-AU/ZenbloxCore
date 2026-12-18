# InsufficientAccess Quality Review

Static review against [card design rules](../../cards/card_design_rules.md); tests were not run.

- **Partially implemented — boundary:** The implementation and local test exist, but the component imports Entra URLs from `../../logic/consoleUrls` and shared UI files; document their approved contracts.
- **Implementation unverified — design and approval:** No local design document or explicit sharing approval was identified.
- **Partially implemented — tests:** The local test renders access details and consent controls. Verify unit, integration and UI cases, including that callers confirm consent authority before prompting.
