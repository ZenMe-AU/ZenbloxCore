# AzureAppRegistrationV2 Quality Review

## 2026-12-18 boundary and access review

- **Not implemented — read/change separation:** `useAzureAppRegistrationCardV2.ts` requires `managementAccess.status === "ready"` for `verified`, even when the saved client IDs and Reader role match. Graph discovery also uses `APP_SCOPES` containing write permissions (`../../api/azureGraph.ts` and `../../config/azureConfig.ts`).
- **Roadmap:** Separate read scopes and verification from create/role-assignment authority; test verified read-only completion, incomplete state with write denied and essential-read failure.
- **Partially implemented:** Local card, state-machine and hook tests exist; verify unit, integration and UI coverage. Earlier findings below were not revalidated; tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- Full component set: `Intro`, `PrerequisitesPanel`, `ResultsPanel`, `CardContentMain`, `CardEntrypoint`; default export only.
- Exact hook shape test (`test/useAzureAppRegistrationV2.test.tsx:280`); `CollapsiblePanel` used; theme-only styling.
- Permission guidance (`AzureAppRegistrationCardV2.tsx:194`) names the needed roles and states that Global Administrator does not grant subscription access.
- Local `consoleUrls.ts` and `useRbacCheck.ts`.

## Gaps and required changes

1. **Naming**: folder is `AzureAppRegistrationV2` but component/hook are `AzureAppRegistrationCardV2.tsx` / `useAzureAppRegistrationCardV2.ts`. Use one canonical name for folder, component, hook and hook type.
2. **Consent without authority check** (`useAzureAppRegistrationCardV2.ts:115-151, 226`): redirects for incremental `Application/AppRoleAssignment.ReadWrite.All` consent without confirming the user can grant it. Add the check and keep rechecks silent.
3. **Raw exception text** (`:219`, `:376`, `useRbacCheck.ts:49`): `err.message` and `query.error.message` surface as card errors. Map through a formatter.
4. **No correlation ID**. Create in the run click; pass through steps, Graph/GitHub helpers and MSAL requests.
5. **Permission guidance**: add Entra/PIM activation guidance to the roles named in the warning at `:194`; do not imply eligibility.
6. **Hook return type** defined in `useAzureAppRegistrationCardV2.ts`; move to `types.ts` and complete JSDoc (2 blocks today).
7. **Shared code**: `StepRow`, `AzureAccessCheck`, `useGithubVariablesV2`.
