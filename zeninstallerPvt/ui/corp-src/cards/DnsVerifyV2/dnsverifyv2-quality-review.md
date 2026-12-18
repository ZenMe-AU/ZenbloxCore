# DnsVerifyV2 Quality Review

## 2026-12-18 boundary and access review

- **Implementation unverified:** `stateMachine.ts` completes on the read-back `verified` value, independently of the optional primary-domain action. Check that failed or denied Graph reads remain visible and cannot leave stale completion, and verify read scopes do not require write permission.
- **Partially implemented:** `test/useDnsVerifyV2.test.tsx` is local; verify unit, integration and UI cases and approved ownership of shared Graph, ARM and GitHub dependencies.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- `cardId` registered; `BaseCard`, `blockedIntro={<Intro />}`, `CardEntrypointProps`; default export only.
- Exact hook shape test (`test/useDnsVerifyV2.test.tsx:73`).
- Console warnings with card context; consent errors handled via `isConsentError`.

## Gaps and required changes

1. **Styling**: `fontWeight` in `sx` constants (`DnsVerifyV2.tsx:52, 88`). Use theme typography variants.
2. **Raw exception text** (`useDnsVerifyV2.ts:63, 118, 158, 181`): `messageOf(error)` is dispatched as `error`/status text and displayed (`DnsVerifyV2.tsx:135`). Map through a formatter.
3. **Consent guidance** (`useDnsVerifyV2.ts:163`): "Additional consent required — run the private hosting environment setup once…" is acceptable (no prompt), but add Entra/PIM wording if access is the cause.
4. **No correlation ID**: create on verify/refresh clicks; pass through Graph/ARM calls.
5. **Hook return type** in `useDnsVerifyV2.ts`; move to `types.ts`, add JSDoc.
6. **Panels**: no `CollapsiblePanel`; confirm whether DNS records are persisted results needing a Results panel.
7. **Shared code**: `CopyRow`, `useGithubVariablesV2`, `logic/consent`.
