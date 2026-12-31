# AwsSsoV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **Initial lifecycle and card-chaining gate are missing**
   - `initialState` starts at `blocked` ([stateMachine.ts:100](./stateMachine.ts#L100)), contrary to the approved rule. Change it to `loading` and ensure every transition graph permits loading/settled resolution.
   - Use `cardPrereqIds`, `unmetCardPrerequisites`, `cardPrereqData`, `checkCardPrereqs`, and card/action scope-explicit names such as `actionPrereqDefs` and `actionPrereqAssessment`. Leave no old names in this card.
   - Apply the pending gate before `deriveLifecycle`: unregistered/loading Azure login, repository or Create Admin Users prerequisites keep this card loading; once settled, preserve this card's existing priority order and mark it blocked only for settled incompleteness.
   - Tests: first AppContext publication is `loading`; unregistered/loading upstream cards stay loading; settling incomplete moves to blocked; settling complete restores the existing configure/consent/group/complete policy. Keep a separate settled-incomplete test for downstream cards.
   - Force-unlock is not a lifecycle completion and cannot bypass pending prerequisites. It may override a settled unmet prerequisite only while the actual lifecycle is blocked, and must clear when the lifecycle leaves blocked.
2. **Read versus change access**
   - The precheck first calls `hasScopeConsent` for `AWS_SSO_SCOPES` ([useAwsSsoV2.ts:99-100](./useAwsSsoV2.ts#L99-L100)), which are `Application.ReadWrite.All`, `Group.ReadWrite.All` and `Policy.ReadWrite.ApplicationConfiguration` ([config.ts:12](./config.ts#L12)).
   - Without that write consent it returns `needs-consent` and never reads the app, certificate or role claims, so an existing, correct setup cannot be verified. Read with read scopes; require the write consent only for the setup run.
3. **Completion from a local result**: `done` is true when the precheck verifies the app or when the last run in this scope set `result.done` ([useAwsSsoV2.ts:121](./useAwsSsoV2.ts#L121), [useAwsSsoV2.ts:203](./useAwsSsoV2.ts#L203)). A finished run completes the card without a read-back; recheck after the run instead.
4. **Additional consent authority**: Grant permissions calls `ensureScopeConsent` for `AWS_SSO_SCOPES` ([useAwsSsoV2.ts:153](./useAwsSsoV2.ts#L153)) without first confirming that the selected user can consent to those permissions in the selected tenant. Block the prompt when authority is missing or cannot be verified; give guidance and a silent recheck.
5. **Permission guidance**: "ZenInstaller needs an administrator's permission to set up AWS sign-in" ([AwsSsoV2.tsx:91](./AwsSsoV2.tsx#L91)). Describe the access required and how to obtain or activate it through Entra or PIM, without asking an administrator.
6. **Raw errors and no diagnostics**
   - `errorText` returns `error.message` ([useAwsSsoV2.ts:63-64](./useAwsSsoV2.ts#L63-L64)); it becomes the precheck error ([useAwsSsoV2.ts:123](./useAwsSsoV2.ts#L123)), the run step detail and the card error ([useAwsSsoV2.ts:205-207](./useAwsSsoV2.ts#L205-L207)).
   - The card folder has no `console` call. Add a formatter and sanitised logs with the operation.
7. **Correlation ID**: none for Grant permissions ([AwsSsoV2.tsx:92](./AwsSsoV2.tsx#L92)) or the setup run ([AwsSsoV2.tsx:105](./AwsSsoV2.tsx#L105)).
8. **Error isolation**: no section or card-level error boundaries around `Intro` ([AwsSsoV2.tsx:21](./AwsSsoV2.tsx#L21)), `CardContentMain` ([AwsSsoV2.tsx:40](./AwsSsoV2.tsx#L40)) or the hook ([AwsSsoV2.tsx:136](./AwsSsoV2.tsx#L136)).
9. **Component structure**
   - [AwsSsoV2.tsx:40](./AwsSsoV2.tsx#L40) renders everything from `CardContentMain`, with no `PrerequisitesPanel` or `ResultsPanel`.
   - The consent and group checks ([AwsSsoV2.tsx:91-98](./AwsSsoV2.tsx#L91-L98)) are prerequisites; the saved AWS settings (`CloudVariableDetailV2`, [AwsSsoV2.tsx:71](./AwsSsoV2.tsx#L71)) are results that should open on completion.
10. **Hook contract and card title**
   - `UseAwsSsoV2` is defined in [useAwsSsoV2.ts:58](./useAwsSsoV2.ts#L58) with no JSDoc, not in `types.ts`.
   - The title is `AWS_SSO_V2_TITLE` in [config.ts:10](./config.ts#L10), used at [stateMachine.ts:30](./stateMachine.ts#L30), not `cardTitle` in `stateMachine.ts`.
11. **Tests**: [test/AwsSsoV2.test.tsx](./test/AwsSsoV2.test.tsx) passes. Add tests for a configured tenant without write consent (should complete), a denied or failed precheck read (should not complete), consent with confirmed, denied and unverified authority, and a render failure per section.
12. **Shared code**: `StepRow` under `cards/` ([AwsSsoV2.tsx:16](./AwsSsoV2.tsx#L16)), `useStepRunner` ([useAwsSsoV2.ts:25](./useAwsSsoV2.ts#L25)), `useGithubVariablesV2` ([useAwsSsoV2.ts:24](./useAwsSsoV2.ts#L24)) and the loose [cards/CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx) ([AwsSsoV2.tsx:15](./AwsSsoV2.tsx#L15)). Confirm explicit approval, design documents and tests.

## Confirmed alignment

- The precheck reports missing groups separately (`needs-group`, [useAwsSsoV2.ts:108](./useAwsSsoV2.ts#L108)) and points to Create admin users 2 ([AwsSsoV2.tsx:97](./AwsSsoV2.tsx#L97)).
- `permissions` published as `partial` with the card's resource access ([useAwsSsoV2.ts:224](./useAwsSsoV2.ts#L224)).
