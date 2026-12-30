# ZenInstaller

## Design decisions

Current UI behaviour, styling and accessibility guidance, verification results and remaining work: see [UI_UX.md](UI_UX.md). Documentation reviewed 2026-11-18.

1. The MUI theme is the single source of truth for colour, typography and shape; `sx` is for layout and dynamic values only. Custom theme overrides that must follow the selected light/dark scheme use `theme.vars.palette`, not raw default-palette values.
2. `corp-src/App.css` is the only first-party global stylesheet; it owns the focus ring, reduced motion, visually hidden and sensitive-value helpers, and app-wide CSS variables. Third-party component stylesheets may still be imported where required.
3. Use only `sans-serif` and `monospace` font families: `sans-serif` for UI content and `monospace` for technical elements. No web-font downloads or other font overrides.
4. Keep UI text between 0.75rem and 1rem and maintain contrast of at least 4.5:1, except intentionally muted card titles, which may use lower contrast.
5. Commands use native or MUI-semantic buttons, links and inputs. Informational `InfoTip` surfaces are named, focusable spans that expose descriptions without implying a command. The card header is an intentional exception for pointer activation: its wrapper toggles the card, while the title and chevron controls remain keyboard-operable.
6. Test hooks (`id="card-<id>"`, `data-id`, `data-sensitive`, accessible names) are part of the UI contract.
7. The card header toggles on click, and its title and chevron are separate labelled keyboard-operable controls; expanded-card actions do not bubble into the header toggle. Disable click ripples and retain a visible keyboard-focus outline.
8. A card title toggle's accessible name includes its visible title and summary, followed by visually hidden status text; expanded content is a region labelled by the card heading. Summaries remain visible when expanded. Locked cards show direct requirement labels such as "Sign in to AWS"; blocked stage summaries name missing values directly, while failed-plan summaries avoid a redundant "Failed:" prefix.
9. The installer shell has a skip link, one page-level `h1` sourced from `document.title`, semantic main and footer landmarks, an accessible-name-labelled deployment-progress section, and an `h2` for footer content. The decorative logo is hidden from assistive technology. There is no separate “Deployment steps” heading; the landmarks themselves are not explicitly named with `aria-label`/`aria-labelledby`.
10. Links that open a new tab expose that behavior in their accessible name while keeping the visible label concise; links use theme styling and do not rely on underlines for distinction. `ExternalLink` includes a decorative external-link icon, so callers should not add another.
11. Axe scans retain their default rules; only non-interactive muted card-title spans bearing `data-a11y-contrast-exception` are excluded from analysis for the documented contrast exception.
12. ESLint applies recommended jsx-a11y rules and blocks raw hex colors, `fontFamily`, and `fontSize` inside JSX `sx` in `corp-src/cards` and `corp-src/components`.
13. The footer shortcuts dialog opens with `?` when focus is outside editable controls; listed browser/control keys use native behavior.
14. Collapsed card titles and summaries stay on one line with ellipsis; full text remains in the DOM and accessible name, with a `title` attribute for pointer users. Expanded headings and summaries sit alongside one another and wrap at narrow widths.
15. The installer follows the browser's reported system color scheme by default, honoring either light or dark. If the browser cannot expose a color-scheme preference, it falls back to dark. The header button cycles System, Light, and Dark; explicit Light/Dark selections persist and override the system preference until switched back to System.
16. The UI targets modern evergreen browsers supported by its Vite, React, and MUI versions; legacy browsers such as Internet Explorer are not supported. Optional browser features use fallbacks where practical: clipboard writes use a legacy copy path and announce failures, UUID generation uses secure `getRandomValues`, and `color-mix()` styling is progressively enhanced. Forced-colors mode retains a system-color keyboard focus outline. Chromium has the broad automated coverage; opt-in Firefox/WebKit projects cover unauthenticated accessibility, keyboard navigation and responsive headers. Passing Playwright WebKit on Windows does not certify shipping Safari on macOS/iOS or authenticated deployment flows.
17. Where provided, card introductions and pipeline-stage descriptions remain available when a card is locked, ahead of its unmet-prerequisite list.
18. Text buttons use a compact shared MUI baseline (32px minimum height, 0.875rem semibold text, 6px radius, consistent padding); primary, outlined, destructive, and toggle roles retain their distinct states.
19. `Shift+C` collapses all expanded cards; global shortcuts do not run while focus is in editable controls or the shortcuts dialog. Collapse-all moves focus from closing content to its heading. Prerequisite and next-step jumps focus the destination heading and respect reduced motion; ordinary toggles retain focus and the origin card stays open during a jump.
20. `StepRow` exposes each state as visually hidden text and names running progress indicators; status icons remain decorative.
21. Static `ConfigErrorNotice` text is associated with the unavailable card's title and chevron controls through `aria-describedby`; it is not announced as a live alert.
22. `MONO_FONT` and `refreshBtnSx` remain shared helpers while they have active consumers; field labels use the `fieldLabel` typography variant directly.
23. Variable descriptions have stable `aria-describedby` relationships to their inputs; help, drift, overwrite and stale-plan explanations are available on keyboard focus as well as hover. New information surfaces and touched variable clear/revert controls have at least 24px targets. Tooltip values retain sensitive-content markers.
24. An Azure tenant shown as an MSA or app-result prefill is not considered confirmed for ARM access. A saved tenant is probed on startup, explicit tenant selection is confirmed through ARM access, and a late startup probe must not overwrite a tenant the user has since confirmed.
25. Stage plan actions and plan-failure details are available only while the live prerequisites are met. Missing or whitespace-only prerequisite values keep the stage in a warning state and identify the missing inputs; users can still edit stage variables to resolve blockers.
26. Backend and frontend build cards distinguish the latest successful artifact from a newer failed build, link to the failed workflow run, and prioritize active checks, builds, deployments, and errors over version-comparison status. The Core Infra card identifies a missing company short code, and pending pipeline stages use the actionable summary "Get updated plan".
27. Deployment-card severity reflects the failure cause: known authentication or permission blockers are actionable warnings, inability to verify access is an error, and failed build/deploy attempts remain errors. A saved app-registration result is complete only when its variables and access checks are valid for the current target; activity takes precedence over saved completion.
28. The UI has two base card designs: [BaseCard](corp-src/components/BaseCard.tsx) is the primary design, and [BaseGithubActions](corp-src/components/baseGithubActions/BaseGithubActions.tsx) is the specialised design for GitHub Actions cards and uses BaseCard for its card presentation. Prefer the [ProtoCard](corp-src/cards/ProtoCard/ProtoCard.tsx) pattern with BaseCard for new cards; its implementation and the [card design rules](corp-src/cards/card_design_rules.md) describe the standard. Use BaseGithubActions for the specialised GitHub Actions plan and deploy workflow.
29. AI agents MUST NOT change user-facing text without first checking with the developer and receiving clear guidance or approval. The developer may instead ask the agent to mark the text with a TODO: and proposed new text. Agents do not have permission to change user-facing text without clear guidance.

