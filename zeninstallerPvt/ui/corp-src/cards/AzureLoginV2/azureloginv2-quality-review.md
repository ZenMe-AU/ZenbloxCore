# AzureLoginV2 Quality Review

## 2026-12-18 boundary and access review

- **Partially implemented:** The card has local `README.md`, `TECHNICAL_DESIGN.md`, `business-context.md` and state, consent and hook tests. Verify unit, integration and UI cases and documented approval of shared dependencies.
- **Implementation unverified:** `consent.ts` collects published read and write scopes together. Assess how read-only card verification should work with the existing combined initial-consent design and this card's documented bootstrap exception.
- Earlier findings below are historical and have not been revalidated in this review. Tests were not run.

Reviewed against [card_design_rules.md](../card_design_rules.md) and the card's own [README](./README.md) and [TECHNICAL_DESIGN.md](./TECHNICAL_DESIGN.md). Summary: [summary-card-quality-review.md](../summary-card-quality-review.md). Static review only; lint/tests not run.

## Alignment

- Documented consent bootstrap exception (consent requested without precheck, advance notice, silent rechecks).
- Friendly tenant/AADSTS mapping (`useAzureLoginV2.ts:133-140`) avoids raw trace blobs.
- Correlation ID created for tenant listing and logged (`useAzureLoginV2.ts:167-171`).
- Rich console logging; local `consent.ts` and `tenant.ts`; granted-consent status is minimal and links to API permissions.
- Exact shape test exists in the state-machine/lifecycle tests.

## Gaps and required changes

1. **Named export** `export function CardContentMain` (`AzureLoginV2.tsx:54`); the implementation module should expose only the default export. Keep it private and test through the entrypoint.
2. **Entrypoint style** (`:307`): `export default function AzureLoginV2(props)` wraps a separate `CardEntrypoint`; use a single `CardEntrypoint` with `export default CardEntrypoint`.
3. **Correlation ID only partial**: other user actions (sign in, consent, tenant selection, sign out) do not create/pass IDs; extend to MSAL requests and Graph calls.
4. **Hook return type** in `useAzureLoginV2.ts`; move to `types.ts` and add JSDoc.
5. **Prerequisites/Results**: no `CollapsiblePanel`; fine if the card has no results, but document that choice.
6. **`fontSize="inherit"` on icons** is not `sx`, so compliant; no action.
