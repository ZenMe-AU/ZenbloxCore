# PawImageV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Reviewed 2026-12-29 against the [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) and [correlation ID decision](../../../../../Documentation/Decisions/correlation-id.md). The type check passes; 30 of the card's 36 tests pass and 6 fail, all from one cause (gap 1). Items marked **reproduced** were confirmed with a temporary test, not kept in the repository; the others by reading the code. Nothing was run against a live tenant. Updated 2026-12-30 at `4d5d2416`, after the shared PrivAVD deploy code was merged into this card's hook and component and the shared components moved to their own folders: links, test results and the gaps this affects.

## Confirmed gaps

**Card-chaining gate**
   - This card already starts in `loading`, but `deriveLifecycle(unmet, ...)` treats the shared `unmet` result as immediately blocked/settled and mixes prerequisite waiting with its own loading/recheck work.
   - Migrate to `cardPrereqIds`, `unmetCardPrerequisites`, `cardPrereqData`, `pendingCardPrereqIds` and `actualUnmetCardPrereqIds` atomically. Action-level names, if used locally, become `actionPrereqDefs`, `ActionPrereqDefinition`, `actionPrereqAssessment`, `ActionPrereqAssessment`, and `assessActionPrereqs`; keep card and action scopes distinct. Leave no old identifiers in this card.
   - Apply the shared pending gate before card-specific region/version/access resolution: unregistered or loading PAW Gallery keeps PAW Image loading; settled incomplete Gallery makes it blocked. Force-unlock may override only the settled card prerequisite.
   - Card-local tasks: use the pending gate in `deriveLifecycle`; keep card-local complete/build checks behind it; publish first registration as loading. Update the region test and add loading/prerequisite matrix coverage, force-unlock pending/settled tests and clearing after the lifecycle leaves `blocked`, and cleanup for stale page state.
