# CreateAdminUsersV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **Card-chaining gate**
   - The card's lifecycle still uses settled `prerequisitesMet` as a boolean; it can derive `blocked` while Azure Login or the subscription is merely unregistered/loading.
   - Migrate the hook and state publication to `cardPrereqIds`, `unmetCardPrerequisites`, `cardPrereqData`, `pendingCardPrereqIds` and `actualUnmetCardPrereqIds`. Action-level names, if used locally, become `actionPrereqDefs`, `ActionPrereqDefinition`, `actionPrereqAssessment`, `ActionPrereqAssessment`, and `assessActionPrereqs`; keep card and action scopes distinct. No old names remain in this card.
   - First registration must publish `currentBaseCardStatus: "loading"`. Keep the card in loading while Azure Login or Azure Subscription is pending; only call `deriveStatus` after card prerequisites settle. Settled incomplete prerequisites make `blocked`, and force-unlock cannot bypass pending prerequisites.
   - Card-local tasks: gate `deriveStatus`'s `prerequisitesMet` input on the shared pending result and preserve the existing settle-to-ready/checking/complete/error priorities. Add hook tests for unregistered/loading and settled complete/signed-out prerequisites, plus force-unlock pending versus settled behavior and clearing when lifecycle leaves/returns to `blocked`.
