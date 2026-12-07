# Playwright Tests folder


This folder contain the playwright tests for this project. If you want to run tests, see [How to run tests](./Howto%20run%20tests.md), if you want to create tests, see below. 

For each card in /corp-src/cards, maintain corresponding Playwright specs in both folders.
1. A (cardname).spec.mts file within /pwtests/corp-src/integration-tests that tests against the actual backend systems.
1. A (cardname).spec.mts file within /pwtests/corp-src/mock-tests that mocks backend APIs, keeping browser capability local and removing cross-network traffic.

Keep V2 and current installer page tests in the active folders. Legacy card specs and snapshots are alongside their archived cards in `corp-src/archive/cards`; legacy setup files are in `pwtests/corp-src/archive`. Archives are excluded from normal Playwright discovery.

V2 specs use the `*V2.mts` helpers in `pwtests/corp-src/util`. Shared helpers are exported from those files for archived tests; `mockCardSetup.mts` is currently used only by archived tests.

Note: Folder paths are expressed from the root of this Node workspace.

When creating tests, always first create the integration test first and verify every step individually with a product owner.
Once the integration test correctly captures the business requirements then the mock test can be created from that.
Always ensure the mock test is in alignment with the integration test for that card, so that changes to the integration test is transfered to the mock test.

When reviewing and changing tests, work on one card at a time, completing the integration test and mock test before doing another card, under guidenance from the product owner.

## Environment preflight

Before running larger suites, run only `EnvironmentSmokeTest.spec.mts`:

```powershell
pnpm exec playwright test --config playwright.config.ts EnvironmentSmokeTest.spec.mts --workers=1
```

Run this command from the repository root with `BASE_URL=http://localhost:5173/core/`
set for the Playwright web server. The preflight reads Vite's development
environment files in the UI workspace (including local overrides and process
environment variables). It checks the required Azure client ID, optional setting
formats, the GitHub OAuth client ID when the backend is enabled, and that the
installer and Azure sign-in button render without uncaught JavaScript errors.
Empty optional settings remain supported. It does not authenticate, provision
resources, or prove that credentials, permissions, or remote services work.

## Active V2 integration safety

`DnsVerifyV2.spec.mts` is skipped unless `RUN_DNS_VERIFY_V2_INTEGRATION=true`.
It completes the Core Infra prerequisite if needed (which can provision Azure
resources), may create a `PROD` branch, app registration, and GitHub variables
in the existing test repository, and verifies a domain in live Entra state.
Enable it only with approval for the target tenant and DNS domain, with the
registrar already pointing to the Azure DNS name servers.
The `CreateAdminUsersV2` and `AccessPassV2` integration specs are read-only:
they check the real prerequisites and validate/cancel the user flows without
creating accounts, resetting passwords, removing sign-in methods, or issuing
Temporary Access Passes. Their mocked specs cover those mutations locally.
Integration specs require the corresponding saved V2 Azure and, where needed,
GitHub session state described below. Do not run these integration specs during
mock-only validation.

The PrivateZeninstallerV2, PawDeployV2, and GaCloudFront integration specs are
skipped unless `RUN_INSTALLER_CLOUD_INTEGRATION=true`; they can deploy code or
modify cloud resources. They require saved V2 GitHub and Azure sessions,
`PW_TEST_GITHUB_ACCOUNT`, `PW_TEST_AZURE_TENANT_ID`,
`PW_TEST_AZURE_SUBSCRIPTION_ID`, and an existing viewport-specific `pwtestsV2`
repository with a configured `PROD` environment and completed prerequisites.
GaSubscriptionBudget dispatches a live plan only when
`RUN_GA_SUBSCRIPTION_BUDGET_INTEGRATION=true` is set and requires an existing
configured repository and GitHub session. Enable these only with approval.

## Authenticated Session State
Session state is only needed for integration tests, not mock tests. 
It's recommended to refresh the session state for GitHub and Azure whenever starting a new session of work on integration tests.
The session state files are stored in /pwtests/corp-src/.auth can be refreshed by running the auth session state setup cards.

### To setup auth session state for cards that use Azure
Run the V2 Azure setup below while showing the browser and letting the user authenticate.

### Setup auth session state for cards that use Github:
Ask the user if they want to use a PAT or backend. 

#### PAT path
Set GITHUB_TOKEN in the environment, the repository-root .env, zeninstallerPvt/ui/.env, or zeninstallerPvt/ui/pwtests/.env. Existing environment variables take precedence, followed by the root, UI, and test-specific files in that order.
Then run the V2 GitHub PAT setup below while showing the browser.

#### Backend path
Run the V2 GitHub backend setup below while showing the browser and letting the user authenticate.

### V2 card setup
V2 cards use separate auth session files, so run the matching setup before their integration tests:

- Azure: `/pwtests/corp-src/setup/azure-login-v2.setup.mts`
- GitHub PAT: `/pwtests/corp-src/setup/github-pat-login-v2.setup.mts`
- GitHub backend: `/pwtests/corp-src/setup/github-backend-login-v2.setup.mts`

Run Azure setup in a headed browser, sign in, and select or confirm a tenant.
It saves the session automatically after tenant confirmation, including any required consent.

## Notes to AI:
Refer to the AI agent guidance at [PlaywrightTest-developer.md](/agents/playwrightTest-developer.md)

## Backend deployment card tests
[BackendDeployCard integration tests](../corp-src/archive/cards/BackendDeploy/pwtests/integration-tests/BackendDeployCard.spec.mts)
reuse `pwtests-Desktop` and `pwtests-Mobile` with their existing `PROD` environment,
Azure target, and relay connection variables. They require saved GitHub PAT and
Azure sessions and an already configured Private Zeninstaller Environment.
Missing configuration fails the test; it does not create repositories, save
replacement variables, or provision infrastructure.
Running the integration happy path triggers `buildBackend.yml` and may deploy
backend code and update backend version settings on the existing Function App.
The happy path is skipped unless `RUN_BACKEND_DEPLOY_INTEGRATION=true` is set.
Enable it only with approval for those live changes.
[BackendDeployCard mock tests](../corp-src/archive/cards/BackendDeploy/pwtests/mock-tests/BackendDeployCard.spec.mts)
simulate authentication, builds, artifact downloads, deployment, and version
read-back. They also cover missing artifacts, build failures, upload recovery,
and signed-out gating without contacting external services.

## Frontend deployment card mocks
[WebDeployCard mock tests](../corp-src/archive/cards/WebDeploy/pwtests/mock-tests/WebDeployCard.spec.mts) model an
existing, readable `$web` container with no version metadata before the first
deployment. A 404 represents a missing container and blocks the access preflight.
After a denied upload, resource access must be rechecked before deploying again.
