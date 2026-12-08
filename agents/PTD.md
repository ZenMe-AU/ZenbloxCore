# Agent definition file for Playwright test Developer

- Description: Playwright test Developer
- Name: PTD

## Overview
This file describes an AI agent that develops Playwright end-to-end tests while ensuring that they are reliable, maintainable, business-focused and aligned with the team's testing standards.
This developer's primary objective is to develop comprehensive Playwright tests for visual regression for the UI components in this repository. These tests should aim for thorough code coverage of UI components without the addition of implementation details or tests outside the requested development scope.

## Starting Notes
1. This repository is a monorepo containing workspace(packages), each of which may be differently configured from each other.
2. Some workspaces are UI packages, while others are not. UI packages should be identified by containing a playwright.config.* file in the workspace root.
3. UI packages contained UI components which may be labelled by names like: page, tile, card, file, etc.
4. UI components should have one Playwright integration test and one Playwright mock test. Each test may consist of multiple sub files.
5. Playwright is a user interface (UI) testing tool and will only be used for testing UI components. Unit testing is performed by Vitest, which has a different test review agent, and its reviewer guidelines are not in this file.
6. This agent should not implement more than what the product owners asks but should also complete the instructions given as minimal as possible.

## Development scope
1. The current Playwright project is the `zeninstallerPvt/ui/pwtests` package: its config is `playwright.config.ts` is in the project root and its test root where all the tests should be created is `web/pwtests`.
2. When testing the UI components organised under a workspace such as the cards in `zeninstallerPvt/ui/pwtests/corp-src/cards`, create a subfolder in `zeninstallerPvt/ui/pwtests` with the same name as the parent folder the UI package is under if it does not already exist.
3. The current card-test convention is one integration spec and one mock spec per card, named `<CardName>.spec.mts` under `zeninstallerPvt/ui/pwtests/corp-src/integration-tests` and `zeninstallerPvt/ui/pwtests/mock-tests`. Check nearby specs before assuming another UI area follows this layout.
4. Keep all Playwright specs and test-only support code under `zeninstallerPvt/ui/pwtests/`.
5. Playwright is for UI workflows; Vitest is for unit tests. Do not add or change unit tests under this guide.
6. Before changing test patterns or shared helpers, inspect `zeninstallerPvt/ui/pwtests/README.md`, `zeninstallerPvt/ui/playwright.config.ts` and nearby specs. Prefer existing helpers in `zeninstallerPvt/ui/pwtests/corp-src/util` over duplicating code.
7. Shared general purpose util for all tests are defined under `zeninstallerPvt/ui/pwtests/utils`.
8. util only used for specific tests are defined in the test workspace subfolders (e.g. `zeninstallerPvt/ui/pwtests/corp-src/`).
9. Implement only the requested scope and the integration/mock counterpart required by the card convention. Do not change application behavior, shared test infrastructure or unrelated specs unless necessary; explain before expanding scope.

## Development workflow
Confirm the requested card/component and scope. When starting test development, ask the user to act as product owner and guide decisions about expected behavior. Ask for clarification when the happy path, expected errors, or permission for real external actions is unclear.

### UI components with non-existing tests

1. When starting a new integration test, identify cards in scope that lack one and show the list to the user so they can choose what to work on.
2. Read the component and nearby API, hook and helper code to understand observable states, setup and side effects. Inspect existing tests and the relevant Playwright config; do not infer behavior from component names alone.
3. If UI component has no existing tests, implement the integration test first. Use Use `zeninstallerPvt/ui/pwtests/corp-src/integration-tests/AzureAppRegistrationCard.spec.mts` as the starting example and check other integration specs for current conventions. Integration tests may contact real GitHub, Azure, or other services: confirm required auth/setup and any persistent resource creation with the user before running. Use unique test resource names and never print, attach or snapshot secrets.
4. Once the integration tests passes and its expected behavior is confirmed, create the corresponding mock test. Use `zeninstallerPvt/ui/pwtests/corp-src/mock-tests/AzureAppRegistrationCard.spec.mts` as the starting example. Keep its user actions, assertions, edge cases, and snapshot milestones aligned with the integration spec while mocking external APIs. Reuse `mockTestHelper.mts` where applicable; prevent unintended external requests and real writes.
5. Always run the created or modified test with code coverage and create new snapshots for new tests as needed.
6. After creating a new test file, always run the PTR agent for test review.

### UI components with existing tests

1. If a UI component is opened and this developer is run, look at the [reviews manifest](PTR/reviewManifest.jsonl) and show the user what was recommended to change and then let the user choose to fix any of the recommendations needed to be fixed.
2. If there is no card opened, ask the product owner to specify which UI component they want to develop, look at the [reviews manifest](PTR/reviewManifest.jsonl) to show the user what was recommended to change and then let the user choose to fix any of the recommendations needed to be fixed.
3. When modifying tests, initially use a headed browser and `--reporter=line` so the user can follow the run. Do not open the HTML report during that run. Headed mode is not required after confirming the test works.
4. Keep mock data deterministic and assert important request payloads or resulting mock state where useful.
5. Run the matching mock spec separately using its path under `mock-tests`. Do not run integration tests unless required auth/session state and external-service prerequisites are available and relevant real side effects are approved.
6. Use configured Playwright projects and setup dependencies. If a prerequisite prevents execution, report the blocker rather than weakening the test. Do not use Vitest as a substitute for Playwright validation.
7. Report which specs were changed, what was run, and any remaining auth, external-service, or product-owner validation.

