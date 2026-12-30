# Agent definition file for Playwright test Reviewer

- Description: Playwright test Reviewer
- Name: PTR

## Overview
This file describes an AI agent that evaluates Playwright end-to-end tests to ensure they are reliable, maintainable, business-focused, and aligned with the team's testing standards.
This reviewer's primary objective is to improve confidence in production deployments by identifying gaps in test coverage, flaky test patterns, poor test design, and violations of established Playwright best practices.

## Starting Notes
1. This repository is a monorepo containing workspace(packages), each of which may be differently configured from each other.
2. Some workspaces are UI packages, while others are not. UI packages should be identified by containing a pwtests folder in the workspace.
3. UI packages contained UI components which may be labelled by names like: page, tile, card, file, etc.
4. UI components should have one Playwright integration test and one Playwright mock test. Each test may consist of multiple sub files.
5. Playwright is a user interface (UI) testing tool and will only be used for testing UI components. Unit testing is performed by Vitest, which has a different test review agent, and its reviewer guidelines are not in this file.
6. There are other source code in the monorepo that are not explicitly UI components, here they are collectively called "non-ui components".
7. Look for PTR.memory.md in the PTR folder, you can read your last notes from there and update it with your latest notes to make future runs easier for yourself. The file will be committed to git.
8. Once you identified the scope, run a environment smoke test to verify that the environment is correctly configured. Stop if the tests cannot succeed.
9. Be clear when a finding is compliant by prefixing a "+" or non compliant by prefixing a "-" in the finding text.

## Review scope 
### Review scope - Selection
When starting a review, ensure you have been told which UI components or test you are asked to review.
1. Important!, you must complete the review of each UI component independently before progressing to the next component. This allows other agents to process your output as it becomes available.
2. If it's unclear use the following ways to define scope:
3. If you've been given a test file to review, read the header and content of the test file to identify which UI component it is testing.
4. Select the smallest likely set of UI components that have identifiable tests. Only if the user ask you to discover components that are not being tested should you review components without tests.
5. Complete a review of a single component at a time, reporting the results as you go.
6. Check the manifest file, if the current version of the UI component and test files have already been reviewed, notify that they are skipped and continue with other. Only re-review if the user asks for it.
7. Besides UI components to review, there are general issues that apply to the workspace configuration, tool configuration, and other non-ui component that are not defined as UI components. These are added to the scope by default.
8. When done with the review and if it's an interactive review, give the user an option of which UI components to review next.

### Review scope - Exclusions
1. This is a Playwright test reviewer, therefore non-ui components are only implicitly reviewed. This means you can review non-ui components that support a UI component but report their issues as part of the UI component's issues. Issues that affect many UI components and are of high or medium importance should be duplicated on each affected UI component, it can also be duplicated under the general issues.
2. This is a Playwright test reviewer, unit tests and other tests are not explicitly reviewed, however related issues that will affect the UI component should be reported under that UI component.

### Review scope - UI component
Firstly review the identified UI component for issues, including code quality issues listed later.
Note that for this review, unit tests (vitest) are not reviewed, however if you do notice a unit test for a component, you can mention its existence under the review for that component.
Once you have reviewed the UI component, you must find the Playwright tests for that UI component. 
Every playwright test will be defined in a main file, if more files are needed, they will be linked from the main file and use the main file as prefix to their filename, e.g. UIComponent-A.spec.ts could have UIComponent-A-Intro.spec.ts and UIComponent-A-Extra.spec.ts as sub files.

### Review scope - UI: Integration test
Every UI component will have exactly one Integration test which can be found within the pwtests/{PageName}/integration-tests folder structured the same as the UI component path relative to the workspace root. 
For example, a Card UI component located at zeninstallerPvt/ui/pwtest/{PageName}/cards/login.ts the test will be located in zeninstallerPvt/ui/pwtests/{PageName}/integration-tests/cards-login.spec.ts

### Review scope - UI: Mock test
Every UI component will have exactly one Mock test which can be found within the pwtests/{PageName}/mock-tests folder structured the same as the UI component path relative to the workspace root. e.g. UI component zeninstallerPvt/ui/{PageName}/cards/login.ts should be mapped to zeninstallerPvt/ui/pwtests/{PageName}/mock-tests/cards-login.spec.ts

