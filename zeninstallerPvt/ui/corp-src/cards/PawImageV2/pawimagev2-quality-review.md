# PawImageV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** `usePawImageV2.ts` derives completion from deployment status and gates deployment on `access.status === "ready"`; verify failed reads and missing write access independently.
- **Implementation unverified — shared boundary:** Deployment behavior uses `usePrivAvdDeployV2` and related shared UI; confirm explicit approval, contract and ownership.
- **Partially implemented:** Azure and hook tests are local; verify required unit, integration and UI cases. Earlier findings below were not revalidated; tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` registered; `BaseCard`, `blockedIntro={<Intro />}`, `CardEntrypointProps`; default export only.
- Exact hook shape test (`test/usePawImageV2.test.tsx:133`); `CollapsiblePanel`; no styling violations.
- Local `api.ts`, `azure.ts`; card-specific `pawImageAccess` permissions.

## Gaps and required changes

1. **Raw exception text** (`usePawImageV2.ts:204`): `galleryLocationQuery.error?.message ?? packageAccountQuery.error?.message` is used as card error. Map through a formatter.
2. **No correlation ID**: create in the Build/Run click; pass through `api.ts`, `azure.ts` and token requests.
3. **Shared deployment code**: `PrivAvdDeployContent`, `usePrivAvdDeployV2` (shared with AvdGalleryV2/PawDeployV2); needs approval or localisation.
4. **No console error logging** (`consoleErr=0`).
5. **Hook return type** in `usePawImageV2.ts`; move to `types.ts` with JSDoc.
6. **Title constant** is `PRIVAVD_IMAGE_TITLE` in `config.ts`, not `cardTitle` in `stateMachine.ts`.
7. **Legacy shared hooks**: `useAzureTokenV2`, `useGithubVariablesV2`, `useAzureCardAccessV2`.
