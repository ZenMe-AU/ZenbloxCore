# ConditionalAccessV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **Card-chaining gate**
   - `deriveStatus` uses a single `prerequisitesMet` result for Azure Login, Repo and Azure Subscription, so unregistered/loading prerequisites can currently become `blocked` instead of remaining `loading`.
   - Apply the shared pending gate and migrate this card to `cardPrereqIds`, `unmetCardPrerequisites`, `cardPrereqData`, `pendingCardPrereqIds` and `actualUnmetCardPrereqIds` within this card. Action-level names, if used locally, become `actionPrereqDefs`, `ActionPrereqDefinition`, `actionPrereqAssessment`, `ActionPrereqAssessment`, and `assessActionPrereqs`; keep card and action scopes distinct. Leave no old identifiers in this card.
   - Publish `loading` on first registration. Gate normal policy resolution until every card prerequisite is registered and settled; only then may a settled incomplete prerequisite make the card `blocked`. Force-unlock may override a settled unmet prerequisite, never pending registration/loading.
   - Card-local tasks: add the pending gate before `deriveStatus`; keep the existing loading/ready/action/complete/error transitions. Add hook/state tests for all three prerequisites unregistered/loading/settled, and force-unlock tests for pending versus settled outcomes and clearing when lifecycle leaves/returns to `blocked`.
2. **Read versus change access**
   - [api.ts:81](./api.ts#L81) lists and reads policies with `CONDITIONAL_ACCESS_SCOPES`, which include `Policy.ReadWrite.ConditionalAccess` ([config.ts:54](./config.ts#L54)), and reads groups and members with `GROUPS_SCOPES` ([api.ts:32](./api.ts#L32), [api.ts:39](./api.ts#L39)), which is `Group.ReadWrite.All` ([config/azureConfig.ts:29](../../config/azureConfig.ts#L29)).
   - In `deriveStatus` an access check that could not run (`accessFailed`, [useConditionalAccessV2.ts:137](./useConditionalAccessV2.ts#L137)) makes the card `error` before the `complete` rule ([stateMachine.ts:135-136](./stateMachine.ts#L135-L136)), so verified policies cannot complete when the change-access check fails. An access gap alone does not block completion.
3. **Failed reads treated as empty**: a failed group-member read becomes `[]` ([steps.ts:24](./steps.ts#L24)) and a failed directory-name read becomes `{}` ([steps.ts:27](./steps.ts#L27)). Break-glass members come from these reads ([steps.ts:31](./steps.ts#L31)), so an unreadable group looks empty. Surface the failure and do not verify policies from it.
4. **Raw errors**: `errorText` returns the raw message for anything except a 403 ([logic.ts:191](./logic.ts#L191)), and logs the unredacted error object ([logic.ts:187](./logic.ts#L187)).
5. **Correlation ID**: none for applying policies or rechecks.
6. **Error isolation**: no section or card-level error boundaries around `Intro` ([ConditionalAccessV2.tsx:33](./ConditionalAccessV2.tsx#L33)), `PrerequisitesPanel` ([ConditionalAccessV2.tsx:205](./ConditionalAccessV2.tsx#L205)), the policy rows ([ConditionalAccessV2.tsx:148](./ConditionalAccessV2.tsx#L148)) or the hook ([ConditionalAccessV2.tsx:316](./ConditionalAccessV2.tsx#L316)).
7. **Hook contract**: `UseConditionalAccessV2` is defined in [useConditionalAccessV2.ts:59](./useConditionalAccessV2.ts#L59), not `types.ts`; properties use `//` comments rather than JSDoc.
8. **Styling**: `fontWeight: 700` in `sx` for the section header ([ConditionalAccessV2.tsx:65](./ConditionalAccessV2.tsx#L65)), excluded group name ([ConditionalAccessV2.tsx:87](./ConditionalAccessV2.tsx#L87)) and policy name ([ConditionalAccessV2.tsx:161](./ConditionalAccessV2.tsx#L161)). Use a theme variant.
9. **Permission guidance**: the access description ([ConditionalAccessV2.tsx:30](./ConditionalAccessV2.tsx#L30)) does not say how to activate the role; the 403 message already says "Activate or request it" ([logic.ts:189](./logic.ts#L189)).
10. **Tests**: [test/useConditionalAccessV2.test.tsx](./test/useConditionalAccessV2.test.tsx) and [test/api.test.ts](./test/api.test.ts) pass. Add tests for verified completion with the change-access check failing, denied policy and group reads, a failed member read of the break-glass group, and pending/settled card prerequisites.
11. **Shared code**: `AzureAccessCheck` ([ConditionalAccessV2.tsx:11](./ConditionalAccessV2.tsx#L11)), `useCardResourceAccessV2` ([useConditionalAccessV2.ts:11](./useConditionalAccessV2.ts#L11)) and `logic/consent` ([useConditionalAccessV2.ts:13](./useConditionalAccessV2.ts#L13)).

## Verification and roadmap

- Decide whether applied policies need a `ResultsPanel`; the card has `PrerequisitesPanel` only ([ConditionalAccessV2.tsx:260](./ConditionalAccessV2.tsx#L260)).

## Confirmed alignment

- The card does not prompt for consent; a consent error is shown as an access gap for Azure Login to resolve ([useConditionalAccessV2.ts:129-130](./useConditionalAccessV2.ts#L129-L130)).
- A read denied for a known access gap is a prerequisite, not an error ([stateMachine.ts:134-135](./stateMachine.ts#L134-L135)).
- `cardId` and `cardTitle` in [stateMachine.ts:11-12](./stateMachine.ts#L11-L12); domain logic is local in [logic.ts](./logic.ts) and [steps.ts](./steps.ts).
