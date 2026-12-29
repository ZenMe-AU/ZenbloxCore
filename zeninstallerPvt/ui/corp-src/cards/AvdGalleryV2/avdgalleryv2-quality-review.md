# AvdGalleryV2 Quality Review

Reviewed 2026-12-29 at `48ac311c` against the [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) and [correlation ID decision](../../../../../Documentation/Decisions/correlation-id.md). The card's 25 tests and the type check pass; ESLint reports one error (gap 12). Items marked **reproduced** were confirmed with a temporary test, not kept in the repository; the others by reading the code. Nothing was run against a live tenant.

## Confirmed gaps

1. **Access checks block Deploy**
   - `deployAllowed` needs `access.status === "ready"` ([useAvdGalleryV2.ts:203](./useAvdGalleryV2.ts#L203)), so a gap, a failed check or a check that hasn't run disables the button ([PrivAvdDeployCard.tsx:314](../../components/PrivAvdDeployCard.tsx#L314)). The rules make access checks advisory: users may deploy despite them.
   - Until the Terraform state names are saved, the check stays `idle` ([useAvdGalleryV2.ts:101-102](./useAvdGalleryV2.ts#L101-L102)) and shows nothing ([AzureAccessCheck.tsx:82-84](../../components/AzureAccessCheck.tsx#L82-L84)), so Deploy is disabled without a reason.
   - Keep the guards for unsaved settings, a missing environment and a running deploy. They exist only on the button: `deploy` itself checks just the target ([usePrivAvdDeployV2.ts:111-112](../../hooks/util/usePrivAvdDeployV2.ts#L111-L112)). Enforce them in the hook or reducer too.
2. **A failed read hides the "gallery will be recreated" warning** (reproduced)
   - When the gallery group's region can't be read, the query logs and returns `null` ([useAvdGalleryV2.ts:146-149](./useAvdGalleryV2.ts#L146-L149)), the same as "no group yet". The mismatch warning ([AvdGalleryV2.tsx:70-72](./AvdGalleryV2.tsx#L70-L72)) then doesn't show, Deploy stays enabled, and nothing says the region is unknown. That warning is what tells users Deploy would try to delete the gallery.
   - Keep the failure, and show the region as unknown.
3. **Rechecking access undoes `complete`** (reproduced)
   - The lifecycle is `loading` while access is `checking` ([useAvdGalleryV2.ts:160](./useAvdGalleryV2.ts#L160)), so Recheck on a deployed gallery publishes `loading`. Verified completion must not depend on change access.
   - PawImageV2 and PawDeployV2 need this card `complete`, so both become blocked and lose their GitHub target ([useGithubVariablesV2.ts:81](../../hooks/useGithubVariablesV2.ts#L81)). If one is running, its browser terminal, which shows the Azure sign-in code, closes ([useRemoteTerminal.ts:144-146](../../components/RemoteTerminal/useRemoteTerminal.ts#L144-L146)). The GitHub run itself continues.
   - BaseCard replaces the content with a spinner while `loading` ([BaseCard.tsx:430](../../components/baseCard/BaseCard.tsx#L430)), so unsaved Prerequisites edits are lost.
4. **Raw errors reach the UI and card info**
   - A failed report read puts its raw message ([usePrivAvdDeployV2.ts:107](../../hooks/util/usePrivAvdDeployV2.ts#L107)) in the header summary ([useAvdGalleryV2.ts:183](./useAvdGalleryV2.ts#L183)) and under Deploy ([PrivAvdDeployCard.tsx:348](../../components/PrivAvdDeployCard.tsx#L348)).
   - `locationsError` holds the raw message ([useAvdGalleryV2.ts:209](./useAvdGalleryV2.ts#L209)), which card info displays (reproduced). The UI only needs to know that the list failed.
   - The card passes no `formatCheckError` or `onCheckError` ([useAvdGalleryV2.ts:102](./useAvdGalleryV2.ts#L102)), so a failed access check shows the shared text, which includes the raw details ([useAzureCardAccessV2.ts:50-53](../../hooks/util/useAzureCardAccessV2.ts#L50-L53)) or says "Ask an administrator" ([azureArm.ts:474-476](../../api/azureArm.ts#L474-L476)).
   - Carry a typed failure kind and build the text in the UI or one local formatter.
5. **Failed reads look like "not there"**
   - When the resource lookup fails, every resource shows as "Not created" with no message ([PrivAvdDeployCard.tsx:193-200](../../components/PrivAvdDeployCard.tsx#L193-L200)).
   - When the search for a running deploy fails, it is only logged ([usePrivAvdDeployV2.ts:84-87](../../hooks/util/usePrivAvdDeployV2.ts#L84-L87)), so a second deploy can be started without a hint that one may be running.
6. **Diagnostics and correlation ID**
   - A failed region list is not logged at all (reproduced): only the per-service lookups inside it have a `catch` ([useAvdGalleryV2.ts:109-118](./useAvdGalleryV2.ts#L109-L118)).
   - The other lookups log the caught error as is ([useAvdGalleryV2.ts:113](./useAvdGalleryV2.ts#L113), [126](./useAvdGalleryV2.ts#L126), [147](./useAvdGalleryV2.ts#L147)). An Azure error's message includes the response body ([azureFetch.ts:58](../../api/azureFetch.ts#L58)), so attach a sanitised copy.
   - No correlation ID anywhere: Deploy, Refresh and Recheck create none, and `deploy` and `refresh` accept none ([usePrivAvdDeployV2.ts:45-46](../../hooks/util/usePrivAvdDeployV2.ts#L45-L46)). Lookups on card load also need one, marked system-initiated.
7. **Panels don't open when they should** (reproduced)
   - Prerequisites opens only for unsaved settings ([PrivAvdDeployCard.tsx:257](../../components/PrivAvdDeployCard.tsx#L257)), so an access warning stays hidden in a closed panel. Once toggled by hand, it never opens by itself again.
   - Results starts closed and never opens on `complete` ([AvdGalleryV2.tsx:64](./AvdGalleryV2.tsx#L64)).
8. **Read and change access are not separated**
   - `avdGalleryAccess` is one request of read, write and delete actions ([config.ts:66-90](./config.ts#L66-L90)), so the card can't tell "can't verify" from "can't deploy".
   - `permissions` publishes only the `User.Read` token scope ([useAvdGalleryV2.ts:195](./useAvdGalleryV2.ts#L195)), although the card also reads with `ARM_SCOPES` ([useAvdGalleryV2.ts:143](./useAvdGalleryV2.ts#L143)).
9. **Error isolation**: no error boundary around `Intro`, prerequisites, action content, Results or the entrypoint ([AvdGalleryV2.tsx:112-140](./AvdGalleryV2.tsx#L112-L140)); BaseCard covers only its ribbon and card info. [PrivateZeninstallerV2.tsx:28](../PrivateZeninstallerV2/PrivateZeninstallerV2.tsx#L28) has a card-local example.
10. **Hook contract and component structure**
    - The hook returns a nested `privateContext` ([useAvdGalleryV2.ts:204-213](./useAvdGalleryV2.ts#L204-L213)). It must return its fields directly, with `baseCardContext` and `appContext` at the top level, and components should take that as `privateContext`.
    - `UseAvdGalleryV2` is in [useAvdGalleryV2.ts:33-53](./useAvdGalleryV2.ts#L33-L53), not `types.ts`, and has no JSDoc.
    - The title is `AVD_GALLERY_V2_TITLE` in [config.ts:57](./config.ts#L57), not `cardTitle` in `stateMachine.ts`.
    - Results is written inline in `CardContentMain` ([AvdGalleryV2.tsx:96-107](./AvdGalleryV2.tsx#L96-L107)) instead of a `ResultsPanel` component.
11. **Refresh reports only part of what it does**
    - The button's Done or Failed comes from the GitHub variables alone ([AvdGalleryV2.tsx:116](./AvdGalleryV2.tsx#L116)); a failed deploy, resource or region read still shows "Done".
    - It doesn't retry the region list, the country lookup or the access check ([AvdGalleryV2.tsx:124-131](./AvdGalleryV2.tsx#L124-L131)). After a failed region list, only a reload tries again.
12. **Lint error**: `AppContext` is imported but unused ([AvdGalleryV2.tsx:8](./AvdGalleryV2.tsx#L8)).
13. **No design record**: the folder has no README. The rules ask each card to document its lifecycle priority ([useAvdGalleryV2.ts:72-78](./useAvdGalleryV2.ts#L72-L78)) and what `complete` means.
14. **Tests**
    - Two tests assert behaviour the rules no longer allow, and change with gaps 1 and 10: Deploy held back by an access warning ([test/useAvdGalleryV2.test.tsx:371](./test/useAvdGalleryV2.test.tsx#L371)) and the two-key hook result ([145](./test/useAvdGalleryV2.test.tsx#L145)). "shows loading while the Azure access check runs" ([344](./test/useAvdGalleryV2.test.tsx#L344)) changes with gap 3.
    - Missing: a failed read of the group, the region list and the resources; `complete` during an access recheck; deploying despite a warning; panel defaults; a render failure per section; correlation from click to request.
15. **Shared code**
    - Shared with PawImageV2 and PawDeployV2: `PrivAvdDeployContent` ([PrivAvdDeployCard.tsx:151](../../components/PrivAvdDeployCard.tsx#L151)), and `usePrivAvdDeployV2` and `usePrivAvdDone` ([usePrivAvdDeployV2.ts:66](../../hooks/util/usePrivAvdDeployV2.ts#L66), [212](../../hooks/util/usePrivAvdDeployV2.ts#L212)). Shared more widely: `useCardResourceAccessV2`, `AzureAccessCheck`, `useAzureTokenV2`, `useGithubVariablesV2` and [CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx).
    - All are loose files with no design document in a folder of their own, and no recorded approval was found. `PrivAvdDeployContent` has no tests of its own. Gaps 1, 4, 5, 6 and 7 are partly in this code, so decide whether to approve it or give each card its own copy before fixing them.
    - The resource lookup's cache key has no account or tenant ([usePrivAvdDeployV2.ts:174](../../hooks/util/usePrivAvdDeployV2.ts#L174)), so a result can carry over to another sign-in.

## Verification and roadmap

- **What `complete` proves:** after a successful last deploy, the card is complete from GitHub's report alone; Azure is checked only when the last deploy didn't succeed ([usePrivAvdDeployV2.ts:211-219](../../hooks/util/usePrivAvdDeployV2.ts#L211-L219)). Decide whether a gallery deleted since should still count, or show the result as deployed but not verified.
- **User-facing text:** gaps 1, 2, 4 and 5 change wording, which needs the developer's approval first.

## Confirmed alignment

- An existing group in another region is a warning, not a block, and Refresh reads it again ([AvdGalleryV2.tsx:128](./AvdGalleryV2.tsx#L128)).
- After a failed deploy, a failed resource read can't complete the card ([usePrivAvdDeployV2.ts:222-223](../../hooks/util/usePrivAvdDeployV2.ts#L222-L223)).
- `Intro` is passed as `blockedIntro`, only the entrypoint is exported, styling uses theme tokens, and `cardId` is in [stateMachine.ts:16](./stateMachine.ts#L16).
- The card publishes only its lifecycle, prerequisites and `partial` permissions ([useAvdGalleryV2.ts:189-198](./useAvdGalleryV2.ts#L189-L198)).
- Location and API helpers are in the card's folder, with tests ([test/location.test.ts](./test/location.test.ts), [test/api.test.ts](./test/api.test.ts)).
