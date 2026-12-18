# AzureSubscriptionV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** API, state-machine, hook and component tests are local; verify unit, integration and UI cases and approved ownership of shared Azure/GitHub dependencies.
- **Implementation unverified:** Verify subscription listing/selection can be read without unrelated write access, and a denied subscription read cannot confirm completion.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- Full panel order (`PrerequisitesPanel`, `ResultsPanel`, `CardContentMain`, `CardEntrypoint`); `CollapsiblePanel` used; default export only.
- Exact hook shape test (`test/useAzureSubscriptionV2.test.tsx:91`).
- Friendly error mapping (`friendlySubsError`, `useAzureSubscriptionV2.ts:58`) logs the technical message with the card ID and does not show it.
- Theme-only styling; no admin-escalation wording.

## Gaps and required changes

1. **No correlation ID**: pass one from the subscription/tenant selection and refresh handlers through ARM calls and logs.
2. **Hook return type** in `useAzureSubscriptionV2.ts`; move to `types.ts` with JSDoc (none today).
3. **Console logging** is a single site; log other failures (tenant switch, variable save) with card/operation context.
4. **Shared code**: `useGithubVariablesV2`, `useAzureTokenV2`, `logic/search`.
5. **Consent**: no consent flow; nothing to do.
