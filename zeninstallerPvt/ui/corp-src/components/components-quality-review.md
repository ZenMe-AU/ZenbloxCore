# Components Folder Quality Review

Static inventory against [card design rules](../cards/card_design_rules.md); tests were not run.

- **Not implemented — component folders:** `AzureAccessCheck.tsx`, `Caption.tsx`, `CardIntro.tsx`, `ConfigErrorNotice.tsx`, `CopyRow.tsx`, `ErrorText.tsx`, `ExternalLink.tsx`, `FieldLabel.tsx`, `Footer.tsx`, `Header.tsx`, `InfoTip.tsx`, `PrivAvdDeployCard.tsx`, `RefreshButton.tsx`, `ResourceProvisioning.tsx`, `ResourceRows.tsx`, `RestoreToast.tsx`, `SaveButton.tsx`, `SecretsCard.tsx`, `StatusText.tsx`, `VariablesCard.tsx`, `ViewLink.tsx` and `WarningNotice.tsx` are loose files rather than self-contained component folders. Determine each owner and approved shared contract before restructuring.
- **Not implemented — non-UI ownership:** `basecardlifecycle.ts` and `useBaseCard.ts` are loose shared implementation files; establish their component or application owner.
- **Implementation unverified — shared design and tests:** Review explicit approval, local design documents and unit, integration and UI cases as each loose component gains an owner. `RefreshButton` already has a separate [quality record](./RefreshButton/refreshbutton-quality-review.md).
