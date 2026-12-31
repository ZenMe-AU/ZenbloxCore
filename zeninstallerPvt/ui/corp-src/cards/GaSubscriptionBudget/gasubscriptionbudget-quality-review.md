# GaSubscriptionBudget Quality Review

Reviewed against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md).

## Gaps and roadmap

- **Atomic implementation unit:** BaseGithubActions plus both consumers, GaCloudFront and GaSubscriptionBudget, must change together for shared naming, lifecycle and prerequisite-contract updates. Migrate the whole unit in one implementation step, with no backwards-compatibility layer.
- **Card-chaining lifecycle:** The specialized BaseGithubActions model starts loading, but it is still fed `unmet` by the old shared resolver, which cannot distinguish pending from settled unmet cards. This card needs no separate state-machine implementation; apply the shared pending gate in `useBaseGithubActionsMachine`.
- **Scope-explicit names:** The atomic shared migration must use `cardPrereqIds` for card-level IDs and `actionPrereqDefs`/`actionPrereqAssessment`/`assessActionPrereqs` for action requirements. Update this definition and tests together, with no compatibility aliases.
- **Force-unlock:** This card has no extra local lifecycle implementation beyond the specialized shared behavior. Force-unlock may bypass settled unmet card prerequisites only while the actual lifecycle is blocked, must not bypass pending/unregistered/loading prerequisites, and must clear as soon as the actual lifecycle leaves blocked.
- **Tests:** [GaSubscriptionBudget.test.ts](./test/GaSubscriptionBudget.test.ts) must add or retain coverage that the card publishes loading initially, remains loading for unregistered/loading prerequisites, becomes blocked only after settled incompleteness, resolves after settlement, and cannot force-unlock through pending prerequisites.
- **Shared workflow:** Deploy guidance, plan-input comparison, report reads, deploy-access handling, diagnostics, section isolation and the plan-run link affect this card. Track their implementation and shared tests in the [BaseGithubActions quality review](../../components/baseGithubActions/basegithubactions-quality-review.md).
- **Card-specific coverage:** [GaSubscriptionBudget.test.ts](./test/GaSubscriptionBudget.test.ts) checks the card definition, access declaration and entrypoint. Add card-owned integration and UI coverage for budget access and editing `CONTACT_EMAILS`, including failed saves and changed-input recovery; include the required UI snapshots. Avoid duplicating shared workflow tests.

## Alignment and verification

The [entrypoint](./GaSubscriptionBudget.tsx) delegates to BaseGithubActions, and [config.ts](./config.ts) owns the card definition and registered card ID.
