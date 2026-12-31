# AwsSsoStackV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **Initial lifecycle and card-chaining gate are missing**
   - `initialState` starts at `blocked` ([stateMachine.ts:83](./stateMachine.ts#L83)). Change it to `loading` and permit loading in the state graph.
   - Use `cardPrereqIds`, `unmetCardPrerequisites`, `cardPrereqData`, and `checkCardPrereqs`; leave no old names in this card.
   - Keep the card loading while AWS SSO or Repository & environment is unregistered/loading. Only after both settle should certificate, variable and output resolution apply, with a settled incomplete prerequisite producing `blocked`.
   - Tests: first publication `loading`; unregistered/loading upstream remains loading; settled incomplete becomes blocked; settled complete reaches certificate/output resolution. No local lifecycle work is needed for `StepRow` or other non-BaseCard components.
   - Force-unlock may bypass only settled unmet card prerequisites while the actual lifecycle is blocked. It cannot release pending/loading prerequisites and must clear when the actual lifecycle leaves blocked.
2. **Raw errors and no diagnostics**
   - `errorText` returns `error.message` ([useAwsSsoStackV2.ts:47-48](./useAwsSsoStackV2.ts#L47-L48)) for a failed certificate lookup ([useAwsSsoStackV2.ts:99](./useAwsSsoStackV2.ts#L99)); it becomes the card error, the header summary ([useAwsSsoStackV2.ts:109-110](./useAwsSsoStackV2.ts#L109-L110)) and the `ErrorText` ([AwsSsoStackV2.tsx:128](./AwsSsoStackV2.tsx#L128)).
   - The card folder has no `console` call. Show contextual text and log sanitised details with the operation.
3. **Correlation ID**: none for Regenerate ([AwsSsoStackV2.tsx:33](./AwsSsoStackV2.tsx#L33)) or the variable save.
4. **Error isolation**: no section or card-level error boundaries around `Intro` ([AwsSsoStackV2.tsx:23](./AwsSsoStackV2.tsx#L23)), `CardContentMain` ([AwsSsoStackV2.tsx:45](./AwsSsoStackV2.tsx#L45)) or the hook ([AwsSsoStackV2.tsx:134](./AwsSsoStackV2.tsx#L134)).
5. **Component structure**
   - Everything renders from `CardContentMain` ([AwsSsoStackV2.tsx:45-131](./AwsSsoStackV2.tsx#L45-L131)), with no `PrerequisitesPanel` or `ResultsPanel`.
   - The saved `AWS_ROLE_ARN` (`CloudVariableDetailV2`, [AwsSsoStackV2.tsx:115](./AwsSsoStackV2.tsx#L115)) is the card's result and should open on completion; a missing signing certificate is a prerequisite.
6. **Hook contract and card title**
   - `UseAwsSsoStackV2` is defined in [useAwsSsoStackV2.ts:42](./useAwsSsoStackV2.ts#L42) with no JSDoc, not in `types.ts`.
   - The title is `AWS_SSO_STACK_V2_TITLE` in [config.ts:6](./config.ts#L6), used at [stateMachine.ts:31](./stateMachine.ts#L31), not `cardTitle` in `stateMachine.ts`.
7. **Styling**: the template block sets `lineHeight` in `sx` ([AwsSsoStackV2.tsx:95](./AwsSsoStackV2.tsx#L95)); use a theme typography variant.
8. **Tests**: [test/AwsSsoStackV2.test.tsx](./test/AwsSsoStackV2.test.tsx) and [test/samlStackTemplate.test.ts](./test/samlStackTemplate.test.ts) pass. Add tests for a failed certificate read, a failed variable read and a render failure per section.
9. **Shared code**: `useGithubVariablesV2` ([useAwsSsoStackV2.ts:14](./useAwsSsoStackV2.ts#L14)) and the loose [cards/CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx) ([AwsSsoStackV2.tsx:18](./AwsSsoStackV2.tsx#L18)). Confirm explicit approval, design documents and tests.

## Verification and roadmap

- Completion means the saved `AWS_ROLE_ARN` equals the role ARN expected for the saved `AWS_ACCOUNT_ID` ([useAwsSsoStackV2.ts:88-93](./useAwsSsoStackV2.ts#L88-L93)); the card cannot read AWS. Confirm this is the intended completion evidence.

## Confirmed alignment

- The CloudFormation template is generated locally ([samlStackTemplate.ts](./samlStackTemplate.ts)) and tested; the template is marked `data-sensitive` ([AwsSsoStackV2.tsx:95](./AwsSsoStackV2.tsx#L95)).
- A failed GitHub variable read shows friendly text rather than the raw error ([useAwsSsoStackV2.ts:100](./useAwsSsoStackV2.ts#L100)).
