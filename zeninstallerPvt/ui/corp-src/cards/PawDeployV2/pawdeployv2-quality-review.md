# PawDeployV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Reviewed 2026-12-29 against the [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) and [correlation ID decision](../../../../../Documentation/Decisions/correlation-id.md). The card's 22 tests and the type check pass. Items marked **reproduced** were confirmed with a temporary test, not kept in the repository; the others by reading the code. Nothing was run against a live tenant. Updated 2026-12-30 at `4d5d2416`, after the shared PrivAVD deploy code was merged into this card's hook and component and the shared components moved to their own folders: links, test results and the gaps this affects.

## Confirmed gaps

1. **Card-chaining lifecycle is not implemented locally**
   - The state machine already starts as `loading` and has loading transitions ([stateMachine.ts](./stateMachine.ts)). The remaining gap is the shared resolver contract: `checkPrerequisites` currently conflates unregistered/loading cards with settled unmet cards.
   - Use `cardPrereqIds`, `unmetCardPrerequisites`, `cardPrereqData`, and the matching test names in this card; leave no old names in this card.
   - Keep card/action scopes separate using `cardPrereqIds`/`unmetCardPrerequisites` for card dependencies and `actionPrereqDefs`, `actionPrereqAssessment` and `assessActionPrereqs` for action requirements.
   - Keep `paw_deploy_v2` loading while its PAW image prerequisite is unregistered or loading. Resolve to this card's existing `blocked`/`ready`/`action`/`complete` policy only after it settles, and add unregistered/loading/settled-incomplete/settled-complete tests plus a chain test.
   - Revalidate upstream rechecks: when `paw_image_v2` or another upstream card leaves `complete` during verification, this card must remain loading only for the pending prerequisite and must not lose its GitHub target or close a running terminal.
   - Force-unlock may bypass only settled unmet card prerequisites while the actual lifecycle is blocked. It must not release pending prerequisites and must clear when the actual lifecycle leaves blocked.
