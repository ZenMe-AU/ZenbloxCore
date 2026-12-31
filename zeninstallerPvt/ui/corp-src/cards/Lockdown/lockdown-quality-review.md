# Lockdown Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Reviewed 2026-12-29 at `0be31c2b` (`luke-lockdown`) against the [root design decisions](../../../../../README.md#design-decisions), [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) and [correlation ID decision](../../../../../Documentation/Decisions/correlation-id.md). AI-assisted.

Items marked **reproduced** were confirmed with a temporary test against the card's hook, not kept in the repository. The others were confirmed by reading the code. Nothing was run against a live tenant.

## Confirmed gaps

### Can cause a wrong result

1. **Changes from one subscription reach another's checklist** (reproduced)
   - A batch keeps its finished changes until its last item ends ([steps.ts:127](./steps.ts#L127)). Every read adds them ([useLockdown.ts:131](./useLockdown.ts#L131)), whichever target it was for. Only blocking the card starts a new batch ([useLockdown.ts:175](./useLockdown.ts#L175)), and the subscription is not a card prerequisite.
   - When the subscription changes while an item still runs, the new subscription's frontend shows as privately connected although Azure says it isn't. That also releases "Turn off public access", which could cut the PAW off.
   - Failures in `state.runs` have the same problem: they are kept by item key only. Tie the batch and runs to the target.
**Card-chaining gate**
   - The hook mixes card-specific `stillReading` checks with `useCardAppContext`; the shared resolver now needs to distinguish pending and settled prerequisites.
   - Keep Lockdown first registered as `loading`. Migrate card-level names to `cardPrereqIds`, `unmetCardPrerequisites`, `cardPrereqData`, `pendingCardPrereqIds` and `actualUnmetCardPrereqIds` atomically. Action-level names, if used locally, become `actionPrereqDefs`, `ActionPrereqDefinition`, `actionPrereqAssessment`, `ActionPrereqAssessment`, and `assessActionPrereqs`; keep card and action scopes distinct. Leave no old names in this card.
   - Gate `deriveStatus` on shared pending prerequisites: Azure Login and Repo remain loading while unregistered/loading. Only settled incomplete prerequisites make the card blocked. Force-unlock may clear a settled unmet gate but cannot bypass pending prerequisites.
   - Card-local tasks: remove duplicate card-specific pending logic where the shared result owns it; preserve settled Azure/Repo priorities and item guards. Add hook tests for unregistered/loading versus settled-incomplete Azure/Repo and force-unlock; verify force-unlock clears after leaving `blocked` and does not restore on a later blocked return; cover downstream loading in a chain.
3. **Alert recipients survive a tenant change** (reproduced)
   - `pickedRecipients` ([useLockdown.ts:120](./useLockdown.ts#L120)) is never reset, not even when the card is blocked. Addresses picked for one tenant are offered, and would be saved, for the next.
   - They also hide later changes made in Azure, because they take priority over the saved recipients ([useLockdown.ts:135](./useLockdown.ts#L135)).
3. **Updating the alert drops other receivers**
   - `writeAlert` replaces the whole action group with email receivers only ([api.ts:148-151](./api.ts#L148-L151)). The card tells users to edit that group in the Azure portal ([Lockdown.tsx:111](./Lockdown.tsx#L111)), and asks for the item again when the group's members change. An SMS or webhook receiver added there is then lost.
4. **The alert can be ticked when nobody would be emailed**
   - `readAlert` checks that the rule is enabled, and reads the recipients from the action group ([api.ts:127-136](./api.ts#L127-L136)). It does not check that the rule uses that group, that the group is enabled, or that sign-in logs still reach the rule's workspace.

### Access and errors

5. **Access warnings stop every item** (reproduced)
   - `canRun` needs `access.status === "ready"` ([useLockdown.ts:188](./useLockdown.ts#L188)). The rules make access checks advisory: users may proceed despite a gap or a failed check.
   - One check covers Entra and Azure ([config.ts:60-68](./config.ts#L60-L68)), so an unregistered `Microsoft.Network` provider also stops "Only let admins create app registrations". The checklist's Refresh does not repeat the access check either ([useLockdown.ts:148](./useLockdown.ts#L148)).
   - Keep the break-glass, prerequisite and conflict guards; these are not access checks.
6. **One failed read hides the whole checklist** (reproduced)
   - The reads share a `Promise.all` ([steps.ts:36-40](./steps.ts#L36-L40)); only the alert has its own fallback. A failed backend read hides the Entra items too. Each item also repeats all reads before writing ([steps.ts:64](./steps.ts#L64)), so the same failure stops unrelated items. Keep each result separately and show a failed one as unknown.
7. **Verified completion depends on change access** (reproduced)
   - `deriveStatus` puts `accessFailed` before `lockdown` ([stateMachine.ts:142-143](./stateMachine.ts#L142-L143)). With all items verified, a failed access check still turns the card red and publishes `error`.
8. **Raw errors reach the UI** (reproduced)
   - `friendlyError` returns anything except an `AzureHttpError` unchanged ([logic.ts:292](./logic.ts#L292)). Network, MSAL and JSON-parse messages, the last with part of the response, are then shown by [Lockdown.tsx:145](./Lockdown.tsx#L145) and [Lockdown.tsx:183](./Lockdown.tsx#L183).
   - It also logs the unredacted error ([logic.ts:291](./logic.ts#L291)); an `AzureHttpError` message contains the response body.
9. **Errors are text, not typed data**
   - `Run.error`, `waitsFor` and `error` carry finished sentences from the API, logic and hook layers. Consent is recognised by searching the message ([useLockdown.ts:143](./useLockdown.ts#L143)). Carry a kind and parameters, and build the text in the UI or one local formatter.
10. **Unknown results are hidden or misdescribed**
    - A failed role read becomes `null` without a log ([api.ts:79](./api.ts#L79)), and the Global Administrator warning needs every account to be `false` ([Lockdown.tsx:72](./Lockdown.tsx#L72)). If one account's roles can't be read, the user is told nothing.
    - Any alert read failure, including a 503, is described as a missing Reader role ([steps.ts:28-31](./steps.ts#L28-L31), [logic.ts:177](./logic.ts#L177)) (reproduced).
11. **Written is not distinguished from verified**
    - A successful write ticks the item without reading it back. Only closing a host and approving an endpoint are checked. Not reading again is deliberate, as the lock may refuse this account ([useLockdown.ts:201](./useLockdown.ts#L201)), but the UI should still say which items are unconfirmed.
12. **Correlation ID is not carried end to end**
    - `run` creates an ID in the hook rather than the click handler ([useLockdown.ts:193](./useLockdown.ts#L193)), and `lock` then creates another for the calls ([steps.ts:63](./steps.ts#L63)). The ID in card state therefore matches no log or request.
    - Refresh passes no ID, first reads are not marked system-initiated, and retries record no `parentId`. `getToken` and `findResourceGroupOf` do not accept an ID; those are shared-code gaps.

### Permissions

13. **Reads ask for write access**
    - Reading policies uses `Policy.ReadWrite.ConditionalAccess` ([config.ts:14](./config.ts#L14)). Reading the break-glass group uses `Group.ReadWrite.All` and `User.ReadWrite.All` ([config.ts:16](./config.ts#L16)), though the card never writes groups or users. Separate read from change scopes, and test the narrower ones.
14. **The access declaration is incomplete**
    - `cardAccess` ([config.ts:60-68](./config.ts#L60-L68)) omits what the alert needs: the `Microsoft.Insights` provider, action group and rule writes, and reads of the workspace and Entra diagnostic settings. It lists no Entra read actions. Users find out only when the item fails.
15. **Consent is offered without checking authority**
    - `AzureAccessCheck` ([Lockdown.tsx:63](./Lockdown.tsx#L63)) shows Grant consent without confirming that the user can consent. This is a shared gap, also recorded for [CoreInfraV2](../CoreInfraV2/coreinfrav2-quality-review.md).

### Structure and UI

16. **Imports from other cards**: [logic.ts:9](./logic.ts#L9) imports `POLICIES` and `POLICY_KEYS` from ConditionalAccessV2, and [useLockdown.ts:14](./useLockdown.ts#L14) imports a CoreInfraV2 type. AppContext is the only cross-card contract. The CoreInfraV2 import also ties this card to that card's private `verifying` state.
17. **No error boundaries** around `Intro`, prerequisites, the checklist or the entrypoint ([Lockdown.tsx:175-198](./Lockdown.tsx#L175-L198)). [PrivateZeninstallerV2](../PrivateZeninstallerV2/PrivateZeninstallerV2.tsx) has a card-local example.
18. **Hook contract**: `UseLockdown` is in [useLockdown.ts:38-57](./useLockdown.ts#L38-L57), not `types.ts`, and uses `//` comments instead of JSDoc with `@see`. `PrerequisitesPanel` and `CardContentMain` take all of `UseLockdown` instead of `Pick<UseLockdown, "privateContext">` ([Lockdown.tsx:47](./Lockdown.tsx#L47), [Lockdown.tsx:166](./Lockdown.tsx#L166)).
19. **Prerequisites can stay collapsed**: `open` is set once ([Lockdown.tsx:49](./Lockdown.tsx#L49)). If the user collapses the panel, the gap clears and a new one appears, the panel does not reopen.
20. **Refresh**: a plain button below the checklist ([Lockdown.tsx:199](./Lockdown.tsx#L199)) instead of `RefreshButton` beside the section label with a descriptive accessible name. The break-glass notice has a second button, also named "Refresh" ([Lockdown.tsx:58](./Lockdown.tsx#L58)).
21. **Checkbox does not act as one**: selecting it only opens the details ([Lockdown.tsx:135](./Lockdown.tsx#L135)), so assistive technology announces a checkbox that never changes when used. The checkbox and chevron also have reduced padding; the clickable row offsets that for touch, but not for the checkbox's meaning.
22. **More is written than changed**: every restriction sends `allowInvitesFrom` and all default user permissions ([api.ts:64-67](./api.ts#L64-L67)). Restricting app registrations can undo a guest-invite change made since the read. Send only the affected top-level property; the nested object still has to go back whole.
23. **Identity constant**: the log prefix is hardcoded ([logic.ts:291](./logic.ts#L291)) instead of using `cardId` or `cardTitle`.
24. **File order**: in [steps.ts](./steps.ts) the entry points `lock` and `lockInBatch` come after their helpers. The root decision puts higher-level functions first.
25. **No design record**: the card has no README. Its policies are only in code and comments: item order, completion, the break-glass requirement, and not reading back after a write.

## Test gaps

- Access gap, failed access check, and failed Entra or host read. No existing hook test covers these states.
- Subscription or tenant change, both idle and with an item running.
- Non-HTTP errors: [api.test.ts](./test/api.test.ts) covers only a 403. The hook test expects a raw message to pass through ([useLockdown.test.tsx](./test/useLockdown.test.tsx), "keeps one item's failure apart"), so it will need changing with gap 8.
- An alert rule without its action group, and an action group with other receivers.
- Correlation ID from click to request, section render failures, and UI snapshots.

## Decisions needed

- **Policy content before enabling:** the card reads only a policy's `id` and `state` ([api.ts:49](./api.ts#L49)). The number of allowed devices comes from the last Conditional Access card read, and break-glass exclusions aren't checked here. If the policy was edited since, the text "BreakGlassUsers members aren't affected" may be wrong. Decide whether to read the policy again before enabling it.
- **Results panel:** decide whether the alert's saved recipients belong in one.
- **User-facing text:** gaps 8 to 11, 20 and 21 may change wording, which needs the developer's approval first.

## Suggested order

1. Gaps 1 to 4: wrong or lost settings.
2. Gaps 5 to 7, which share the access and read model, with their tests.
3. Gaps 8 to 12, so failures are typed, safe and traceable.
4. The rest; 16, 18, 23 and 24 are mechanical.

## Confirmed alignment

- The hook returns exactly `baseCardContext` and `privateContext`, and a test asserts it. `cardId` and `cardTitle` are in [stateMachine.ts](./stateMachine.ts); the card publishes only its lifecycle and permissions.
- Card prerequisites are limited to Azure login and the repository. Other cards hold back only the items that need them.
- An item can't start without an enabled break-glass account, and this is read again just before each write.
- Items that share a policy or subnet are written in turn; others run together, and one failure doesn't stop the rest.
- HTTP errors with a status get a contextual message. Graph and Azure requests carry a W3C-format ID, except the resource-group lookup.
- `Intro` is passed as `blockedIntro`, only the entrypoint is exported, and styling uses theme tokens.
- API calls, scopes and domain logic used only here are in the card's folder.

## Validation

Run on an isolated copy of `0be31c2b`:

| Check | Result |
|---|---|
| TypeScript (`tsc --noEmit`; test files are excluded by the project config) | Pass |
| ESLint on `corp-src/cards/Lockdown` | 0 errors, 77 spelling warnings |
| Vitest `unit` project, Lockdown tests | 37 passed |
