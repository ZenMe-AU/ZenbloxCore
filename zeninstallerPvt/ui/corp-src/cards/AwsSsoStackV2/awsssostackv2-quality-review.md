# AwsSsoStackV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** `pipeline.ts` and `samlStackTemplate.ts` are local; confirm approval and ownership of external Graph and GitHub dependencies.
- **Implementation unverified:** `stateMachine.ts` derives completion from `done` after errors; verify its evidence and read/change access separation, including denied reads.
- **Partially implemented:** Local card and template tests exist; verify required unit, integration and UI cases. Earlier findings below were not revalidated; tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` registered via `SharedCardDataById`; `BaseCard`, `blockedIntro={<Intro />}`, `CardEntrypointProps`; default export only.
- Exact hook shape test (`test/AwsSsoStackV2.test.tsx:104`).
- No hex or `fontWeight`/`fontFamily` in `sx` (only icon `fontSize` props, which are not `sx`).
- Local `pipeline.ts` and `samlStackTemplate.ts` keep domain code in the card.

## Gaps and required changes

1. **No correlation ID**. Create one in the Regenerate / Open CloudFormation handlers and pass it through API helpers (`api/azureGraph`, `api/github`) and logs.
2. **Raw exception text** (`useAwsSsoStackV2.ts:48`): `error instanceof Error ? error.message : String(error)` feeds state. Replace with a formatter returning contextual user text; log the technical message with card/operation context.
3. **No console error logging** found in the card (`consoleErr=0`). Add contextual `console.error` for failures.
4. **Hook return type** defined in `useAwsSsoStackV2.ts`, no JSDoc. Move to `types.ts` and document each property.
5. **Title constant** `AWS_SSO_STACK_V2_TITLE` is in `config.ts` rather than `cardTitle` in `stateMachine.ts`.
6. **Panels**: no `CollapsiblePanel`, `PrerequisitesPanel` or `ResultsPanel`; the card saves variables, so Results should follow the completion/error-opening rules.
7. **Permission guidance**: warning copy mentions administrator-level access (verify wording); use Entra/PIM guidance.
8. **Legacy shared hook** `useGithubVariablesV2` is outside the card boundary.