2. **A region mismatch can't be cleared from the card** (reproduced)
   - On a mismatch, the card tells the user to delete the gallery group and "return here" ([PawImageV2.tsx:149-163](./PawImageV2.tsx#L149-L163)), but nothing there checks again. Refresh leaves the region out ([PawImageV2.tsx:281-287](./PawImageV2.tsx#L281-L287)), and "Retry check" shows only after a failed check ([PawImageV2.tsx:164-172](./PawImageV2.tsx#L164-L172)). Deploy stays disabled until the page is reloaded or the location changes.
   - AvdGalleryV2 reads its group's region again on Refresh ([AvdGalleryV2.tsx:300](../AvdGalleryV2/AvdGalleryV2.tsx#L300)); do the same here.
2. **The card can complete without an image** (reproduced)
   - A failed version lookup becomes `null`, the same as "no version yet" ([usePawImageV2.ts:280](./usePawImageV2.ts#L280)), and the version then has no Azure path to check ([config.ts:72](./config.ts#L72)). After a failed build with an earlier success, only the gallery's resource group is checked, so the card turns green and PawDeployV2 unlocks.
   - A lookup that finds no version has the same result. Require the image version, and treat a failed lookup as unknown.
3. **The region check blocks builds and undoes `complete`** (reproduced)
   - A failed check disables Deploy ([usePawImageV2.ts:342-343](./usePawImageV2.ts#L342-L343)), but users must be able to continue after a failed read.
   - It also sets the lifecycle to `error` ahead of `done` ([usePawImageV2.ts:301-307](./usePawImageV2.ts#L301-L307)), so a built image turns red and PawDeployV2 becomes blocked. The check matters only for the next build.
4. **Access checks block Deploy**
   - `deployAllowed` needs `access.status === "ready"` ([usePawImageV2.ts:342](./usePawImageV2.ts#L342)), so a gap, a failed check or a check that hasn't run disables the button. The rules make access checks advisory: users may deploy despite them.
   - Until the gallery and image names are saved, the check stays `idle` ([usePawImageV2.ts:276-279](./usePawImageV2.ts#L276-L279)) and shows nothing ([AzureAccessCheck.tsx:82-84](../../components/AzureAccessCheck/AzureAccessCheck.tsx#L82-L84)), so Deploy is disabled without a reason (reproduced).
   - Keep the guards for unsaved settings, a missing environment and a running build. They exist only on the button ([PawImageV2.tsx:209](./PawImageV2.tsx#L209)): `deploy` itself checks just the target ([usePawImageV2.ts:173-174](./usePawImageV2.ts#L173-L174)). Enforce them in the hook or reducer too.
5. **Rechecks undo `complete` and drop edits**
   - The lifecycle is `loading` while access or the region is being checked ([usePawImageV2.ts:301-302](./usePawImageV2.ts#L301-L302)). BaseCard then replaces the content with a spinner ([BaseCard.tsx:430](../../components/baseCard/BaseCard.tsx#L430)), so unsaved Prerequisites edits are lost (reproduced).
   - PawDeployV2 needs this card `complete`, so it becomes blocked and loses its GitHub target ([useGithubVariablesV2.ts:81](../../hooks/useGithubVariablesV2.ts#L81)). If a deploy is running, its browser terminal, which shows the Azure sign-in code, closes ([useRemoteTerminal.ts:144-146](../../components/RemoteTerminal/useRemoteTerminal.ts#L144-L146)). The GitHub run itself continues. A recheck in AvdGalleryV2 does the same to a build here (reproduced).
   - When a build fails or is cancelled, the card goes from Deploying to `loading` and back while it looks the resources up again ([usePawImageV2.ts:298](./usePawImageV2.ts#L298)), so its content disappears for a moment and unsaved edits are lost. Keep the content in place until the lookup is done. Found by reading the code.
6. **Raw errors reach the UI and card info**
   - The failed region check's raw message goes into the header summary ([usePawImageV2.ts:325](./usePawImageV2.ts#L325)) and the alert ([PawImageV2.tsx:167](./PawImageV2.tsx#L167)), including Azure's response body (reproduced).
   - A failed report read puts its raw message ([usePawImageV2.ts:170](./usePawImageV2.ts#L170)) in the summary ([usePawImageV2.ts:326](./usePawImageV2.ts#L326)) and under Deploy ([PawImageV2.tsx:229](./PawImageV2.tsx#L229)).
   - `vmSizesError` holds the raw message ([usePawImageV2.ts:348](./usePawImageV2.ts#L348)), which card info displays.
   - The card passes no `formatCheckError` or `onCheckError` ([usePawImageV2.ts:276-279](./usePawImageV2.ts#L276-L279)), so a failed access check shows the shared text, which includes the raw details ([useAzureCardAccessV2.ts:50-53](../../hooks/util/useAzureCardAccessV2.ts#L50-L53)) or says "Ask an administrator" ([azureArm.ts:474-476](../../api/azureArm.ts#L474-L476)).
   - Carry a typed failure kind and build the text in the UI or one local formatter.
7. **Failed reads look like "not there"**
   - After a failed version lookup, the table shows the next build's name as if no image existed ([config.ts:71](./config.ts#L71)).
   - When the resource lookup fails, every resource shows as "Not created" with no message ([usePawImageV2.ts:346](./usePawImageV2.ts#L346)).
   - The resource lookup starts over after each build ([usePawImageV2.ts:285](./usePawImageV2.ts#L285)) and the rows have no checking state ([PawImageV2.tsx:124](./PawImageV2.tsx#L124)), so existing resources show as "Not created" until it finishes.
   - When the search for a running build fails, it is only logged ([usePawImageV2.ts:147-150](./usePawImageV2.ts#L147-L150)), so a second build can be started without a hint that one may be running.
8. **Diagnostics and correlation ID**
   - Failed VM size, region and version lookups ([usePawImageV2.ts:209-215](./usePawImageV2.ts#L209-L215), [226-254](./usePawImageV2.ts#L226-L254), [268-274](./usePawImageV2.ts#L268-L274)) leave no diagnostic. Log each with the card, operation, correlation ID and a sanitised error; the deploy code's logs attach the raw error ([usePawImageV2.ts:148](./usePawImageV2.ts#L148), [PawImageV2.tsx:97](./PawImageV2.tsx#L97)).
   - No correlation ID anywhere: Deploy, Refresh, Recheck and "Retry check" create none, and `deploy` and `refresh` accept none ([usePawImageV2.ts:88-89](./usePawImageV2.ts#L88-L89)). Lookups on card load also need one, marked system-initiated.
9. **Prerequisites stays closed when it matters** (reproduced)
   - It opens only for unsaved settings ([PawImageV2.tsx:132](./PawImageV2.tsx#L132)), so an access warning stays hidden in a closed panel. Once toggled by hand, it never opens by itself again.
   - A region mismatch or error forces it closed (same line), even when settings still need saving. Those alerts also sit outside the panel, although the rules place prerequisite errors in it.
10. **Read and change access are not separated**
    - `pawImageAccess` is one request ([config.ts:108-120](./config.ts#L108-L120)), so the card can't tell "can't verify" from "can't build".
    - `permissions` publishes no token scopes ([usePawImageV2.ts:337](./usePawImageV2.ts#L337)), although the card reads with `ARM_SCOPES` ([usePawImageV2.ts:232](./usePawImageV2.ts#L232)).
11. **Error isolation**: no error boundary around `Intro`, prerequisites, action content or the entrypoint ([PawImageV2.tsx:270-297](./PawImageV2.tsx#L270-L297)); BaseCard covers only its ribbon and card info. [PrivateZeninstallerV2.tsx:28](../PrivateZeninstallerV2/PrivateZeninstallerV2.tsx#L28) has a card-local example.
12. **Hook contract and card title**
    - The hook returns a nested `privateContext` ([usePawImageV2.ts:344-360](./usePawImageV2.ts#L344-L360)). It must return its fields directly, with `baseCardContext` and `appContext` at the top level, and components should take that as `privateContext`.
    - `UsePawImageV2` is in [usePawImageV2.ts:75-115](./usePawImageV2.ts#L75-L115), not `types.ts`, and has no JSDoc.
    - The title is `PRIVAVD_IMAGE_TITLE` in [config.ts:32](./config.ts#L32), not `cardTitle` in `stateMachine.ts`.
13. **Refresh reports only part of what it does**: the button's Done or Failed comes from the GitHub variables alone ([PawImageV2.tsx:273](./PawImageV2.tsx#L273)), so a failed deploy or resource read still shows "Done". It doesn't retry the VM sizes, the image version or the access check either ([PawImageV2.tsx:281-287](./PawImageV2.tsx#L281-L287)).
14. **No design record**: the folder has no README. The rules ask each card to document its lifecycle priority ([usePawImageV2.ts:118-123](./usePawImageV2.ts#L118-L123)) and what `complete` means.
15. **Tests**
    - Only "blocks the image build and links to paw_gallery when its location differs" ([test/usePawImageV2.test.tsx:177](./test/usePawImageV2.test.tsx#L177)) really fails: it looks for a Recheck button that no longer exists ([208](./test/usePawImageV2.test.tsx#L208)), which is gap 1. It then never unmounts, and its leftover page breaks the five after it that look up `#variable-TF_VAR_BUILD_VM_SIZE`; each of those passes when run alone. Clean up in `afterEach` so one failure stays one.
    - Three tests assert behaviour the rules no longer allow, and change with gaps 4 and 12: Deploy waiting for the access check ([165](./test/usePawImageV2.test.tsx#L165), [239](./test/usePawImageV2.test.tsx#L239)) and the two-key hook result ([148](./test/usePawImageV2.test.tsx#L148)).
    - Missing: a failed region, version and resource read; `complete` during a recheck; building despite a warning; panel defaults; a render failure per section; correlation from click to request.
16. **Shared code**
    - Still shared: `useCardResourceAccessV2`, `AzureAccessCheck`, `useAzureTokenV2`, `useGithubVariablesV2` and [CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx).
    - Also shared: the terminal that starts the deploy ([useRemoteTerminal.ts](../../components/RemoteTerminal/useRemoteTerminal.ts)) and the API helpers [azureArm.ts](../../api/azureArm.ts), [azureFetch.ts](../../api/azureFetch.ts) and [githubError.ts](../../api/githubError.ts).
    - `AzureAccessCheck` now has a folder of its own, but nothing listed here has a design document, and no recorded approval was found ([components review](../../components/components-quality-review.md)). Decide whether to approve them or copy what the card needs.

## Verification and roadmap

- **Region mismatch:** this card blocks the build and says to delete the group. AvdGalleryV2 only warns, and says to change Location to keep the gallery ([AvdGalleryV2.tsx:205](../AvdGalleryV2/AvdGalleryV2.tsx#L205)). Decide which advice is right, and whether a confirmed mismatch should block or warn.
- **What `complete` proves:** after a successful last build, the card is complete from GitHub's report alone; Azure is checked only when the last build didn't succeed ([usePawImageV2.ts:296-299](./usePawImageV2.ts#L296-L299)). Decide whether an image deleted since should still count, or show the result as built but not verified.
- **Following a build:** the card doesn't check the GitHub run itself. It reads the deployment report every minute ([usePawImageV2.ts:162](./usePawImageV2.ts#L162)), so a run that ends without recording one, for example when the record step fails, stays Deploying for up to three hours ([usePawImageV2.ts:27](./usePawImageV2.ts#L27)). Follow the run by its ID, then read the report.
- **User-facing text:** gaps 1, 3, 4, 6 and 7 change wording, which needs the developer's approval first.

## Confirmed alignment

- `Intro` is passed as `blockedIntro`, only the entrypoint is exported, and `cardId` is in [stateMachine.ts:10](./stateMachine.ts#L10). No Results panel is needed: the build saves no variables beyond its settings.
- The card publishes only its lifecycle, prerequisites and `partial` permissions ([usePawImageV2.ts:331-338](./usePawImageV2.ts#L331-L338)). It asks for no Entra consent.
- Lookup keys include the account, tenant, subscription and names, so another scope doesn't reuse them ([usePawImageV2.ts:210](./usePawImageV2.ts#L210), [227](./usePawImageV2.ts#L227), [269](./usePawImageV2.ts#L269)).
- When the VM size list can't load, the size can still be typed, with friendly text ([PawImageV2.tsx:73](./PawImageV2.tsx#L73)).
- Azure helpers are in the card's folder ([azure.ts](./azure.ts), [api.ts](./api.ts)); the VM size filter has a test ([test/azure.test.ts](./test/azure.test.ts)).
- Prerequisites and the header show the card's own names for its settings ([PawImageV2.tsx:181](./PawImageV2.tsx#L181), [usePawImageV2.ts:300](./usePawImageV2.ts#L300)); the saved GitHub variable names are unchanged.
