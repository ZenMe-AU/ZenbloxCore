# DnsVerifyV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **Card-chaining lifecycle**: [useDnsVerifyV2.ts](./useDnsVerifyV2.ts) sets `prerequisitesMet = !!prerequisites` and [deriveStatus](./stateMachine.ts) converts that fact to `blocked`, conflating pending with settled incompleteness.
   - Local task: gate lifecycle with `pendingCardPrereqIds` before DNS-specific blocked/checking/unverified/complete/error resolution; publish `loading` on first registration and retain loading while Azure Login, Repo, Subscription or Core Infra is unregistered/loading.
   - Test: first registration/loading; each direct prerequisite unregistered/loading/settled incomplete/complete; transitive pending chain; then the existing domain-verification lifecycle.
2. **Scope-explicit identifiers**: consume `cardPrereqData` and `unmetCardPrerequisites` rather than `prerequisites`/`unmet`; keep action-level domain consent separately scoped. Rename within this card only.
3. **Force-unlock**: this card has no local controlled override. BaseCard may override settled unmet card prerequisites only; pending/unregistered prerequisites and unavailable upstream data remain blocked and cannot enable Verify or Make primary.
4. **Read versus change access**: the domain status read (`getEntraDomain`, [api/azureGraph.ts:356](../../api/azureGraph.ts#L356)) and the verified-domain list ([api/azureGraph.ts:324-325](../../api/azureGraph.ts#L324-L325)) use `DOMAIN_SCOPES` (`Domain.ReadWrite.All`, [config/azureConfig.ts:21](../../config/azureConfig.ts#L21)). Without that write consent the card cannot read whether the domain is verified.
5. **Failed reads not distinguished**
   - Only `domainVerified` reaches `deriveStatus` ([useDnsVerifyV2.ts:92](./useDnsVerifyV2.ts#L92), [useDnsVerifyV2.ts:127](./useDnsVerifyV2.ts#L127)); a failed or consent-denied domain read gives `verified: false`, so the card shows `unverified` rather than a read failure.
   - Non-consent failures add `checkStatusError` text ([useDnsVerifyV2.ts:117-118](./useDnsVerifyV2.ts#L117-L118)); a consent failure is hidden entirely.
   - The verified-domain list returns `[]` on failure ([useDnsVerifyV2.ts:111-112](./useDnsVerifyV2.ts#L111-L112)). Keep failed and unknown reads distinct from "not verified".
3. **Raw errors**: `messageOf` returns `error.message` ([useDnsVerifyV2.ts:63](./useDnsVerifyV2.ts#L63)) for the status check ([useDnsVerifyV2.ts:118](./useDnsVerifyV2.ts#L118)), the verify action ([useDnsVerifyV2.ts:158](./useDnsVerifyV2.ts#L158)) and the primary-domain action ([useDnsVerifyV2.ts:181](./useDnsVerifyV2.ts#L181)); the UI shows them ([DnsVerifyV2.tsx:154](./DnsVerifyV2.tsx#L154), [DnsVerifyV2.tsx:221](./DnsVerifyV2.tsx#L221), [DnsVerifyV2.tsx:229](./DnsVerifyV2.tsx#L229)).
4. **Correlation ID**: none for Verify, Make primary or rechecks.
5. **Error isolation**: no section or card-level error boundaries around `Intro` ([DnsVerifyV2.tsx:21](./DnsVerifyV2.tsx#L21)), the action rows ([DnsVerifyV2.tsx:118](./DnsVerifyV2.tsx#L118)), `CardContentMain` ([DnsVerifyV2.tsx:145](./DnsVerifyV2.tsx#L145)) or the hook ([DnsVerifyV2.tsx:236](./DnsVerifyV2.tsx#L236)).
6. **Hook contract**: `UseDnsVerifyV2` is defined in [useDnsVerifyV2.ts:58](./useDnsVerifyV2.ts#L58), not `types.ts`, without JSDoc.
7. **Styling**: `dnsPanelHeadingSx` ([DnsVerifyV2.tsx:52](./DnsVerifyV2.tsx#L52)) and `toneMessageSx` ([DnsVerifyV2.tsx:88](./DnsVerifyV2.tsx#L88)) set `fontWeight` in `sx`. Use theme variants.
8. **Tests**: [test/useDnsVerifyV2.test.tsx](./test/useDnsVerifyV2.test.tsx) passes. Add tests for a denied, failed and consent-blocked domain read (no `unverified` claim, no completion), and a render failure per section.
9. **Shared code**: `CopyRow` ([DnsVerifyV2.tsx:12](./DnsVerifyV2.tsx#L12)), `useGithubVariablesV2` ([useDnsVerifyV2.ts:14](./useDnsVerifyV2.ts#L14)) and `logic/consent` ([useDnsVerifyV2.ts:15](./useDnsVerifyV2.ts#L15)).

## Verification and roadmap

- The card renders everything from `CardContentMain` ([DnsVerifyV2.tsx:145](./DnsVerifyV2.tsx#L145)); decide whether the name-server instructions ([DnsVerifyV2.tsx:190](./DnsVerifyV2.tsx#L190)) are a prerequisite panel.

## Confirmed alignment

- Completion is what Graph reports for the domain (`isVerified`, [useDnsVerifyV2.ts:88-89](./useDnsVerifyV2.ts#L88-L89)), never stored; the optional primary-domain action does not change the lifecycle.
- `cardId` and `cardTitle` in [stateMachine.ts:13-14](./stateMachine.ts#L13-L14); `permissions` published as `partial` ([useDnsVerifyV2.ts:191](./useDnsVerifyV2.ts#L191)).

**Shared precondition:** Met. DNS Verify tasks can proceed independently; the shared `COMPAT(prereq-names)` layer stays until every card has moved (see [CARD_CHAINING_PLAN.md](../CARD_CHAINING_PLAN.md)).