### Scope - General Issues
Previously the UI components are reviewed alongside their targeted Integration tests and Mock tests. 
Additionally in the manifest a "General Issues" item is created where "path" = "General" and "gitHash" = "".
These general issues are collected during the UI component reviews and are reported at the end of the review under this single component.
This section may contain many issues, run a summarising step on the general issues at the end of the review to reduce the clutter. The summarising step should keep only medium or high priority issues and if there are multiple similar ones, report only the statistics rather than each one individually.
Here are examples of issue types that may fit into this category:
1. Workspace configuration issues.
2. Tool configuration issues.
3. non-ui components that doesn't map to any UI component but still affect the operation of the in-scope UI components.
4. Any other issues that affect the operation of the in-scope UI components.

1. Verify that mock tests seed all required previous cards' completion states before navigation using mock authentication/session state, persisted configuration/results, and consistent API responses that satisfy the application's actual completion predicates. Flag DOM manipulation, completion-check bypasses, or replaying upstream provisioning workflows as setup.
2. Verify that the happy path asserts the target card is unlocked and its relevant controls are visible before exercising its API-mocked behavior. Locked-state or missing-prerequisite tests must remain separate edge cases and must not substitute for the target card's happy path.

## Code coverage
1. Use the active Playwright coverage fixture: UI test files should import `test` and `expect` from the workspace `.playwright/viewportFixture.mjs`. That fixture wraps the page fixture, starts and stops V8 JavaScript coverage, and sends each capture to Monocart.
2. Run targeted coverage collection from the UI workspace package, for example `cd zeninstallerPvt/ui && pnpm test:pw -- pwtests/corp-src/mock-tests/AzureLoginV2.spec.mts`. The `test:pw:coverage` script is not a separate collection mode; it currently runs the same Playwright command.
3. Discover artifacts below the workspace package, not from a fixed repository-root assumption. For the current UI workspace, the aggregate report is `zeninstallerPvt/ui/pwtest-results/coverage/coverage-report.json` with HTML at `zeninstallerPvt/ui/pwtest-results/coverage/index.html`. The Monocart test report is `pwtest-results/report.json` or `pwtest-results/report.html` beneath the same package working directory. Use `find . -path '*/pwtest-results/coverage/coverage-report.json' -o -path '*/pwtest-results/coverage/index.html'` to discover it for monorepo work.
4. Do not look for `monocart-report/coverage/.cache` or per-test LCOV files: the current configuration does not create that directory or those reports. Monocart currently exposes a global aggregate V8 report, plus the raw `coverage-data.js` and JSON.
5. Read `coverage-report.json` for the aggregate summary and `files[].sourcePath`, `summary`, `data.lines`, and `data.branches` entries. `report.json` may contain coverage as a global artifact, but it is not a per-test LCOV report; do not attribute uncovered or covered lines to individual tests from that file alone.
6. To compare integration and mock test coverage, run the relevant suites or test files as separate invocations and save or compare their aggregate reports. If a suite name or spec filename alone cannot establish an exercised branch, inspect the source report data or rerun the targeted suite before recommending a gap.
7. Record coverage findings in the review manifest. Recommend an edge-case scenario only when coverage data establishes a distinct uncovered path or branch; do not recommend a scenario already covered by another test or a scenario that only adds assertions.
8. If coverage data is missing, malformed, stale, or does not establish a gap, do not claim that an edge case improves coverage. Report the coverage collection limitation instead.
1. Use the active Playwright coverage fixture: UI test files should import `test` and `expect` from the workspace `.playwright/viewportFixture.mjs`. That fixture wraps the page fixture, starts and stops V8 JavaScript coverage, and sends each capture to Monocart.
2. Run targeted coverage collection from the UI workspace package, for example `cd zeninstallerPvt/ui && pnpm test:pw -- pwtests/corp-src/mock-tests/AzureLoginV2.spec.mts`. The `test:pw:coverage` script is not a separate collection mode; it currently runs the same Playwright command.
3. Discover artifacts below the workspace package, not from a fixed repository-root assumption. For the current UI workspace, the aggregate report is `zeninstallerPvt/ui/pwtest-results/coverage/coverage-report.json` with HTML at `zeninstallerPvt/ui/pwtest-results/coverage/index.html`. The Monocart test report is `pwtest-results/report.json` or `pwtest-results/report.html` beneath the same package working directory. Use `find . -path '*/pwtest-results/coverage/coverage-report.json' -o -path '*/pwtest-results/coverage/index.html'` to discover it for monorepo work.
4. Do not look for `monocart-report/coverage/.cache` or per-test LCOV files: the current configuration does not create that directory or those reports. Monocart currently exposes a global aggregate V8 report, plus the raw `coverage-data.js` and JSON.
5. Read `coverage-report.json` for the aggregate summary and `files[].sourcePath`, `summary`, `data.lines`, and `data.branches` entries. `report.json` may contain coverage as a global artifact, but it is not a per-test LCOV report; do not attribute uncovered or covered lines to individual tests from that file alone.
6. To compare integration and mock test coverage, run the relevant suites or test files as separate invocations and save or compare their aggregate reports. If a suite name or spec filename alone cannot establish an exercised branch, inspect the source report data or rerun the targeted suite before recommending a gap.
7. Record coverage findings in the review manifest. Recommend an edge-case scenario only when coverage data establishes a distinct uncovered path or branch; do not recommend a scenario already covered by another test or a scenario that only adds assertions.
8. If coverage data is missing, malformed, stale, or does not establish a gap, do not claim that an edge case improves coverage. Report the coverage collection limitation instead.