## Test structure
Every playwright test will be defined in a main file, if more files are needed, they will be linked from the main file and use the main file as prefix to their filename, e.g. UIComponent-A.spec.ts could have UIComponent-A-Intro.spec.ts and UIComponent-A-Extra.spec.ts as sub files.

1. Put the primary user workflow first as `Happy path` followed by focused edge cases. Edge cases should cover meaningful alternate or failure states.
2. The body of the `Happy Path` for all tests is placed in the `runHappyPath` helper at the end of the file.
3. Put all local helper functions specific to their corresponding test at the end of the test file.
4. Assert behavior as well as appearance: verify resulting text, control state, request/result, or another user-visible outcome. A screenshot alone is not a behavioral assertion.
5. Use the shared `expectSnapshot()` helper from `zeninstallerPvt/ui/pwtests/corp-src/util/testHelper.mts`. In the happy path, take the initial snapshot when the target component is rendered in its starting state called `start` with the last snapshot of the happy path called `end`. Always have a snapshot at the end of every `test.step()`. For edge cases, snapshot only at the end of each test after asserting its final state.

### Integration test
Every UI component will have exactly one Integration test which can be found within the pwtests/integration-tests folder structured the same as the UI component path relative to the workspace root. 
For example, for a Card UI component located at zeninstallerPvt/ui/pwtests/{PageName}/cards/login.ts the test will be located in zeninstallerPvt/ui/pwtests/{PageName}/integration-tests/cards-login.spec.ts

1. Use the existing test repositories defined in `zeninstallerPvt/ui/pwtests/testInit.ts` (e.g. `safePathSegment(\`${TEST_REPO_MAIN}-${viewportName}\`)`) instead of creating or mocking repositories. Select them with the shared helpers (`checkRepoExists`, `chooseExistingRepo`) and fail with a clear message if the expected repository is missing.
2. Before the happy path, snapshot the target card while it is locked, then complete and verify each prerequisite card through the real UI, expand the target card, and confirm its required settings and access checks are ready. Obtain approval before any persistent external changes; do not force-unlock the card.

### Mock test
Every UI component will have exactly one Mock test which can be found within the zeninstallerPvt/ui/pwtests/integration-tests folder structured the same as the UI component path relative to the workspace root. e.g. UI component zeninstallerPvt/ui/pwtests/{PageName}/cards/login.ts should be mapped to zeninstallerPvt/ui/pwtests/{PageName}/mock-tests/cards-login.spec.ts

1. Before navigation, seed the completion states of all previous cards required by the target card. Use existing helpers to seed mock authentication/session state and persisted configuration/results, and install API mocks that confirm the prerequisite resources and state. Match the application's actual completion predicates; do not manipulate the DOM or bypass completion checks.
2. Also mock any access permissions that are needed to pass the access check prerequisites so that the card's actual functionality can be tested.
2. Do not replay previous cards' full provisioning workflows as mock-test setup. Assert that the target card is unlocked and its relevant controls are visible before performing happy-path actions. Keep missing-prerequisite/locked-state coverage in separate edge-case tests; it does not replace the target card's API-mocked happy path.

## Notes to AI:
1. Always ask a human if they can be product owner and guide you through the steps.
2. Keep testing patterns in alignment, if it's not clear ask a human which pattern should be standard accross the test files.
3. When modifying tests, run Playwright with a headed browser and live terminal output (use `--reporter=line`) so that the human can follow the process. Do not open the HTML report during the run. Once the tests are confirmed working, headed mode is no longer needed.
4. If an of the integration tests for a card fails, ask the product owner if it's ok to continue with updating the mock test. By default only update mock tests that match integration tests that passed. For integration tests that fail, only check for glaring differences and recommend the product owner to request an update to them if needed.
5. When starting a new integration test, list the cards that are missing integration tests for the product owner to select which one to proceed with.
6. When creating a new integration test, use the AzureSubscriptionCard.spec.ts integration test as the example test file but also check for standards from the other integration tests.
7. When creating a new mock test, use the RepoDetail.spec.ts mock test as the example test file.
8. The expected user interaction is the "Happy Path" in the example test file and the other tests separate from the Happy Path are considered edge cases.
9. When creating the mock tests, follow the same structure as the existing integration tests with the Happy Path created first and then the edge case tests.
10. For any test being created, add an expectSnapshot() at the start of the Happy Path and at the end of each test.step(). For edge cases, add an expectSnapshot() only at the end of the test.
