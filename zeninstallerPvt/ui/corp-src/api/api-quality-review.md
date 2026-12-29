# api Quality Review

Static boundary review against [card design rules](../cards/card_design_rules.md); tests were not run.

- **Not implemented — component boundary:** The folder groups AWS, Azure, GitHub and backend APIs (`aws.ts`, `azureArm.ts`, `azureGraph.ts`, `github.ts`, `backend.ts`) by technical layer rather than one capability. `index.ts` re-exports multiple APIs; identify owners and approved contracts before moving code.
- **Implementation unverified — design and approval:** No component design document or approval record was identified in this folder.
- **Partially implemented — tests:** `test/` contains API tests, including `azureFetch.test.ts` and `entraActions.test.ts`; integration coverage and ownership of the different APIs need review.
