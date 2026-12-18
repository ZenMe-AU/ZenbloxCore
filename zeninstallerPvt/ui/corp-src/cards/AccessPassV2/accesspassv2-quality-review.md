# AccessPassV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** Local state, API, `ARCHITECTURE.md`, unit tests and `test/accessPassV2.browser.test.tsx` exist. Verify the complete unit, integration and UI test cases and ownership of shared dependencies.
- **Implementation unverified:** Verify read-only prerequisite access, failed-read completion and separate pass-creation access end to end; retain the independently documented per-user workflow.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- Component order `Intro`, `PrerequisitesPanel`, `ResultsPanel`, `CardContentMain`, `CardEntrypoint`; default export only.
- Hook return type `UseAccessPassV2` defined in `types.ts`; exact `["baseCardContext", "privateContext"]` shape asserted (`test/useAccessPassV2.test.tsx:105`).
- Calls shared `checkPrerequisites` directly; per-user `SetAccessPass` machines are separate from the card lifecycle.
- Partial correlation ID support: `refresh(correlationId)` is created by the Refresh click (`AccessPassV2.tsx:143`) and logged (`useAccessPassV2.ts:47`).
- Theme-only styling (no `fontWeight`/hex in `sx`); telemetry logged only on the explicit Create Access Pass click.
- `consoleUrls.ts` kept local to the card.

## Gaps and required changes

1. **Correlation ID not end to end** (`useAccessPassV2.ts:62`, `useSetAccessPass.ts`, `api.ts`). A ref stores one ID that is replaced on refresh; per-user workflow logs and Graph calls do not receive the ID (also listed under Existing Gaps in `Documentation/Decisions/correlation-id.md`). Pass `correlationId` explicitly through `SetAccessPass` events, `api.ts` helpers, MSAL requests and `traceparent`/`client-request-id` headers; create a new ID in each Create/Delete click handler; use `parentId` on retries.
2. **Raw exception text in UI state** (`useAccessPassV2.ts:161`, `useSetAccessPass.ts:93`). `reportUiError` dispatches `error.message` as `ui-error`. Dispatch a formatted message and keep the technical message in the console only.
3. **Cross-card import** (`useAccessPassV2.ts:16`): `PRIVILEGED_GROUP` from `../CreateAdminUsersV2/config`. AppContext is the only cross-card contract; own the constant locally or publish it through AppContext.
4. **Shared `StepRow`** (`../StepRow/StepRow`) is shared code; needs explicit approval or a local copy.
5. **Permission guidance** (`logic.ts:45-72`): wording such as "Ensure your account has Authentication Administrator…" does not mention activating the role through Entra or PIM. Add that guidance without implying eligibility.
6. **Partial JSDoc**: `types.ts` documents the main properties; confirm every property has what/where-set/where-implemented plus `@see` on callbacks.
7. **Permissions** are published as `partial`; audit and move to complete when listing is verified.
