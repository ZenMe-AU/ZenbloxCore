# Components Folder Quality Review

Static inventory against [card design rules](../cards/card_design_rules.md); tests were not run.

- **Implemented — component ownership:** Shared components have purpose-named folders; page-only and single-owner components live with their owners. BaseCard owns its lifecycle, hook and state diagram.
- **Implementation unverified — shared design and tests:** Existing sharing still requires review of explicit approval, local design documents and unit, integration and UI cases. `RefreshButton` has a separate [quality record](./RefreshButton/refreshbutton-quality-review.md).