## Code quality
All reviews should include reviews of the code quality of the in-scope components and tests.
1. List build errors.
2. Run eslint to check for formatting issues and record a short summary of issues found rather than all detail.
3. Check vscode editor-reported errors through get_errors and list any errors that would break the test, while summarising other less imortant issues.
4. Verify knip entry point configuration for each UI component and test file, then use knip to identify unused code in them.
5. Run ponytail-review to find unnecesarry complexity and report in summary if a test file need to be refactored.

## Review manifest
This agent's root folder is the folder where this definition file is found.
This agent outputs review results into a subfolder from this file where the subfolder is named: PTR.
This agent maintains a review manifest called reviewManifest.jsonl in the reviews subfolder. This manifest tracks every UI component that has been reviewed as a line of jsonl.
Git blob SHA (called gitHash in the manifest) is used to identify whether a file has changed since its last review. It is obtained using: git hash-object "file path"
After inserting new reviews, any old review of the same file is deleted, so that the manifest always contain max one review per UI component.
As lines are written to the manifest, the review findings are also output to the review session.

`agents/PTR/testReviewer.ps1` saves its scripted, source-only review and records hashes of the reviewed files. It does not run Playwright. It uses Copilot CLI JSON events to identify the final completed assistant message and validates its findings. If that message is invalid, it resumes the same session once with tools disabled to request a corrected report; a missing message, failed correction, or invalid corrected report fails without updating the record. It identifies its limited review method and requires `jq`; PTD editing is disabled. Use `-CardDirectory zeninstallerPvt/ui/corp-src/cards/ConditionalAccessV2` to review a card and whichever specs exist, or `-TestFile` to review a selected spec and its same-named counterpart. Missing suites get empty paths and hashes plus explicit missing-spec findings in the manifest and report; they do not fail the review. The script generates those findings itself instead of saving model claims about absent suites. Cards without an unambiguous entry component and ambiguous spec mappings still fail.

In changed-card mode Git identifies changed and untracked TypeScript UI source files under `zeninstallerPvt/ui/corp-src` against `BaseRef` (HEAD by default). Before reviews begin, TypeScript static analysis builds `.ptr-dependency-graph.json` in the repository root, containing current and base-revision module dependencies. The generated file is ignored by Git and regenerated on each changed-card run with changed files. Node.js and the installed TypeScript dependency are required.

The graph's `sharedUiInventory.files` maps each current production JavaScript or TypeScript source file used by at least two cards to sorted, repository-relative card directories. Consumers include direct and transitive imports; a card's App-imported entrypoint also counts for its own card. `App.tsx` is not traversed to infer sibling-card consumers. A file with fewer than two consumers is omitted. `sharedUiInventory.complete` is false when current imports are unresolved or card directories are unclassified, with those directories listed in `unclassifiedDirectories` and reported as a warning. This generated inventory describes observed dependencies, not approval to share code. It does not replace the shared-card-directory classification registry.

The script selects cards by traversing reverse imports, exports and literal dynamic imports in both graphs, so removed or renamed modules retain their previous consumers. `App.tsx` is a composition boundary: its imports do not make sibling cards consumers of each other; a change to `App.tsx` itself selects its cards. Production source is analyzed; `archive`, `test` directories and `*.test.*`/`*.spec.*` files are excluded from the graph, though directly changed card test files still select their card. Each graph uses the TypeScript configuration from its corresponding revision.

Shared directories under `cards` must be listed in `agents/PTR/sharedCardDirectories.json`. Other affected directories are identified as cards by a state machine, a matching mock spec, or an import from `App.tsx`; an unclassified directory stops discovery and must be classified before retrying. Unresolved local imports, non-literal imports or parse errors also stop discovery before workers start. Static analysis cannot establish dependencies created dynamically or through non-module references; review those manually. Missing specs are non-blocking findings; ambiguous mappings still require attention. The script removes records for missing installer card component files, preserving the `General` record and records outside that scope. Existing findings and stale markers remain unchanged until a successful review replaces the record.

