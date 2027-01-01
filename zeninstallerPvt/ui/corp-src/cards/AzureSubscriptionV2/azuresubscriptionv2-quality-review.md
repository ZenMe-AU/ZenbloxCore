# AzureSubscriptionV2 Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Static review against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md). Card tests were run on 2026-12-18 (`pnpm exec vitest run corp-src/cards`); this card's tests pass.

## Confirmed gaps

1. **Card-chaining lifecycle**: [stateMachine.ts](./stateMachine.ts) starts with `blocked` and [useAzureSubscriptionV2.ts](./useAzureSubscriptionV2.ts) derives `blocked` from `prerequisitesMet` before the shared pending result is known. Change the initial lifecycle to `loading`; after the shared migration, gate lifecycle resolution with `pendingCardPrereqIds`, and apply the existing subscription priorities only after Azure Login and Repo settle. A settled unmet card prerequisite is `blocked`.
   - Local task: publish `loading` on first registration, keep it for unregistered/loading direct and transitive prerequisites, then preserve existing loaded/error/selection/saved/unsaved behavior in [useAzureSubscriptionV2.ts](./useAzureSubscriptionV2.ts) and [stateMachine.ts](./stateMachine.ts).
   - Test: first publication loading; Azure Login and Repo unregistered/loading; one settles incomplete; both settle complete; subscription load and save behavior remain unchanged.
2. **Scope-explicit identifiers**: consume `cardPrereqData`, `unmetCardPrerequisites`/`actualUnmetCardPrereqIds` and keep `unmetCardPrerequisites` in card state/UI. There is no action-prerequisite field on this card's BaseCard contract.
3. **Force-unlock**: this card has no card-local controlled override. It needs no override implementation; tests must confirm BaseCard cannot release pending card prerequisites and cannot expose the subscription UI as available data until the upstream cards settle.
4. **Failed variable read described as a mismatch**
   - When the GitHub variable read fails, `saved` is false ([useAzureSubscriptionV2.ts:144-145](./useAzureSubscriptionV2.ts#L144-L145)), so the lifecycle becomes `unsaved` with the summary "Doesn't match what's saved to GitHub" ([useAzureSubscriptionV2.ts:160](./useAzureSubscriptionV2.ts#L160)) and `differsFromGithub` is true ([useAzureSubscriptionV2.ts:155](./useAzureSubscriptionV2.ts#L155)).
   - The Results panel shows the load error ([AzureSubscriptionV2.tsx:168](./AzureSubscriptionV2.tsx#L168)), but the summary and save hint claim a difference that was never read. Distinguish a failed read from a successful read with different values.
2. **Logging in render**: `friendlySubsError` calls `console.error` with the raw message ([useAzureSubscriptionV2.ts:60-62](./useAzureSubscriptionV2.ts#L60-L62)) and is called during render for `subsError` and `subscriptionsRefreshError` ([useAzureSubscriptionV2.ts:103-109](./useAzureSubscriptionV2.ts#L103-L109)), so it logs on every render. Log once from the query failure and keep the formatter pure.
3. **Correlation ID**: none for subscription refresh, selection or the variable save.
4. **Error isolation**: no section or card-level error boundaries around `Intro` ([AzureSubscriptionV2.tsx:22](./AzureSubscriptionV2.tsx#L22)), `PrerequisitesPanel` ([AzureSubscriptionV2.tsx:138](./AzureSubscriptionV2.tsx#L138)), `SubscriptionSelection` ([AzureSubscriptionV2.tsx:105](./AzureSubscriptionV2.tsx#L105)), `ResultsPanel` ([AzureSubscriptionV2.tsx:156](./AzureSubscriptionV2.tsx#L156)) or the hook ([AzureSubscriptionV2.tsx:200](./AzureSubscriptionV2.tsx#L200)).
5. **Hook contract**: `UseAzureSubscriptionV2` ([useAzureSubscriptionV2.ts:54](./useAzureSubscriptionV2.ts#L54)) and `PrivateContext` are defined in the hook file, not `types.ts`; properties use `//` comments rather than JSDoc ([useAzureSubscriptionV2.ts:47-51](./useAzureSubscriptionV2.ts#L47-L51)).
6. **Tests**: the card's four test files in [test/](./test) pass. Add tests for a failed GitHub variable read (no completion, no "differs" claim), a denied subscription read, and a render failure per section.
7. **Shared code**: `useGithubVariablesV2` ([useAzureSubscriptionV2.ts:12](./useAzureSubscriptionV2.ts#L12)), `logic/search` ([useAzureSubscriptionV2.ts:13](./useAzureSubscriptionV2.ts#L13)) and the loose [cards/CloudVariableDetailV2.tsx](../CloudVariableDetailV2.tsx) ([AzureSubscriptionV2.tsx:18](./AzureSubscriptionV2.tsx#L18)).

## Confirmed alignment

- Completion requires a successful subscription read and the saved tenant and subscription matching the pick ([useAzureSubscriptionV2.ts:144-150](./useAzureSubscriptionV2.ts#L144-L150)); a denied read shows guidance rather than completing.
- `friendlySubsError` maps failures to contextual text, including subscription-access guidance ([useAzureSubscriptionV2.ts:63-70](./useAzureSubscriptionV2.ts#L63-L70)).
- Component order `Intro`, `PrerequisitesPanel`, action, `ResultsPanel`, `CardContentMain` ([AzureSubscriptionV2.tsx:189](./AzureSubscriptionV2.tsx#L189)), `CardEntrypoint`; Results opens on completion or a save mismatch ([AzureSubscriptionV2.tsx:160](./AzureSubscriptionV2.tsx#L160)).
- `cardId` and `cardTitle` in [stateMachine.ts:13-14](./stateMachine.ts#L13-L14); `permissions` published as `partial` ([useAzureSubscriptionV2.ts:182](./useAzureSubscriptionV2.ts#L182)).

**Shared precondition:** Met. The Azure Subscription tasks can proceed independently; the shared `COMPAT(prereq-names)` layer stays until every card has moved (see [CARD_CHAINING_PLAN.md](../CARD_CHAINING_PLAN.md)).