2. **Read versus change access**
   - In `deriveStatus` an access check that could not run (`accessFailed`, which also covers Azure denying a call, [stateMachine.ts:143](./stateMachine.ts#L143), [useCreateAdminUsersV2.ts:256](./useCreateAdminUsersV2.ts#L256)) makes the card `error` before the `complete` rule ([stateMachine.ts:165-166](./stateMachine.ts#L165-L166)). An access gap alone does not block completion.
   - Directory reads go through `api/azureGraph` with `GROUPS_SCOPES` and `USER_SCOPES` ([api/azureGraph.ts:420](../../api/azureGraph.ts#L420), [api/azureGraph.ts:602](../../api/azureGraph.ts#L602)), which are `Group.ReadWrite.All` and `User.ReadWrite.All` ([config/azureConfig.ts:29-33](../../config/azureConfig.ts#L29-L33)).
3. **Failed lookups treated as not found**: the taken-UPN and employee-ID queries turn each failed lookup into "not taken" (`null` at [useCreateAdminUsersV2.ts:209](./useCreateAdminUsersV2.ts#L209), `[]` at [useCreateAdminUsersV2.ts:222](./useCreateAdminUsersV2.ts#L222)). The comment says the run looks again before reusing anything ([useCreateAdminUsersV2.ts:200](./useCreateAdminUsersV2.ts#L200)), but the form shows a failed lookup as a free UPN. Show that the lookup failed.
4. **Raw errors and no diagnostics**
   - `errorText` returns `error.message` ([logic.ts:66](./logic.ts#L66)); it becomes the failed step detail ([useCreateAdminUsersV2.ts:291](./useCreateAdminUsersV2.ts#L291)), the PIM save error ([useCreateAdminUsersV2.ts:132](./useCreateAdminUsersV2.ts#L132)) and `licenceError` ([useCreateAdminUsersV2.ts:99](./useCreateAdminUsersV2.ts#L99), [useCreateAdminUsersV2.ts:245](./useCreateAdminUsersV2.ts#L245)), which is shown as "Couldn't read the domains: …" ([AdminUserRow.tsx:116](./AdminUserRow.tsx#L116)).
   - The only console call is a development `console.warn` for an undocumented transition ([useCreateAdminUsersV2.ts:275](./useCreateAdminUsersV2.ts#L275)). Format user text and log sanitised failures with the step.
5. **Correlation ID**: none for the run, the PIM save or rechecks.
6. **Error isolation**: no section or card-level error boundaries around `Intro` ([CreateAdminUsersV2.tsx:38](./CreateAdminUsersV2.tsx#L38)), the Prerequisites panel ([CreateAdminUsersV2.tsx:86-88](./CreateAdminUsersV2.tsx#L86-L88)), the rows, the steps or the hook ([CreateAdminUsersV2.tsx:221](./CreateAdminUsersV2.tsx#L221)).
7. **Permission guidance**: "Needs Global Administrator in Entra, and Owner or User Access Administrator…" ([CreateAdminUsersV2.tsx:35](./CreateAdminUsersV2.tsx#L35)) and "Insufficient permissions to continue. You need…" ([CreateAdminUsersV2.tsx:187](./CreateAdminUsersV2.tsx#L187)) give no guidance to activate the roles through Entra or PIM.
8. **Hook contract**: `UseCreateAdminUsersV2` is defined in [useCreateAdminUsersV2.ts:94](./useCreateAdminUsersV2.ts#L94), not `types.ts`; properties use `//` comments rather than JSDoc ([useCreateAdminUsersV2.ts:61-90](./useCreateAdminUsersV2.ts#L61-L90)).
9. **Styling**: `fontWeight: 700` in `sx` in [AdminUserRow.tsx:122](./AdminUserRow.tsx#L122), [CreateAdminUsersV2.tsx:171](./CreateAdminUsersV2.tsx#L171), [ExistingAdminRow.tsx:17](./ExistingAdminRow.tsx#L17), [LicenceOption.tsx:31](./LicenceOption.tsx#L31) and [SecurityGroupRow.tsx:41](./SecurityGroupRow.tsx#L41), and in `head` ([styles.ts:10](./styles.ts#L10)). Use theme variants.
10. **Tests**: the card test directory passes. Add tests for completion with the access check failing, denied group and user reads, a failed UPN lookup, render failure per section, pending/loading prerequisites, and settled blocked prerequisites.
11. **Shared code**
    - `StepRow` under `cards/` ([CreateAdminUsersV2.tsx:19](./CreateAdminUsersV2.tsx#L19)), `AzureAccessCheck` ([CreateAdminUsersV2.tsx:11](./CreateAdminUsersV2.tsx#L11)), `InfoTip` ([AdminUserRow.tsx:13](./AdminUserRow.tsx#L13)), `useCardResourceAccessV2` ([useCreateAdminUsersV2.ts:26](./useCreateAdminUsersV2.ts#L26)), `useGithubVariablesV2` ([useCreateAdminUsersV2.ts:27](./useCreateAdminUsersV2.ts#L27)) and `logic/consent` ([useCreateAdminUsersV2.ts:28](./useCreateAdminUsersV2.ts#L28)).
    - `PRIVILEGED_GROUP` ([config.ts:48](./config.ts#L48)) is imported by AccessPassV2 ([AccessPassV2/useAccessPassV2.ts:16](../AccessPassV2/useAccessPassV2.ts#L16)).

## Verification and roadmap

- A consent failure of a directory read or a run sets `consentRequired` ([useCreateAdminUsersV2.ts:242-243](./useCreateAdminUsersV2.ts#L242-L243)), which only hides the domain note ([AdminUserRow.tsx:116](./AdminUserRow.tsx#L116)); the hook comment says a consent notice replaces the error, but no card component renders one. Confirm the user is told what access is missing.
- Completion means the configured groups exist and no entered admins remain to add ([stateMachine.ts:160](./stateMachine.ts#L160)); it does not verify group role assignments. Confirm this is the intended completion evidence.
- The card has a Prerequisites panel but no `ResultsPanel`; decide whether created admins and groups are results that should open on completion.

## Confirmed alignment

- The card does not open a consent prompt.
- Row UI is split into small local components; `RowId` is a branded type ([rowId.ts:13](./rowId.ts#L13)).
- `cardId` and `cardTitle` in [stateMachine.ts:16-17](./stateMachine.ts#L16-L17); `permissions` published as `partial` ([useCreateAdminUsersV2.ts:326](./useCreateAdminUsersV2.ts#L326)).
