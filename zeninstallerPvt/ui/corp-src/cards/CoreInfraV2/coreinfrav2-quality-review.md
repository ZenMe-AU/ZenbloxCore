# CoreInfraV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented — read/change separation:** `stateMachine.ts` allows a verified `done` result before a creation-access warning, but a creation-access error takes precedence. `useCoreInfraV2.ts` separately checks roles granted to the deployed identities; those grants are verification evidence, not the current user's write authority.
- **Roadmap:** Separate failed creation checks from essential read failures and test read-only completion, denied reads and missing deployed-identity grants.
- **Partially implemented:** Local API, location and hook tests exist; verify unit, integration and UI cases. Earlier findings below were not revalidated; tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- Full component order including `PrerequisitesPanel` and `ResultsPanel`; `CollapsiblePanel` used; default export only.
- Exact hook shape test (`test/useCoreInfraV2.test.tsx:90`).
- Part hooks (`useDomainPart`, `useBackendPart`, `useFrontendPart`, `useTerraformStatePart`) stay local and are JSDoc-documented.
- Rich permission declaration (15 references); local `consoleUrls.ts`; console error logging.
- No styling violations found.

## Gaps and required changes

1. **Permission guidance** (`CoreInfraV2.tsx:123, 131`): "Ensure you have Owner or User Access Administrator…" and "You need Owner…" do not guide the user to activate through Entra or PIM. Rewrite without implying eligibility.
2. **No correlation ID**: create in the provision/re-run click; pass through the part hooks, `api/azureArm`, `api/azureGraph` and logs.
3. **Hook return type** `UseCoreInfraV2` is in `useCoreInfraV2.ts` (not `types.ts`); part hooks define their own types in the hook files too.
4. **Component local `WarningNotice`** (`CoreInfraV2.tsx`) shadows the shared `WarningNotice` name; rename or reuse the shared component.
5. **Lifecycle names** (`checking`, `configure`, `permissions`…) differ from the shared set; confirm each maps to a BaseCard lifecycle in `getBaseCardContext`.
6. **Consent**: `isConsentError` in the domain hook; confirm any consent prompt follows the authority-check rule.
7. **Shared code**: `AzureAccessCheck`, `ResourceProvisioning`, `ProcessRetryNotice`, `useGithubVariablesV2`.