## Entra access rechecks

Azure Login completes when every published delegated permission is available for the signed-in user in the selected tenant, or when the user chooses to continue after a consent failure. The selected tenant ID does not guarantee tenant verification or access. Tenant confirmation requests the currently published permissions. User-specific consent is sufficient; organisation-wide consent is not required or inspected. The card does not request `Directory.Read.All` solely to inspect organisation grants. Microsoft still enforces administrator approval for permissions that require it. See the [Azure Login V2 decisions](corp-src/cards/AzureLoginV2/README.md).

**Recheck Entra roles** and **Recheck resource access** only repeat silent access checks; they never initiate a consent redirect. If `RoleManagement.Read.Directory` has not been admin-consented for the installer app, roles cannot be verified. The card explains that a tenant administrator must grant the permission before rechecking, rather than claiming the user lacks an Entra role or sending them to "Need admin approval". The [card design rules](corp-src/cards/card_design_rules.md#appcontext) require consent-authority checks except for the [Azure Login V2 consent request standard](corp-src/cards/AzureLoginV2/README.md), which instead requires advance notice and recovery guidance.

## Access Pass password-reset authorization

The Access Pass card requests delegated Microsoft Graph `User-PasswordProfile.ReadWrite.All` to randomize the target user's password. Grant tenant admin consent to this permission on the UI app identified by `VITE_AZURE_CLIENT_ID`, not the GitHub deployment app identified by `AZURE_CLIENT_ID`. Reload the updated UI and reconnect Azure after changing consent.

The signed-in account also needs an active Entra role in the selected tenant that can reset the target user's password. Privileged Authentication Administrator or Global Administrator can reset passwords for all administrators. The target user does not need either role to receive an access pass.

The workflow removes existing authentication methods before resetting the password. A password-reset failure stops TAP creation but does not restore methods already removed.

Successful Access Pass rows use a subtle green tint mixed with the active theme's paper surface; marked-complete rows use the same muted treatment in blue. Text retains readable theme colours in both light and dark modes.

### Access Pass 2

`corp-src/cards/AccessPassV2` implements the [prototype contract](corp-src/cards/ProtoCard/card_prototype_design.md) and is displayed alongside the original Access Pass card. Use **Azure login 2** to confirm its account and tenant; it consumes that card's typed AppContext publication, not the original login hook.

The user list includes all users in the selected tenant, across every Graph result page, without filtering by manager, account-name prefix, user type or target group membership. Card completion requires internal status and **PrivilegedAccounts** membership; Graph enforces the operator's permissions for access-pass actions on the selected target. Results are deduplicated by user ID and sorted by display name.

Its card reducer owns prerequisites, the resolved lifecycle and pagination only; a pure resolver in `status.ts` decides the lifecycle and the single prerequisite issue. See [ARCHITECTURE.md](corp-src/cards/AccessPassV2/ARCHITECTURE.md). Its hook returns exactly `{ baseCardContext, privateContext }`, uses TanStack Query for tenant users and operator membership checks, and publishes only card lifecycle metadata to AppContext. Each card-local `SetAccessPass` component owns its own state machine, photo-ID confirmation, ordered Graph workflow, errors and pass result. Different users can run concurrently; duplicate starts for the same user are blocked. User workflow transitions never change the card lifecycle or Results panel. Pass values never enter AppContext or BaseCardContext. BaseCard owns blocked content, force-unlock presentation and the card info; force unlocking does not authorize creation.

Pass values, photo-ID confirmation, workflow steps and pagination remain in memory and reset on page reload. Collapsing the user list or changing pages keeps user state machines mounted, including running workflows and results. A failed user refresh hides the stale list and prevents new actions without discarding existing user machines. The obsolete `zeninstaller_corp_access_pass_v2` local storage entry, including any legacy per-user results, is removed when the card mounts; completion is no longer stored. Reloading does not revoke passes or undo Graph operations already performed. An account/tenant change clears user workflows, aborts outstanding requests and prevents further steps or retries; already accepted Graph operations cannot be rolled back.

During initial card loading, a successful internal tenant-member and **PrivilegedAccounts** check automatically completes the card, collapses User accounts and opens Results. The user can reopen User accounts without interrupting any workflows. The single **Refresh** button in its heading reloads users, the reset-prerequisite policy and internal **PrivilegedAccounts** access together. Other accounts can still perform access-pass actions, subject to Graph permissions. Completion does not require any listed users or individual user completion. Pending or failed membership checks prevent completion until a Refresh succeeds. Prerequisites shows at most one issue, chosen by priority: missing consent, missing Entra role (activate one through PIM), other failed check, disabled Temporary Access Pass policy, then non-member. Raw Graph error bodies are logged to the browser console with the correlation ID of the Refresh click; the card never shows them. There is no manual completion button.

The card reports complete only while internal status and PrivilegedAccounts membership are verified for the current account and tenant. Pending, failed or revoked access drops completion; a successful retry restores it automatically. Reloading or changing the signed-in account or tenant checks access again. Completion validates the operator's internal privileged membership, not backup-administrator access or delivery of individual passes.

Reset prerequisites are checked separately with a read-only Temporary Access Pass policy request. A failed check shows the single issue in Prerequisites and disables each `SetAccessPass` component's action and creation buttons; it does not change verified card completion. Refresh rechecks it without modifying the policy or prompting for consent. A disabled policy is reported in Prerequisites; the confirmed workflow can still enable it if Graph permits. Reading the policy does not prove write permissions for a particular target: Graph still authorizes method deletion, password reset and pass creation individually.

Focused validation:

```powershell
pnpm exec vitest run --project unit corp-src\cards\AccessPassV2\test\status.test.ts corp-src\cards\AccessPassV2\test\accessPassV2StateMachine.test.ts corp-src\cards\AccessPassV2\test\setAccessPassStateMachine.test.ts corp-src\cards\AccessPassV2\test\useAccessPassV2.test.tsx corp-src\cards\AccessPassV2\test\api.test.ts
pnpm exec vitest run --project web corp-src\cards\AccessPassV2\test\accessPassV2.browser.test.tsx
```

## Test automation

- Stable UI test hooks and the muted-title-only axe exception above remain part of the test contract; no axe rules are disabled.
- Vitest uses the `unit` (jsdom) and `web` (Chromium) projects. The root Playwright configuration retains the existing Chromium project; setting `UX_BROWSERS=1` enables `ux-firefox` and `ux-webkit`, restricted to tagged `@ux-smoke` cases in the accessibility spec. Existing Chromium snapshot baselines are not shared across engines.
- Card and component tests and snapshots belong in their owner's folder; application-level tests cover application-wide integration, including Playwright tests involving multiple cards. Some existing tests and snapshots remain in central folders pending migration. Tests are not included in the TypeScript build.
- `BASE_URL` overrides the Playwright test URL and web-server readiness URL/port consistently. Responsive smoke screenshots are retained artifacts, not replacement snapshot baselines. Capture expanded cards after their collapse transition has completed.
- Scheme-sensitive browser assertions wait for observable computed styles to settle rather than relying on fixed sleeps.
- See [UI_UX.md verification](UI_UX.md#10-verification-map) for dated results, reproducible opt-in commands and known test/lint limitations. Automated checks do not replace manual platform or assistive-technology validation.

## Known accessibility follow-ups

- Manual keyboard-only deployment, screen-reader, 200% zoom, and Windows high-contrast/reduced-motion checks remain outstanding. Focusable explanations and input descriptions are implemented, but their real assistive-technology behaviour still needs validation.
- A broader touch-target redesign remains outstanding; card design must accommodate finger touch. Confirmations for destructive actions remain a deferred product decision.

## Other follow-ups

- Browser `dotenv` imports still produce Node-module externalization warnings. Both API parsing paths have browser regression coverage, but a compatible browser-only parser must be selected and approved before replacement; deployment-side usage remains unchanged.
- Access Pass null-telemetry failures and unrelated lint findings remain open. Footer Contact/Terms content and the unused `GlobalGroupsCard` also require decisions. The current checklist is maintained in [UI_UX.md](UI_UX.md#11-remaining-work).
