# GaCloudFront Quality Review

**Startup-gate design (application implementation pending):** Monitoring initialisation and telemetry connectivity are application startup checks, not card prerequisites. After the application gate is implemented, remove any card-local monitoring lock or bypass and update affected tests; until then, preserve existing monitoring protection. Preserve force-unlock for settled unmet card prerequisites. Do not implement the application gate in the card. See [application startup checks](../card_design_rules.md#application-ownership-boundary).

Reviewed against the [card design rules](../card_design_rules.md) and [state and error handling guide](../STATE_AND_ERROR_HANDLING_GUIDE.md).

## Gaps and roadmap

- **Atomic implementation unit:** BaseGithubActions plus both consumers, GaCloudFront and GaSubscriptionBudget, must change together for shared naming, lifecycle and prerequisite-contract updates. Migrate the whole unit in one implementation step.
- **Card-chaining lifecycle:** The specialized BaseGithubActions model already starts loading, but the shared resolver still classifies unregistered/loading card prerequisites as unmet and the GA model currently derives `blocked` before a pending/loading gate. This card needs no separate state-machine implementation; apply the shared gate in `useBaseGithubActionsMachine`.
- **Scope-explicit names:** The unit's migration must change `prerequisiteIds` to `cardPrereqIds` for card-level IDs and `prerequisites` to `actionPrereqDefs` with assessments named `actionPrereqAssessment`/`assessActionPrereqs`. This card's `GaCardDefinition` and tests must consume those names.
- **Force-unlock:** This card has no extra local lifecycle implementation beyond the specialized shared behavior. Force-unlock may bypass settled unmet card prerequisites only while the actual lifecycle is blocked, must not bypass pending/unregistered/loading prerequisites, and must clear as soon as the actual lifecycle leaves blocked.
- **Tests:** [GaCloudFront.test.ts](./test/GaCloudFront.test.ts) must add or retain UI/integration coverage that the card is registered loading, remains loading while any card prerequisite is unregistered/loading, becomes blocked only after a settled incomplete prerequisite, and resolves after settlement. Cover the CloudFront-specific plan Graph permissions, provider/DNS access and force-unlock not bypassing pending prerequisites.
- **Shared workflow:** Deploy guidance, plan-input comparison, report reads, deploy-access handling, diagnostics, section isolation and the plan-run link affect this card. Track their implementation and shared tests in the [BaseGithubActions quality review](../../components/baseGithubActions/basegithubactions-quality-review.md).
- **Card-specific coverage:** [GaCloudFront.test.ts](./test/GaCloudFront.test.ts) checks the card definition, access declaration and entrypoint. Add card-owned integration and UI coverage for CloudFront's plan Graph permissions, provider and DNS access, including failure and recovery; include the required UI snapshots. Avoid duplicating shared workflow tests.

## Alignment and verification

The [entrypoint](./GaCloudFront.tsx) delegates to BaseGithubActions, and [config.ts](./config.ts) owns the card definition and registered card ID.
