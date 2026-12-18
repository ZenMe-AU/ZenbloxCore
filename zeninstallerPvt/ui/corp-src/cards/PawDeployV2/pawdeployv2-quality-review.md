# PawDeployV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** `usePawDeployV2.ts` derives completion from `deployment.done` and gates deployment on `access.status === "ready"`; verify denied reads and write-check failures independently.
- **Implementation unverified — shared boundary:** Deployment behavior uses `usePrivAvdDeployV2` and related shared UI; confirm explicit approval, contract and ownership.
- **Partially implemented:** The hook test is local; verify required unit, integration and UI cases. Earlier findings below were not revalidated; tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` registered; `BaseCard`, `blockedIntro={<Intro />}`, `CardEntrypointProps`; default export only.
- Exact hook shape test (`test/usePawDeployV2.test.tsx:94`); `CollapsiblePanel`; no styling violations.
- Permissions declared from card-specific `pawDeployAccess`.

## Gaps and required changes

1. **No correlation ID**: create in the Deploy click and pass through `usePrivAvdDeployV2`, token requests and logs.
2. **Shared deployment code**: `PrivAvdDeployContent` (`components/PrivAvdDeployCard`) and `usePrivAvdDeployV2` carry behaviour shared with AvdGalleryV2/PawImageV2. Get explicit approval or move card-specific behaviour into the card.
3. **No console error logging** (`consoleErr=0`); add contextual logging.
4. **Hook return type** in `usePawDeployV2.ts`; move to `types.ts` with JSDoc.
5. **Title constant** lives in `config.ts` under a different name; rule asks for `cardTitle` in `stateMachine.ts`.
6. **Legacy shared hooks**: `useAzureTokenV2`, `useGithubVariablesV2`, `useAzureCardAccessV2`.
