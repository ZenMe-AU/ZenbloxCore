# PawImageV2 Quality Review

Reviewed 2026-12-29 at `48ac311c` against the [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) and [correlation ID decision](../../../../../Documentation/Decisions/correlation-id.md). The type check passes; 12 of the card's 18 tests pass and 6 fail, all from one cause (gap 1). Items marked **reproduced** were confirmed with a temporary test, not kept in the repository; the others by reading the code. Nothing was run against a live tenant.

## Confirmed gaps

1. **A region mismatch can't be cleared from the card** (reproduced)
   - On a mismatch, the card tells the user to delete the gallery group and "return here" ([PawImageV2.tsx:63-77](./PawImageV2.tsx#L63-L77)), but nothing there checks again. Refresh leaves the region out ([PawImageV2.tsx:125-131](./PawImageV2.tsx#L125-L131)), and "Retry check" shows only after a failed check ([PawImageV2.tsx:78-86](./PawImageV2.tsx#L78-L86)). Deploy stays disabled until the page is reloaded or the location changes.
   - AvdGalleryV2 reads its group's region again on Refresh ([AvdGalleryV2.tsx:128](../AvdGalleryV2/AvdGalleryV2.tsx#L128)); do the same here.
2. **The card can complete without an image** (reproduced)
   - A failed version lookup becomes `null`, the same as "no version yet" ([usePawImageV2.ts:155](./usePawImageV2.ts#L155)), and the version then has no Azure path to check ([config.ts:56](./config.ts#L56)). After a failed build with an earlier success, only the gallery's resource group is checked, so the card turns green and PawDeployV2 unlocks.
   - A lookup that finds no version has the same result. Require the image version, and treat a failed lookup as unknown.
3. **The region check blocks builds and undoes `complete`** (reproduced)
   - A failed check disables Deploy ([usePawImageV2.ts:194-195](./usePawImageV2.ts#L194-L195)), but users must be able to continue after a failed read.
   - It also sets the lifecycle to `error` ahead of `done` ([usePawImageV2.ts:158-164](./usePawImageV2.ts#L158-L164)), so a built image turns red and PawDeployV2 becomes blocked. The check matters only for the next build.
4. **Access checks block Deploy**
   - `deployAllowed` needs `access.status === "ready"` ([usePawImageV2.ts:194](./usePawImageV2.ts#L194)), so a gap, a failed check or a check that hasn't run disables the button. The rules make access checks advisory: users may deploy despite them.
   - Until the gallery and image names are saved, the check stays `idle` ([usePawImageV2.ts:151-154](./usePawImageV2.ts#L151-L154)) and shows nothing ([AzureAccessCheck.tsx:82-84](../../components/AzureAccessCheck.tsx#L82-L84)), so Deploy is disabled without a reason (reproduced).
   - Keep the guards for unsaved settings, a missing environment and a running build. They exist only on the button ([PrivAvdDeployCard.tsx:314](../../components/PrivAvdDeployCard.tsx#L314)): `deploy` itself checks just the target ([usePrivAvdDeployV2.ts:111-112](../../hooks/util/usePrivAvdDeployV2.ts#L111-L112)). Enforce them in the hook or reducer too.
5. **Rechecks undo `complete` and drop edits**
   - The lifecycle is `loading` while access or the region is being checked ([usePawImageV2.ts:158-159](./usePawImageV2.ts#L158-L159)). BaseCard then replaces the content with a spinner ([BaseCard.tsx:430](../../components/baseCard/BaseCard.tsx#L430)), so unsaved Prerequisites edits are lost (reproduced).
   - PawDeployV2 needs this card `complete`, so it becomes blocked and loses its GitHub target ([useGithubVariablesV2.ts:81](../../hooks/useGithubVariablesV2.ts#L81)). If a deploy is running, its browser terminal, which shows the Azure sign-in code, closes ([useRemoteTerminal.ts:144-146](../../components/RemoteTerminal/useRemoteTerminal.ts#L144-L146)). The GitHub run itself continues. A recheck in AvdGalleryV2 does the same to a build here (reproduced).
6. **Raw errors reach the UI and card info**
   - The failed region check's raw message goes into the header summary ([usePawImageV2.ts:177](./usePawImageV2.ts#L177)) and the alert ([PawImageV2.tsx:81](./PawImageV2.tsx#L81)), including Azure's response body (reproduced).
   - A failed report read puts its raw message ([usePrivAvdDeployV2.ts:107](../../hooks/util/usePrivAvdDeployV2.ts#L107)) in the summary ([usePawImageV2.ts:178](./usePawImageV2.ts#L178)) and under Deploy ([PrivAvdDeployCard.tsx:348](../../components/PrivAvdDeployCard.tsx#L348)).
   - `vmSizesError` holds the raw message ([usePawImageV2.ts:197](./usePawImageV2.ts#L197)), which card info displays.
   - The card passes no `formatCheckError` or `onCheckError` ([usePawImageV2.ts:151-154](./usePawImageV2.ts#L151-L154)), so a failed access check shows the shared text, which includes the raw details ([useAzureCardAccessV2.ts:50-53](../../hooks/util/useAzureCardAccessV2.ts#L50-L53)) or says "Ask an administrator" ([azureArm.ts:474-476](../../api/azureArm.ts#L474-L476)).
   - Carry a typed failure kind and build the text in the UI or one local formatter.
7. **Failed reads look like "not there"**
   - After a failed version lookup, the table shows the next build's name as if no image existed ([config.ts:55](./config.ts#L55)).
   - When the resource lookup fails, every resource shows as "Not created" with no message ([PrivAvdDeployCard.tsx:193-200](../../components/PrivAvdDeployCard.tsx#L193-L200)).
   - When the search for a running build fails, it is only logged ([usePrivAvdDeployV2.ts:84-87](../../hooks/util/usePrivAvdDeployV2.ts#L84-L87)), so a second build can be started without a hint that one may be running.
8. **Diagnostics and correlation ID**
   - The card logs nothing. Failed VM size, region and version lookups ([usePawImageV2.ts:84-90](./usePawImageV2.ts#L84-L90), [101-129](./usePawImageV2.ts#L101-L129), [143-149](./usePawImageV2.ts#L143-L149)) leave no diagnostic. Log each with the card, operation, correlation ID and a sanitised error.
   - No correlation ID anywhere: Deploy, Refresh, Recheck and "Retry check" create none, and `deploy` and `refresh` accept none ([usePrivAvdDeployV2.ts:45-46](../../hooks/util/usePrivAvdDeployV2.ts#L45-L46)). Lookups on card load also need one, marked system-initiated.
9. **Prerequisites stays closed when it matters** (reproduced)
   - It opens only for unsaved settings ([PrivAvdDeployCard.tsx:257](../../components/PrivAvdDeployCard.tsx#L257)), so an access warning stays hidden in a closed panel. Once toggled by hand, it never opens by itself again.
   - A region mismatch or error forces it closed ([PawImageV2.tsx:88](./PawImageV2.tsx#L88)), even when settings still need saving. Those alerts also sit outside the panel, although the rules place prerequisite errors in it.
10. **Read and change access are not separated**
    - `pawImageAccess` is one request ([config.ts:92-104](./config.ts#L92-L104)), so the card can't tell "can't verify" from "can't build".
    - `permissions` publishes no token scopes ([usePawImageV2.ts:189](./usePawImageV2.ts#L189)), although the card reads with `ARM_SCOPES` ([usePawImageV2.ts:107](./usePawImageV2.ts#L107)).
11. **Error isolation**: no error boundary around `Intro`, prerequisites, action content or the entrypoint ([PawImageV2.tsx:113-140](./PawImageV2.tsx#L113-L140)); BaseCard covers only its ribbon and card info. [PrivateZeninstallerV2.tsx:28](../PrivateZeninstallerV2/PrivateZeninstallerV2.tsx#L28) has a card-local example.
12. **Hook contract and card title**
    - The hook returns a nested `privateContext` ([usePawImageV2.ts:196-209](./usePawImageV2.ts#L196-L209)). It must return its fields directly, with `baseCardContext` and `appContext` at the top level, and components should take that as `privateContext`.
    - `UsePawImageV2` is in [usePawImageV2.ts:23-52](./usePawImageV2.ts#L23-L52), not `types.ts`, and has no JSDoc.
    - The title is `PRIVAVD_IMAGE_TITLE` in [config.ts:12](./config.ts#L12), not `cardTitle` in `stateMachine.ts`.
13. **Refresh reports only part of what it does**: the button's Done or Failed comes from the GitHub variables alone ([PawImageV2.tsx:117](./PawImageV2.tsx#L117)), so a failed deploy or resource read still shows "Done". It doesn't retry the VM sizes, the image version or the access check either ([PawImageV2.tsx:125-131](./PawImageV2.tsx#L125-L131)).
14. **Styling**: `Intro` sets `lineHeight` in `sx` ([PawImageV2.tsx:22](./PawImageV2.tsx#L22)); ESLint warns about it. Use a theme typography variant.
15. **No design record**: the folder has no README. The rules ask each card to document its lifecycle priority ([usePawImageV2.ts:55-60](./usePawImageV2.ts#L55-L60)) and what `complete` means.
16. **Tests**
    - Only "blocks the image build and links to paw_gallery when its location differs" ([test/usePawImageV2.test.tsx:160](./test/usePawImageV2.test.tsx#L160)) really fails: it looks for a Recheck button that no longer exists ([191](./test/usePawImageV2.test.tsx#L191)), which is gap 1. It then never unmounts, and its leftover page breaks the five after it that look up `#variable-TF_VAR_BUILD_VM_SIZE`; each of those passes when run alone. Clean up in `afterEach` so one failure stays one.
    - Three tests assert behaviour the rules no longer allow, and change with gaps 4 and 12: Deploy waiting for the access check ([148](./test/usePawImageV2.test.tsx#L148), [222](./test/usePawImageV2.test.tsx#L222)) and the two-key hook result ([131](./test/usePawImageV2.test.tsx#L131)).
    - Missing: a failed region, version and resource read; `complete` during a recheck; building despite a warning; panel defaults; a render failure per section; correlation from click to request.
17. **Shared code**
    - Shared with AvdGalleryV2 and PawDeployV2: `PrivAvdDeployContent` ([PrivAvdDeployCard.tsx:151](../../components/PrivAvdDeployCard.tsx#L151)), and `usePrivAvdDeployV2` and `usePrivAvdDone` ([usePrivAvdDeployV2.ts:66](../../hooks/util/usePrivAvdDeployV2.ts#L66), [212](../../hooks/util/usePrivAvdDeployV2.ts#L212)). Shared more widely: `useCardResourceAccessV2`, `AzureAccessCheck`, `useAzureTokenV2` and `useGithubVariablesV2`.
    - All are loose files with no design document in a folder of their own, and no recorded approval was found. `PrivAvdDeployContent` has no tests of its own. Gaps 4 and 6 to 9 are partly in this code, so decide whether to approve it or give each card its own copy before fixing them.
    - The resource lookup's cache key has no account or tenant ([usePrivAvdDeployV2.ts:174](../../hooks/util/usePrivAvdDeployV2.ts#L174)), so a result can carry over to another sign-in.

## Verification and roadmap

- **Region mismatch:** this card blocks the build and says to delete the group. AvdGalleryV2 only warns, and says to change Location to keep the gallery ([AvdGalleryV2.tsx:71](../AvdGalleryV2/AvdGalleryV2.tsx#L71)). Decide which advice is right, and whether a confirmed mismatch should block or warn.
- **What `complete` proves:** after a successful last build, the card is complete from GitHub's report alone; Azure is checked only when the last build didn't succeed ([usePrivAvdDeployV2.ts:211-219](../../hooks/util/usePrivAvdDeployV2.ts#L211-L219)). Decide whether an image deleted since should still count, or show the result as built but not verified.
- **User-facing text:** gaps 1, 3, 4, 6 and 7 change wording, which needs the developer's approval first.

## Confirmed alignment

- `Intro` is passed as `blockedIntro`, only the entrypoint is exported, and `cardId` is in [stateMachine.ts:10](./stateMachine.ts#L10). No Results panel is needed: the build saves no variables beyond its settings.
- The card publishes only its lifecycle, prerequisites and `partial` permissions ([usePawImageV2.ts:183-190](./usePawImageV2.ts#L183-L190)). It asks for no Entra consent.
- Lookup keys include the account, tenant, subscription and names, so another scope doesn't reuse them ([usePawImageV2.ts:85](./usePawImageV2.ts#L85), [102](./usePawImageV2.ts#L102), [144](./usePawImageV2.ts#L144)).
- When the VM size list can't load, the size can still be typed, with friendly text ([PawImageV2.tsx:51](./PawImageV2.tsx#L51)).
- Azure helpers are in the card's folder ([azure.ts](./azure.ts), [api.ts](./api.ts)); the VM size filter has a test ([test/azure.test.ts](./test/azure.test.ts)).
