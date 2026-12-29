# PawDeployV2 Quality Review

Reviewed 2026-12-29 at `48ac311c` against the [card design rules](../card_design_rules.md), [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md) and [correlation ID decision](../../../../../Documentation/Decisions/correlation-id.md). The card's 4 tests and the type check pass. Items marked **reproduced** were confirmed with a temporary test, not kept in the repository; the others by reading the code. Nothing was run against a live tenant.

## Confirmed gaps

1. **Access checks block Deploy**
   - `deployAllowed` needs `access.status === "ready"` ([usePawDeployV2.ts:105](./usePawDeployV2.ts#L105)), so a gap, a failed check or a check that hasn't run disables the button ([PrivAvdDeployCard.tsx:314](../../components/PrivAvdDeployCard.tsx#L314)). The rules make access checks advisory: users may deploy despite them.
   - Until the gallery, image and Terraform state names are saved, the check stays `idle` ([usePawDeployV2.ts:64-65](./usePawDeployV2.ts#L64-L65)) and the Prerequisites panel isn't shown at all ([PawDeployV2.tsx:48](./PawDeployV2.tsx#L48)), so Deploy is disabled without a reason (reproduced). The names are required inputs, so holding Deploy back for them is right, but the card must name what is missing.
   - Keep the guards for a missing environment and a running deploy. They exist only on the button: `deploy` itself checks just the target ([usePrivAvdDeployV2.ts:111-112](../../hooks/util/usePrivAvdDeployV2.ts#L111-L112)). Enforce them in the hook or reducer too.
2. **Rechecking access undoes `complete`** (reproduced)
   - The lifecycle is `loading` while access is `checking` ([usePawDeployV2.ts:72](./usePawDeployV2.ts#L72)), so Recheck on a deployed PAW publishes `loading` to the cards that read its status, such as Lockdown ([Lockdown/stateMachine.ts:26](../Lockdown/stateMachine.ts#L26)). Verified completion must not depend on change access.
   - A recheck in AvdGalleryV2 or PawImageV2 blocks this card in the same way, because the lifecycle puts `blocked` before a running deploy ([usePawDeployV2.ts:35-36](./usePawDeployV2.ts#L35-L36)). The card then loses its GitHub target ([useGithubVariablesV2.ts:81](../../hooks/useGithubVariablesV2.ts#L81)), and the browser terminal, which shows the Azure sign-in code, closes ([useRemoteTerminal.ts:144-146](../../components/RemoteTerminal/useRemoteTerminal.ts#L144-L146)). The GitHub run itself continues.
3. **The access check misses actions the deploy needs**
   - Terraform always creates a VM run command ([session_hosts.tf:152-156](../../../../../corpSetup/PrivAVD/deployPaw/session_hosts.tf#L152-L156)), and a managed identity when the apps task is on ([session_hosts.tf:242](../../../../../corpSetup/PrivAVD/deployPaw/session_hosts.tf#L242)). `PAW_GROUP_ACTIONS` lists neither `virtualMachines/runCommands` nor `userAssignedIdentities` ([config.ts:75-98](./config.ts#L75-L98)), so the check can pass and the deploy still be denied.
   - The deploy also looks up the access group and the Azure Virtual Desktop service principal in Entra ([avd.tf:2](../../../../../corpSetup/PrivAVD/deployPaw/avd.tf#L2), [autoscale_permissions.tf:1](../../../../../corpSetup/PrivAVD/deployPaw/autoscale_permissions.tf#L1)), but `entraRoles` and `appConsent` are empty. Compare the full list with the Terraform.
4. **Raw errors reach the UI**
   - A failed report read puts its raw message ([usePrivAvdDeployV2.ts:107](../../hooks/util/usePrivAvdDeployV2.ts#L107)) in the header summary ([usePawDeployV2.ts:85](./usePawDeployV2.ts#L85)) and under Deploy ([PrivAvdDeployCard.tsx:348](../../components/PrivAvdDeployCard.tsx#L348)) (reproduced).
   - The card passes no `formatCheckError` or `onCheckError` ([usePawDeployV2.ts:65-70](./usePawDeployV2.ts#L65-L70)), so a failed access check shows the shared text, which includes the raw details ([useAzureCardAccessV2.ts:50-53](../../hooks/util/useAzureCardAccessV2.ts#L50-L53)) or says "Ask an administrator" ([azureArm.ts:474-476](../../api/azureArm.ts#L474-L476)).
   - Carry a typed failure kind and build the text in the UI or one local formatter.
5. **Failed reads look like "not there"**
   - When the resource lookup fails, every resource shows as "Not created" with no message ([PrivAvdDeployCard.tsx:193-200](../../components/PrivAvdDeployCard.tsx#L193-L200)).
   - When the search for a running deploy fails, it is only logged ([usePrivAvdDeployV2.ts:84-87](../../hooks/util/usePrivAvdDeployV2.ts#L84-L87)), so a second deploy can be started without a hint that one may be running.
6. **Diagnostics and correlation ID**: the card folder logs nothing, and no correlation ID exists: Deploy, Refresh and Recheck create none, and `deploy` and `refresh` accept none ([usePrivAvdDeployV2.ts:45-46](../../hooks/util/usePrivAvdDeployV2.ts#L45-L46)). Reads on card load also need one, marked system-initiated. Log each failure with the card, operation, correlation ID and a sanitised error.
7. **Panels don't open when they should** (reproduced)
   - Prerequisites here holds only the access check, yet opens only for unsaved settings ([PrivAvdDeployCard.tsx:257](../../components/PrivAvdDeployCard.tsx#L257)). An access warning therefore always starts hidden in a closed panel.
   - Results starts closed and never opens on `complete` ([PawDeployV2.tsx:43](./PawDeployV2.tsx#L43)).
8. **Read and change access are not separated**
   - `pawDeployAccess` is one request ([config.ts:106-119](./config.ts#L106-L119)), so the card can't tell "can't verify" from "can't deploy".
   - `permissions` publishes no token scopes ([usePawDeployV2.ts:94](./usePawDeployV2.ts#L94)), although the resource lookup uses `ARM_SCOPES` ([usePrivAvdDeployV2.ts:179](../../hooks/util/usePrivAvdDeployV2.ts#L179)).
9. **Error isolation**: no error boundary around `Intro`, prerequisites, action content, Results or the entrypoint ([PawDeployV2.tsx:84-111](./PawDeployV2.tsx#L84-L111)); BaseCard covers only its ribbon and card info. [PrivateZeninstallerV2.tsx:28](../PrivateZeninstallerV2/PrivateZeninstallerV2.tsx#L28) has a card-local example.
10. **Hook contract and component structure**
    - The hook returns a nested `privateContext` ([usePawDeployV2.ts:106](./usePawDeployV2.ts#L106)). It must return its fields directly, with `baseCardContext` and `appContext` at the top level, and components should take that as `privateContext`.
    - `UsePawDeployV2` is in [usePawDeployV2.ts:18-32](./usePawDeployV2.ts#L18-L32), not `types.ts`, and has no JSDoc.
    - The title is `PRIVAVD_PAW_TITLE` in [config.ts:12](./config.ts#L12), not `cardTitle` in `stateMachine.ts`.
    - Results is written inline in `CardContentMain` ([PawDeployV2.tsx:68-79](./PawDeployV2.tsx#L68-L79)) instead of a `ResultsPanel` component.
11. **Refresh reports only part of what it does**: the button's Done or Failed comes from the GitHub variables alone ([PawDeployV2.tsx:88](./PawDeployV2.tsx#L88)), so a failed deploy or resource read still shows "Done". It doesn't repeat the access check either ([PawDeployV2.tsx:96-102](./PawDeployV2.tsx#L96-L102)).
12. **Styling**: `Intro` sets `lineHeight` in `sx` ([PawDeployV2.tsx:22](./PawDeployV2.tsx#L22)); ESLint warns about it. Use a theme typography variant.
13. **No design record**: the folder has no README. The rules ask each card to document its lifecycle priority ([usePawDeployV2.ts:34-40](./usePawDeployV2.ts#L34-L40)) and what `complete` means.
14. **Tests**
    - Two of the four assert behaviour the rules no longer allow, and change with gaps 1 and 10: Deploy held back by an access warning ([test/usePawDeployV2.test.tsx:100](./test/usePawDeployV2.test.tsx#L100)) and the two-key hook result ([83](./test/usePawDeployV2.test.tsx#L83)).
    - Missing: a failed report, resource and running-deploy read; `complete` during a recheck; an upstream recheck while deploying; deploying despite a warning; panel defaults; a render failure per section; correlation from click to request.
15. **Shared code**
    - Shared with AvdGalleryV2 and PawImageV2: `PrivAvdDeployContent` ([PrivAvdDeployCard.tsx:151](../../components/PrivAvdDeployCard.tsx#L151)), and `usePrivAvdDeployV2` and `usePrivAvdDone` ([usePrivAvdDeployV2.ts:66](../../hooks/util/usePrivAvdDeployV2.ts#L66), [212](../../hooks/util/usePrivAvdDeployV2.ts#L212)). Shared more widely: `useCardResourceAccessV2`, `AzureAccessCheck`, `useAzureTokenV2`, `useGithubVariablesV2` and [CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx).
    - All are loose files with no design document in a folder of their own, and no recorded approval was found. `PrivAvdDeployContent` has no tests of its own. Gaps 1 and 4 to 7 are partly in this code, so decide whether to approve it or give each card its own copy before fixing them.
    - The resource lookup's cache key has no account or tenant ([usePrivAvdDeployV2.ts:174](../../hooks/util/usePrivAvdDeployV2.ts#L174)), so a result can carry over to another sign-in.

## Verification and roadmap

- **What `complete` proves:** after a successful last deploy, the card is complete from GitHub's report alone; Azure is checked only when the last deploy didn't succeed ([usePrivAvdDeployV2.ts:211-219](../../hooks/util/usePrivAvdDeployV2.ts#L211-L219)). Decide whether a host pool deleted since should still count, or show the result as deployed but not verified.
- **User-facing text:** gaps 1, 4 and 5 change wording, which needs the developer's approval first.

## Confirmed alignment

- After a failed deploy, a failed resource read can't complete the card ([usePrivAvdDeployV2.ts:222-223](../../hooks/util/usePrivAvdDeployV2.ts#L222-L223)).
- `Intro` is passed as `blockedIntro`, only the entrypoint is exported, and `cardId` is in [stateMachine.ts:10](./stateMachine.ts#L10).
- The card publishes only its lifecycle, prerequisites and `partial` permissions ([usePawDeployV2.ts:88-100](./usePawDeployV2.ts#L88-L100)). It asks for no Entra consent.
- The report reader is in the card's folder ([api.ts](./api.ts)).
