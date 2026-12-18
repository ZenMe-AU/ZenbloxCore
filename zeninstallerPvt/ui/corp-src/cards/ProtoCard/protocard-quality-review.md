# ProtoCard Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** State, hook, UI, local design notes and tests, including `test/protoCardResults.browser.test.tsx`, are in the card folder. Verify the template illustrates the current component boundaries and complete unit, integration and UI cases.
- **Implementation unverified:** Verify the template demonstrates read verification independently of update access and makes essential-read failures visible without completing.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- Template for the component order (`Intro`, `PrerequisitesPanel`, `ResultsPanel`, `CardContentMain`, `CardEntrypoint`), `blockedIntro`, `CollapsiblePanel`, `RefreshButton`, theme-only styling and default export only.
- Exact hook shape test (`test/appContext.test.tsx:116`); local Vitest config; four test files.
- `cardId` registered through `SharedCardDataById`.

## Gaps and required changes

1. **Correlation ID**: the rules say it must be introduced in every refactor, and ProtoCard is the template new cards copy. Add a working example (ID created in a click handler, passed through hook action and logged).
2. **Error handling example**: add a formatter example and contextual `console.error` (today none), so new cards copy the right pattern.
3. **Permissions**: no `permissions` declaration; add an example to the template (`partial` / `not-declared`).
4. **Consent authority**: add a commented example showing the authority check before prompting.
5. **Hook return type** `UseProtoCard`: confirm it is in `types.ts` as the rules require (currently defined in the hook file).