2. **Rechecking access or deployment state can replace completion**
   - The lifecycle includes access verification in loading ([usePawDeployV2.ts:221](./usePawDeployV2.ts#L221)), so Recheck on a deployed PAW publishes `loading`. Also, deployment lookup can temporarily replace a deployed state.
   - Preserve `complete` while access and Azure resource verification re-run; loading is reserved for unresolved card prerequisites and genuinely pending workflow data.
3. **Access checks block Deploy**
   - `deployAllowed` needs `access.status === "ready"` ([usePawDeployV2.ts:259](./usePawDeployV2.ts#L259)), so a gap, a failed check or a check that hasn't run disables the button ([PawDeployV2.tsx:148](./PawDeployV2.tsx#L148)). The rules make access checks advisory: users may deploy despite them.
   - Until the gallery, image and Terraform state names are saved, the check stays `idle` ([usePawDeployV2.ts:195-196](./usePawDeployV2.ts#L195-L196)) and the Prerequisites panel isn't shown at all ([PawDeployV2.tsx:138](./PawDeployV2.tsx#L138)), so Deploy is disabled without a reason (reproduced). The names are required inputs, so holding Deploy back for them is right, but the card must name what is missing.
   - Keep the guards for a missing environment and a running deploy. They exist only on the button: `deploy` itself checks just the target ([usePawDeployV2.ts:158-159](./usePawDeployV2.ts#L158-L159)). Enforce them in the hook or reducer too.
4. **The access check misses actions the deploy needs**
   - Terraform always creates a VM run command ([session_hosts.tf:152-156](../../../../../corpSetup/PrivAVD/deployPaw/session_hosts.tf#L152-L156)), and a managed identity when the apps task is on ([session_hosts.tf:242](../../../../../corpSetup/PrivAVD/deployPaw/session_hosts.tf#L242)). `PAW_GROUP_ACTIONS` lists neither `virtualMachines/runCommands` nor `userAssignedIdentities` ([config.ts:87-110](./config.ts#L87-L110)), so the check can pass and the deploy still be denied.
   - The deploy also looks up the access group and the Azure Virtual Desktop service principal in Entra ([avd.tf:2](../../../../../corpSetup/PrivAVD/deployPaw/avd.tf#L2), [autoscale_permissions.tf:1](../../../../../corpSetup/PrivAVD/deployPaw/autoscale_permissions.tf#L1)), but `entraRoles` and `appConsent` are empty. Compare the full list with the Terraform.
5. **Raw errors reach the UI**
   - A failed report read puts its raw message ([usePawDeployV2.ts:155](./usePawDeployV2.ts#L155)) in the header summary ([usePawDeployV2.ts:239](./usePawDeployV2.ts#L239)) and under Deploy ([PawDeployV2.tsx:162](./PawDeployV2.tsx#L162)) (reproduced).
   - The card passes no `formatCheckError` or `onCheckError` ([usePawDeployV2.ts:196-201](./usePawDeployV2.ts#L196-L201)), so a failed access check shows the shared text, which includes the raw details ([useAzureCardAccessV2.ts:50-53](../../hooks/util/useAzureCardAccessV2.ts#L50-L53)) or says "Ask an administrator" ([azureArm.ts:474-476](../../api/azureArm.ts#L474-L476)).
   - Carry a typed failure kind and build the text in the UI or one local formatter.
6. **Failed reads look like "not there"**
   - When the resource lookup fails, every resource shows as "Not created" with no message ([usePawDeployV2.ts:266](./usePawDeployV2.ts#L266)).
   - The resource lookup starts over after each deploy ([usePawDeployV2.ts:206](./usePawDeployV2.ts#L206)) and the rows have no checking state ([PawDeployV2.tsx:131](./PawDeployV2.tsx#L131)), so existing resources show as "Not created" until it finishes.
   - When the search for a running deploy fails, it is only logged ([usePawDeployV2.ts:132-135](./usePawDeployV2.ts#L132-L135)), so a second deploy can be started without a hint that one may be running.
7. **Diagnostics and correlation ID**: no correlation ID exists: Deploy, Refresh and Recheck create none, and `deploy` and `refresh` accept none ([usePawDeployV2.ts:89-90](./usePawDeployV2.ts#L89-L90)). Reads on card load also need one, marked system-initiated. Log each failure with the card, operation, correlation ID and a sanitised error; the deploy code's logs attach the raw error ([usePawDeployV2.ts:133](./usePawDeployV2.ts#L133), [PawDeployV2.tsx:80](./PawDeployV2.tsx#L80), [110](./PawDeployV2.tsx#L110)).
8. **Panels don't open when they should** (reproduced)
   - Prerequisites here holds only the access check, yet starts closed and never opens by itself ([PawDeployV2.tsx:71](./PawDeployV2.tsx#L71)), so an access warning is hidden until the user opens it.
   - Results starts closed and never opens on `complete` ([PawDeployV2.tsx:72](./PawDeployV2.tsx#L72)).
9. **Read and change access are not separated**
   - `pawDeployAccess` is one request ([config.ts:118-131](./config.ts#L118-L131)), so the card can't tell "can't verify" from "can't deploy".
   - `permissions` publishes no token scopes ([usePawDeployV2.ts:248](./usePawDeployV2.ts#L248)), although the resource lookup uses `ARM_SCOPES` ([usePawDeployV2.ts:211](./usePawDeployV2.ts#L211)).
10. **Error isolation**: no error boundary around `Intro`, prerequisites, action content, Results or the entrypoint ([PawDeployV2.tsx:215-242](./PawDeployV2.tsx#L215-L242)); BaseCard covers only its ribbon and card info. [PrivateZeninstallerV2.tsx:28](../PrivateZeninstallerV2/PrivateZeninstallerV2.tsx#L28) has a card-local example.
11. **Hook contract and component structure**
    - The hook returns a nested `privateContext` ([usePawDeployV2.ts:260-269](./usePawDeployV2.ts#L260-L269)). It must return its fields directly, with `baseCardContext` and `appContext` at the top level, and components should take that as `privateContext`.
    - `UsePawDeployV2` is in [usePawDeployV2.ts:76-101](./usePawDeployV2.ts#L76-L101), not `types.ts`, and has no JSDoc.
    - The title is `PRIVAVD_PAW_TITLE` in [config.ts:26](./config.ts#L26), not `cardTitle` in `stateMachine.ts`.
    - Results is written inline in `CardContentMain` ([PawDeployV2.tsx:199-210](./PawDeployV2.tsx#L199-L210)) instead of a `ResultsPanel` component.
12. **Refresh reports only part of what it does**: the button's Done or Failed comes from the GitHub variables alone ([PawDeployV2.tsx:218](./PawDeployV2.tsx#L218)), so a failed deploy or resource read still shows "Done". It doesn't repeat the access check either ([PawDeployV2.tsx:226-232](./PawDeployV2.tsx#L226-L232)).
13. **No design record**: the folder has no README. The rules ask each card to document its lifecycle priority ([usePawDeployV2.ts:103-109](./usePawDeployV2.ts#L103-L109)) and what `complete` means.
14. **Tests**
    - Two tests assert behaviour the rules no longer allow, and change with gaps 1 and 10: Deploy held back by an access warning ([test/usePawDeployV2.test.tsx:129](./test/usePawDeployV2.test.tsx#L129)) and the two-key hook result ([112](./test/usePawDeployV2.test.tsx#L112)).
    - Missing: a failed report, resource and running-deploy read; `complete` during a recheck; an upstream recheck while deploying; deploying despite a warning; panel defaults; a render failure per section; correlation from click to request.
15. **Shared code**
    - Still shared: `useCardResourceAccessV2`, `AzureAccessCheck`, `useAzureTokenV2`, `useGithubVariablesV2` and [CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx).
    - Also shared: the terminal that starts the deploy ([useRemoteTerminal.ts](../../components/RemoteTerminal/useRemoteTerminal.ts)) and the API helpers [azureArm.ts](../../api/azureArm.ts) and [githubError.ts](../../api/githubError.ts).
    - `AzureAccessCheck` now has a folder of its own, but nothing listed here has a design document, and no recorded approval was found ([components review](../../components/components-quality-review.md)). Decide whether to approve them or copy what the card needs.

## Verification and roadmap

- **What `complete` proves:** after a successful last deploy, the card is complete from GitHub's report alone; Azure is checked only when the last deploy didn't succeed ([usePawDeployV2.ts:217-220](./usePawDeployV2.ts#L217-L220)). Decide whether a host pool deleted since should still count, or show the result as deployed but not verified.
- **Following a deploy:** the card doesn't check the GitHub run itself. It reads the deployment report every minute ([usePawDeployV2.ts:147](./usePawDeployV2.ts#L147)), so a run that ends without recording one, for example when the record step fails, stays Deploying for up to three hours ([usePawDeployV2.ts:25](./usePawDeployV2.ts#L25)). Follow the run by its ID, then read the report.
- **User-facing text:** gaps 1, 4 and 5 change wording, which needs the developer's approval first.

## Confirmed alignment

- After a failed deploy, a failed resource read can't complete the card ([usePawDeployV2.ts:216-218](./usePawDeployV2.ts#L216-L218)).
- `Intro` is passed as `blockedIntro`, only the entrypoint is exported, and `cardId` is in [stateMachine.ts:10](./stateMachine.ts#L10).
- The card publishes only its lifecycle, prerequisites and `partial` permissions ([usePawDeployV2.ts:242-254](./usePawDeployV2.ts#L242-L254)). It asks for no Entra consent.
- The report reader is in the card's folder ([api.ts](./api.ts)).
