# ConditionalAccessV2 Quality Review

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `PrerequisitesPanel`, `CardContentMain`, `CardEntrypoint`; `CollapsiblePanel`; default export only.
- Exact hook shape test (`test/useConditionalAccessV2.test.tsx:156`).
- Permission guidance (`logic.ts:189`): "Activate or request it, then try again" matches the Entra/PIM design decision.
- Pure `logic.ts`/`steps.ts` keep domain code local.

## Gaps and required changes

1. **Styling**: `fontWeight: 700` in `sx` at `ConditionalAccessV2.tsx:65, 87, 161`. Add or reuse a theme typography variant (e.g. `fieldLabel`) instead.
2. **No correlation ID**: create in the apply/refresh handlers; pass through `steps.ts`, `api/azureFetch` and logs.
3. **Hook return type** in `useConditionalAccessV2.ts`; move to `types.ts` with JSDoc (none today).
4. **Results panel**: no `ResultsPanel`; check whether applied policies are persisted results that need the completion/error rules.
5. **Consent**: `isConsentError` is used (verify) without an authority check before any prompt.
6. **Warning copy** at `ConditionalAccessV2.tsx:30` ("Needs a role that can manage…") should also say how to activate it.
7. **Shared code**: `ResourceProvisioning`, `AzureAccessCheck`, `useGithubVariablesV2`.
