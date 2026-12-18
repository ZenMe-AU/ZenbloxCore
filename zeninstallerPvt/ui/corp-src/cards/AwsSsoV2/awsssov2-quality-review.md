# AwsSsoV2 Quality Review

## 2026-12-18 boundary and access review

- **Implementation unverified:** Completion precedes the consent/group precheck in `stateMachine.ts`; verify `done` is based on successful essential reads and does not require write authority. Preserve the consent-authority rule before any prompt.
- **Partially implemented:** `test/AwsSsoV2.test.tsx` is local; verify unit, integration and UI cases and the approved ownership of shared dependencies.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` registered; `BaseCard`, `blockedIntro={<Intro />}`, `CardEntrypointProps`; default export only.
- Exact hook shape test (`test/AwsSsoV2.test.tsx:135`).
- Precheck state (`needs-consent`, `needs-group`) is modelled explicitly (`useAwsSsoV2.ts:40`); permissions declared (`partial`).
- No styling violations found.

## Gaps and required changes

1. **Consent without authority check** (`useAwsSsoV2.ts:100`, `AwsSsoV2.tsx:91`): the card offers "Grant permissions" without first confirming the selected user, tenant and exact permissions can be consented. Add the authority precheck; if not confirmed, do not prompt, explain required access, and recheck silently.
2. **Wording** (`AwsSsoV2.tsx:91`): "ZenInstaller needs an administrator's permission…" implies asking an administrator. Replace with guidance on gaining the access through Entra or PIM.
3. **Raw exception text** (`useAwsSsoV2.ts:64`, `errorText`) is used for card state. Add a formatter; log the technical message only to the console.
4. **No correlation ID**. Create on the Grant/Run click and pass through `useStepRunner`, Graph and GitHub helpers.
5. **No console error logging** (`consoleErr=0`) despite several network operations.
6. **Hook return type** in `useAwsSsoV2.ts`; move to `types.ts` with JSDoc (none today).
7. **Title constant** `AWS_SSO_V2_*` in `config.ts`, not `cardTitle` in `stateMachine.ts`.
8. **Shared code**: `../StepRow/StepRow`, `hooks/util/useStepRunner`, `useGithubVariablesV2`.
9. **Panels**: none used; Results should open on `complete` if outputs are saved.