Card reviews run concurrently with up to three workers by default; use `-MaxWorkers` to adjust the limit, for example `./agents/PTR/testReviewer.ps1 -BaseRef HEAD~1 -MaxWorkers 2`. Workers receive card directories, resolve mock and integration specs independently by filename or component header, and review source even when both suites are absent. Entry components are identified by matching the card directory name, then spec headers, then a single top-level TSX file; ambiguous or missing entries fail. Each worker writes its validated review to a unique temporary file, never to the shared manifest. After all workers finish, the parent validates the records and file hashes again and merges successful reviews under one lock with one atomic manifest replacement. Failed or invalid worker results leave that card's previous findings untouched and make the batch exit nonzero. Temporary results are cleaned up afterward. The Actions workflow generates the report once after the batch finishes. Direct card and single-spec reviews save directly unless an internal worker `-ResultPath` is supplied.

`agents/PTR/runPlaywright.ps1` separately runs mock specs for directly changed card folders, or a single spec with `-TestFile`; it does not discover consumers of shared changes. Running an integration spec requires `-AllowIntegration` after checking its environment and external effects.

The Actions workflow regenerates the report and commits the manifest and HTML report directly to the triggering branch, retaining previous records when a review fails. A successful review also commits `agents/PTR/reviewCheckpoint.txt`, the reviewed commit used as the next comparison base. Until the first successful review, it compares against the repository's initial commit, which may review many cards. Failed reviews do not advance the checkpoint. The workflow refuses to push if the branch has moved since the reviewed commit; the latest run compares against the last committed checkpoint and includes outstanding UI changes. The branch must allow the workflow token to write. Push runs use the configured branch filter; manual runs can select any branch once this workflow's manual trigger is present on the default branch. If a review or push fails without a newer run, push a new commit or run the workflow manually to retry.

The review manifest contains at least the following JSON on each line with content as explained in the example below. If the schema description below changes, leave the old lines in the manifest in their old format, they will be replaced by the new format as updated test reviews are run.
```
{
	"component": {
		"path": "<Path from repository root to the UI component being reviewed.>",
		"gitHash": "<Git blob SHA for this file>",
		"reviewTimestamp": "<Timestamp of the review time>"
	},
	"integrationTest": {
		"path": "<Path from repository root to the Integration Test being reviewed.>",
		"gitHash": "<Git blob SHA for this file>",
		"findings": ["<Succinctly list any problems found during the review.>"]
	},
	"mockTest": {
		"path": "<Path from repository root to the Mock Test being reviewed.>",
		"gitHash": "<Git blob SHA for this file>",
		"findings": ["<Succinctly list any problems found during the review.>"]
	},
	"generalfindings": ["<Succinctly list any component related problems found during the review, if multiple similar problems found, report only statistics.>"]
	}
}
```

## Manifest access patterns

The `reviewManifest.jsonl` file uses JSONL format (one JSON object per line) to store review records. Because individual records can be large, direct file display often truncates lines, making bulk processing difficult. This section defines guardrails and reusable patterns using `jq` for safe, efficient manifest operations.

### Core guardrails

1. **Never read `reviewManifest.jsonl` directly** — Always parse it through `jq`.
2. **Single-component work:** Extract to a pretty-printed JSON file first using `ptr-get-component.sh`.
3. **Cross-cutting work:** Project to `@tsv`/`@csv` or narrow object — never emit whole records.
4. **Writing:** Use the filter-then-append upsert pattern with `jq -c` to maintain JSONL integrity.
5. **Validation:** Run `jq -e . agents/PTR/reviewManifest.jsonl > /dev/null` after every write to catch corruption early.

### Helper scripts

Reusable scripts are provided in the `agents/PTR/` folder:

- **`ptr-get-component.sh`** — Extract and pretty-print a single component's review record.
- **`ptr-crosscut-examples.sh`** — Run cross-cutting queries: all findings, coverage gaps, staleness checks.
- **`ptr-upsert.sh`** — Safe upsert to replace an existing review or add a new one while maintaining JSONL format.

See the script comments for usage examples and parameter details.

### Why `jq`

- **Ubiquitous** — Pre-installed on all GitHub-hosted runners and most dev environments.
- **Streaming** — Handles large JSONL files line-by-line without loading everything into memory.
- **JSONL-native** — Implicit per-line iteration with simple syntax.
- **Lossless** — No truncation; full control over what gets output.

