# Mock test run findings

Run on 2026-12-10. Playwright discovered 19 `*.spec.mts` suites in this folder and they were split across four agents. The `.mock.mts` and `-fixtures.mts` files are support modules, not standalone suites. Runs used one worker and zero retries. Initial verification disabled snapshot updates; the user subsequently approved updating all screenshots, and review and updates are in progress.

Testing was paused at the user's request while code is changing in another session. Results below are historical and must be reverified after work resumes.

## Results

| Suite | Latest result |
|---|---|
| AccessPassV2 | Updated the `/users` mock and current controls; 8 behavioral cases passed with snapshots ignored. Updated screenshots were captured; three mobile comparisons subsequently differed in scrollbar rendering. |
| AvdGalleryV2 | 6 passed after reviewing and updating the mobile empty-location baseline. The intermittent save failure did not recur in 35 focused mobile repetitions. |
| AwsSsoStackV2 | Passed after adding the missing `BreakGlassUsers` fixture entry. |
| AwsSsoV2 | Passed after adding the missing `BreakGlassUsers` fixture entry. |
| AzureAppRegistrationV2 | Updated the mobile Graph-permission-rejected baseline; the four-suite auth update run passed 62/62. |
| AzureLoginV2 | Two mobile screenshot mismatches remain; the agent retained the old baselines because new captures obscured the signed-in text and wrapped Sign out. |
| AzureSubscriptionV2 | An intermittent variable-save failure passed in six focused repetitions. Two later cases failed on empty-state text while the spec was changing concurrently. |
| CardAccessibility | 13 passed, 4 failed with the same GoDaddy link accessibility violation. |
| CoreInfraV2 | 18/18 behavioral cases passed with snapshots ignored. Normal verification was interrupted after 13 cases, with one mobile-light start screenshot mismatch observed. |
| CreateAdminUsersV2 | 8/8 passed in normal verification after screenshot updates. |
| DnsVerifyV2 | 6 passed after replacing a stale locator. |
| EnvironmentSmokeTest | 1 passed. |
| GaCloudFront | 6 passed after updating its stale label expectation and completing the shared Graph mocks. |
| GaSubscriptionBudget | Contact saves remain intermittent; one mobile-light baseline was updated and mobile-dark remains pending. The latest run was interrupted. |
| GithubLoginV2 | 10 passed. |
| PawDeployV2 | 6 passed after adding Conditional Access/device Graph mocks. |
| PawImageV2 | Four mobile screenshots updated and reviewed; the nine-suite snapshot-update run passed 53/53. A subsequent verification result is unknown due to a shell error. |
| PrivateZeninstallerV2 | 6 passed after adding Conditional Access/device Graph mocks. |
| RepoV2 | 14 passed and 2 clone-error screenshots differed before both baselines were updated. The latest verification was interrupted. |

The final group A rerun covered 54 tests: 45 passed and 9 failed. Its failures were the six AccessPass user-row assertions, the AccessPass locked-state mobile screenshot, the AvdGallery mobile screenshot, and the AzureAppRegistration mobile screenshot. AWS SSO and gallery behavior checks passed with the updated mock fixture.

A later diagnostic run of 87 cases across 11 suites with snapshots ignored had 80 pass and 7 fail. Two GaCloudFront and four PawDeploy cases did not reach a completed GitHub login; one PrivateZeninstaller case timed out expanding the card. These suites had passed earlier, and verification is in progress. This diagnostic ran concurrently with other test processes.

## Test repairs

- Updated stale accessible-label/summary assertions in `AzureAppRegistrationV2.spec.mts`, `CreateAdminUsersV2.spec.mts`, `DnsVerifyV2.spec.mts`, and `GaCloudFront.spec.mts`.
- Updated the stale CoreInfra title assertion in `CardAccessibility.spec.mts`.
- Updated CoreInfra and admin-user test prerequisites and group mocks to match the four current admin groups. Related unit tests passed (23 cases).
- Extended `InstallerCardsV2.mock.mts` with the `BreakGlassUsers` group and the Conditional Access, device, group-member, and directory-name Graph responses required during card initialization.
- Added pre-navigation Graph mocks to `PawDeployV2.spec.mts` and `PrivateZeninstallerV2.spec.mts`.
- Updated `AccessPassV2.spec.mts` to mock the current `/users` endpoint and exercise the current access-pass and card-completion controls. Current AccessPass unit tests cover listing all tenant users.
- Preserved pre-existing uncommitted AccessPass implementation changes.

## Confirmed code defect

- The GoDaddy link in [App.tsx:144](../../../corp-src/App.tsx#L144) has a measured contrast ratio of 1.36:1 and is not underlined. The global link defaults and styles in [theme.ts:463-471](../../../corp-src/theme.ts#L463) make it visually difficult to distinguish from adjacent text. This was reported by the accessibility test; no production-code change was made.
- A mocked budget setup trace recorded `Cannot transition from confirming-tenant to consent-granted` from the Azure login reducer, followed by a timeout waiting for the repository card. The exact event ordering and whether it can happen outside the mock are unconfirmed. The trace is at `D:\Temp\pw-budget-repo\zeninstallerPvt-ui-pwtests-95b2e-et-Happy-path-Mobile-light--Playwright-Project\trace.zip`.

## Questions / unresolved behavior

- **Subscription variable retry:** one mobile run saved no variables, but six focused repetitions passed. The intermittent cause is unconfirmed.
- **Gallery location save:** one mobile run left the saved value unchanged, but 35 focused repetitions passed; the original failure had no trace, so its cause is unconfirmed.
- **Budget contact save:** the contact remained `old@example.com` instead of `new@example.com` in the final Desktop-light and Mobile-light runs. Earlier runs sometimes progressed past this assertion; the cause is unconfirmed.
- **Core Infra after reload:** [the desktop-light end screenshot](../snapshots/mock-tests/CoreInfraV2/Desktop-light/Happy-path-end.png) shows “Ready to create” while the storage account and container show “Exists.” The mock retains state across reload, but the test does not establish that all variables, resources, and grants needed for completion are present. Is this expected under those conditions? Persistence and real-service behavior are unconfirmed.
- **AccessPass:** the agent observed introduction text containing “must user”. Confirm whether this typo remains in the current code. The current mock and existing unit tests include both the managed user and manager in the tenant-user list.
- **Screenshot baselines:** the user approved updating all screenshots; updates and verification are incomplete because testing was paused.
