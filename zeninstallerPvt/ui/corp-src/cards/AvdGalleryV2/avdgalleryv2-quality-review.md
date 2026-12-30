# AvdGalleryV2 Quality Review

Reviewed 2026-12-29 against the [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) and [correlation ID decision](../../../../../Documentation/Decisions/correlation-id.md). The card's 43 tests and the type check pass. Items marked **reproduced** were confirmed with a temporary test, not kept in the repository; the others by reading the code. Nothing was run against a live tenant. Updated 2026-12-30 at `4d5d2416`, after the shared PrivAVD deploy code was merged into this card's hook and component and the shared components moved to their own folders: links, test results and the gaps this affects.

## Confirmed gaps

1. **Access checks block Deploy**
   - `deployAllowed` needs `access.status === "ready"` ([useAvdGalleryV2.ts:361](./useAvdGalleryV2.ts#L361)), so a gap, a failed check or a check that hasn't run disables the button ([AvdGalleryV2.tsx:212](./AvdGalleryV2.tsx#L212)). The rules make access checks advisory: users may deploy despite them.
   - Until the Terraform state names are saved, the check stays `idle` ([useAvdGalleryV2.ts:236-237](./useAvdGalleryV2.ts#L236-L237)) and shows nothing ([AzureAccessCheck.tsx:82-84](../../components/AzureAccessCheck/AzureAccessCheck.tsx#L82-L84)), so Deploy is disabled without a reason.
   - Keep the guards for unsaved settings, a missing environment and a running deploy. They exist only on the button: `deploy` itself checks just the target ([useAvdGalleryV2.ts:201-202](./useAvdGalleryV2.ts#L201-L202)). Enforce them in the hook or reducer too.
2. **A failed read hides the "gallery will be recreated" warning** (reproduced)
   - When the gallery group's region can't be read, the query logs and returns `null` ([useAvdGalleryV2.ts:299-302](./useAvdGalleryV2.ts#L299-L302)), the same as "no group yet". The mismatch warning ([AvdGalleryV2.tsx:204-206](./AvdGalleryV2.tsx#L204-L206)) then doesn't show, Deploy stays enabled, and nothing says the region is unknown. That warning is what tells users Deploy would try to delete the gallery.
   - Keep the failure, and show the region as unknown.
3. **Rechecks undo `complete` and drop edits** (reproduced)
   - The lifecycle is `loading` while access is `checking` ([useAvdGalleryV2.ts:313](./useAvdGalleryV2.ts#L313)), so Recheck on a deployed gallery publishes `loading`. Verified completion must not depend on change access.
   - PawImageV2 and PawDeployV2 need this card `complete`, so both become blocked and lose their GitHub target ([useGithubVariablesV2.ts:81](../../hooks/useGithubVariablesV2.ts#L81)). If one is running, its browser terminal, which shows the Azure sign-in code, closes ([useRemoteTerminal.ts:144-146](../../components/RemoteTerminal/useRemoteTerminal.ts#L144-L146)). The GitHub run itself continues.
   - BaseCard replaces the content with a spinner while `loading` ([BaseCard.tsx:430](../../components/baseCard/BaseCard.tsx#L430)), so unsaved Prerequisites edits are lost.
   - When a deploy fails or is cancelled, the card goes from Deploying to `loading` and back while it looks the resources up again ([useAvdGalleryV2.ts:284](./useAvdGalleryV2.ts#L284)), so its content disappears for a moment and unsaved edits are lost. Keep the content in place until the lookup is done.
4. **Raw errors reach the UI and card info**
   - A failed report read puts its raw message ([useAvdGalleryV2.ts:198](./useAvdGalleryV2.ts#L198)) in the header summary ([useAvdGalleryV2.ts:341](./useAvdGalleryV2.ts#L341)) and under Deploy ([AvdGalleryV2.tsx:232](./AvdGalleryV2.tsx#L232)).
   - `locationsError` holds the raw message ([useAvdGalleryV2.ts:370](./useAvdGalleryV2.ts#L370)), which card info displays (reproduced). The UI only needs to know that the list failed.
   - The card passes no `formatCheckError` or `onCheckError` ([useAvdGalleryV2.ts:237](./useAvdGalleryV2.ts#L237)), so a failed access check shows the shared text, which includes the raw details ([useAzureCardAccessV2.ts:50-53](../../hooks/util/useAzureCardAccessV2.ts#L50-L53)) or says "Ask an administrator" ([azureArm.ts:474-476](../../api/azureArm.ts#L474-L476)).
   - Carry a typed failure kind and build the text in the UI or one local formatter.
5. **Failed reads look like "not there"**
   - When the resource lookup fails, every resource shows as "Not created" with no message ([useAvdGalleryV2.ts:368](./useAvdGalleryV2.ts#L368)).
   - The resource lookup starts over after each deploy ([useAvdGalleryV2.ts:271](./useAvdGalleryV2.ts#L271)) and the rows have no checking state ([AvdGalleryV2.tsx:147](./AvdGalleryV2.tsx#L147)), so existing resources show as "Not created" until it finishes.
   - When the search for a running deploy fails, it is only logged ([useAvdGalleryV2.ts:175-178](./useAvdGalleryV2.ts#L175-L178)), so a second deploy can be started without a hint that one may be running.
6. **Diagnostics and correlation ID**
   - A failed region list is not logged at all (reproduced): only the per-service lookups inside it have a `catch` ([useAvdGalleryV2.ts:244-253](./useAvdGalleryV2.ts#L244-L253)).
   - The other lookups log the caught error as is ([useAvdGalleryV2.ts:248](./useAvdGalleryV2.ts#L248), [261](./useAvdGalleryV2.ts#L261), [300](./useAvdGalleryV2.ts#L300)). An Azure error's message includes the response body ([azureFetch.ts:58](../../api/azureFetch.ts#L58)), so attach a sanitised copy. The same goes for the deploy code's logs ([useAvdGalleryV2.ts:176](./useAvdGalleryV2.ts#L176), [AvdGalleryV2.tsx:96](./AvdGalleryV2.tsx#L96), [126](./AvdGalleryV2.tsx#L126)).
   - No correlation ID anywhere: Deploy, Refresh and Recheck create none, and `deploy` and `refresh` accept none ([useAvdGalleryV2.ts:108-109](./useAvdGalleryV2.ts#L108-L109)). Lookups on card load also need one, marked system-initiated.
7. **Panels don't open when they should** (reproduced)
   - Prerequisites opens only for unsaved settings ([AvdGalleryV2.tsx:155](./AvdGalleryV2.tsx#L155)), so an access warning stays hidden in a closed panel. Once toggled by hand, it never opens by itself again.
   - Results starts closed and never opens on `complete` ([AvdGalleryV2.tsx:88](./AvdGalleryV2.tsx#L88)).
8. **Read and change access are not separated**
   - `avdGalleryAccess` is one request of read, write and delete actions ([config.ts:86-110](./config.ts#L86-L110)), so the card can't tell "can't verify" from "can't deploy".
   - `permissions` publishes only the `User.Read` token scope ([useAvdGalleryV2.ts:353](./useAvdGalleryV2.ts#L353)), although the card also reads with `ARM_SCOPES` ([useAvdGalleryV2.ts:276](./useAvdGalleryV2.ts#L276)).
9. **Error isolation**: no error boundary around `Intro`, prerequisites, action content, Results or the entrypoint ([AvdGalleryV2.tsx:285-313](./AvdGalleryV2.tsx#L285-L313)); BaseCard covers only its ribbon and card info. [PrivateZeninstallerV2.tsx:28](../PrivateZeninstallerV2/PrivateZeninstallerV2.tsx#L28) has a card-local example.
10. **Hook contract and component structure**
    - The hook returns a nested `privateContext` ([useAvdGalleryV2.ts:362-374](./useAvdGalleryV2.ts#L362-L374)). It must return its fields directly, with `baseCardContext` and `appContext` at the top level, and components should take that as `privateContext`.
    - `UseAvdGalleryV2` is in [useAvdGalleryV2.ts:95-126](./useAvdGalleryV2.ts#L95-L126), not `types.ts`, and has no JSDoc.
    - The title is `AVD_GALLERY_V2_TITLE` in [config.ts:77](./config.ts#L77), not `cardTitle` in `stateMachine.ts`.
    - Results is written inline in `CardContentMain` ([AvdGalleryV2.tsx:269-280](./AvdGalleryV2.tsx#L269-L280)) instead of a `ResultsPanel` component.
11. **Refresh reports only part of what it does**
    - The button's Done or Failed comes from the GitHub variables alone ([AvdGalleryV2.tsx:288](./AvdGalleryV2.tsx#L288)); a failed deploy, resource or region read still shows "Done".
    - It doesn't retry the region list, the country lookup or the access check ([AvdGalleryV2.tsx:296-303](./AvdGalleryV2.tsx#L296-L303)). After a failed region list, only a reload tries again.
12. **No design record**: the folder has no README. The rules ask each card to document its lifecycle priority ([useAvdGalleryV2.ts:145-151](./useAvdGalleryV2.ts#L145-L151)) and what `complete` means.
13. **Tests**
    - Two tests assert behaviour the rules no longer allow, and change with gaps 1 and 10: Deploy held back by an access warning ([test/useAvdGalleryV2.test.tsx:390](./test/useAvdGalleryV2.test.tsx#L390)) and the two-key hook result ([163](./test/useAvdGalleryV2.test.tsx#L163)). "shows loading while the Azure access check runs" ([362](./test/useAvdGalleryV2.test.tsx#L362)) changes with gap 3.
    - Missing: a failed read of the group, the region list and the resources; `complete` during an access recheck; deploying despite a warning; panel defaults; a render failure per section; correlation from click to request.
14. **Shared code**
    - Still shared: `useCardResourceAccessV2`, `AzureAccessCheck`, `useAzureTokenV2`, `useGithubVariablesV2` and [CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx).
    - Also shared: the terminal that starts the deploy ([useRemoteTerminal.ts](../../components/RemoteTerminal/useRemoteTerminal.ts)) and the API helpers [azureArm.ts](../../api/azureArm.ts), [azureFetch.ts](../../api/azureFetch.ts) and [githubError.ts](../../api/githubError.ts).
    - `AzureAccessCheck` now has a folder of its own, but nothing listed here has a design document, and no recorded approval was found ([components review](../../components/components-quality-review.md)). Decide whether to approve them or copy what the card needs.

## Verification and roadmap

- **What `complete` proves:** after a successful last deploy, the card is complete from GitHub's report alone; Azure is checked only when the last deploy didn't succeed ([useAvdGalleryV2.ts:282-285](./useAvdGalleryV2.ts#L282-L285)). Decide whether a gallery deleted since should still count, or show the result as deployed but not verified.
- **Following a deploy:** the card doesn't check the GitHub run itself. It reads the deployment report every minute ([useAvdGalleryV2.ts:190](./useAvdGalleryV2.ts#L190)), so a run that ends without recording one, for example when the record step fails, stays Deploying for up to three hours ([useAvdGalleryV2.ts:37](./useAvdGalleryV2.ts#L37)). Follow the run by its ID, then read the report.
- **User-facing text:** gaps 1, 2, 4 and 5 change wording, which needs the developer's approval first.

## Confirmed alignment

- An existing group in another region is a warning, not a block, and Refresh reads it again ([AvdGalleryV2.tsx:300](./AvdGalleryV2.tsx#L300)).
- After a failed deploy, a failed resource read can't complete the card ([useAvdGalleryV2.ts:281-283](./useAvdGalleryV2.ts#L281-L283)).
- `Intro` is passed as `blockedIntro`, only the entrypoint is exported, styling uses theme tokens, and `cardId` is in [stateMachine.ts:16](./stateMachine.ts#L16).
- The card publishes only its lifecycle, prerequisites and `partial` permissions ([useAvdGalleryV2.ts:347-356](./useAvdGalleryV2.ts#L347-L356)).
- Location and API helpers are in the card's folder, with tests ([test/location.test.ts](./test/location.test.ts), [test/api.test.ts](./test/api.test.ts)).
- Prerequisites and the header show the card's own names for its settings ([AvdGalleryV2.tsx:180](./AvdGalleryV2.tsx#L180), [useAvdGalleryV2.ts:286](./useAvdGalleryV2.ts#L286)); the saved GitHub variable names are unchanged.
