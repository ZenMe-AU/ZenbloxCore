# StepRow Quality Review

`StepRow` is not a card; it is a shared presentation component stored in the cards folder. Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- Uses theme palette/typography tokens (`theme.vars.palette.card.icon.*`, `typography: "body2"`).
- Has its own test (`test/StepRow.test.tsx`); no hex or `fontWeight` in `sx`.

## Gaps and required changes

1. **Shared code needs explicit approval.** Imported by AccessPassV2, AwsSsoV2, AzureAppRegistrationV2, CreateAdminUsersV2 and PrivateZeninstallerV2. Either record the approval (e.g. in this folder's README) or give each card its own step list.
2. **Location**: it sits in `cards/`, which is reserved for card folders; if approved, move to `components/`.
3. **PIM link** (`AZURE_PIM_ACTIVATION_URL`) is used for guidance, which matches the Entra/PIM decision; keep.
4. **Legacy type**: depends on the shared `SetupStep` type for the `AzureConfigHook` cards; retire with the legacy hook.
