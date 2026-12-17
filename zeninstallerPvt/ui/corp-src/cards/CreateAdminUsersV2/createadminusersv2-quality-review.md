# CreateAdminUsersV2 Quality Review

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- Branded `RowId` (`rowId.ts`) with factory; typed config; row UI split into small local components.
- `CollapsiblePanel`; default export only; exact hook shape test (`test/useCreateAdminUsersV2.test.tsx:130`).
- Domain code (`steps.ts`, `logic.ts`, `useUserSearch.ts`) local to the card.

## Gaps and required changes

1. **Styling**: `fontWeight` in `sx` at `AdminUserRow.tsx:122`, `CreateAdminUsersV2.tsx:171`, `SecurityGroupRow.tsx:41`, `LicenceOption.tsx:31`, `ExistingAdminRow.tsx:17` and `styles.ts:10`. Replace with theme variants; `styles.ts` should drop typography.
2. **Permission guidance** (`CreateAdminUsersV2.tsx:35, 187`): "Needs Global Administrator in Entra, and Owner or User Access Administrator…" with no Entra/PIM activation guidance. Rewrite.
3. **No correlation ID**: create in create/save/refresh clicks; pass through `steps.ts`, Graph/ARM helpers and logs.
4. **Hook return type** in `useCreateAdminUsersV2.ts`; move to `types.ts` and complete JSDoc (2 blocks today).
5. **`RowParts.tsx` / `ManagerPicker.tsx`**: confirm these are not general-purpose shared widgets in disguise.
6. **Row-map typing**: use branded `RowId` keys rather than `Record<string, T>` where applicable (per project convention).
7. **Shared code**: `StepRow`, `AzureAccessCheck`, `InfoTip`, `useGithubVariablesV2`.
8. **Visualisation**: confirm one visualisation per page; rows plus group panels should remain tables/forms.
