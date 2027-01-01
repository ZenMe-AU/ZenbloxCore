# StepRow Quality Review

## 2026-12-18 boundary review

- **Not implemented — UI location:** This shared UI component is under `cards/StepRow`, not `components/StepRow`; its implementation and test are otherwise colocated.
- **Implementation unverified — shared design and tests:** Establish explicit approval, a local design document and clearly defined unit, integration and UI cases before moving or extending the shared component.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

`StepRow` is not a card; it is a shared presentation component stored in the cards folder. Reviewed against [card_design_rules.md](../card_design_rules.md). Static review only; lint/tests not run.

The card-chaining lifecycle rule does not apply to `StepRow`: it has no standalone BaseCard lifecycle, AppContext registration or card prerequisites. No lifecycle, pending-prerequisite or force-unlock work belongs in this folder.

## Alignment

- Uses theme palette/typography tokens (`theme.vars.palette.card.icon.*`, `typography: "body2"`).
- Has its own test (`test/StepRow.test.tsx`); no hex or `fontWeight` in `sx`.

## Gaps and required changes

1. **Shared code needs explicit approval.** Imported by AccessPassV2, AwsSsoV2, AzureAppRegistrationV2, CreateAdminUsersV2 and PrivateZeninstallerV2. Either record the approval (e.g. in this folder's README) or give each card its own step list.
2. **Location**: it sits in `cards/`, which is reserved for card folders; if approved, move to `components/`.
3. **PIM link** (`AZURE_PIM_ACTIVATION_URL`) is used for guidance, which matches the Entra/PIM decision; keep.
4. **Legacy type**: depends on the shared `SetupStep` type for the `AzureConfigHook` cards; retire with the legacy hook.
