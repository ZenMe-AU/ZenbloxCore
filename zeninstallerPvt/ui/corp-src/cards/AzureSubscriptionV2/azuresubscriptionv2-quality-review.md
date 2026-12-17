# AzureSubscriptionV2 Quality Review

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
