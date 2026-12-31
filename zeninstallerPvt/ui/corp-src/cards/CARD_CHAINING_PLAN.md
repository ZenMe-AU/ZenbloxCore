# Card Chaining Implementation Plan

## Goal

Implement the registration and chained-loading rule from [card_design_rules.md](./card_design_rules.md):

- A card's first registered BaseCard lifecycle is `loading`.
- A card remains `loading` while any card-level prerequisite is unregistered or has lifecycle `loading`.
- Once all prerequisites are registered and no longer loading, the card applies its own lifecycle rules. A settled but incomplete prerequisite may then make the card `blocked`.

The pending-prerequisite gate takes precedence over card-specific lifecycle resolution. Force-unlock may bypass a settled prerequisite-completion gate, but must not bypass pending prerequisite registration/loading because prerequisite data may not yet be available.

## Findings

The shared prerequisite logic is the main change point. [`useBaseCard.ts`](../components/baseCard/useBaseCard.ts) currently returns prerequisite IDs as missing/unmet when they are unregistered or their lifecycle is anything other than `complete`. It does not distinguish a dependency that is still initializing from one that has settled incomplete. Cards that derive `blocked` from that result can therefore block before upstream cards finish loading.

[`appContext.ts`](../appContext.ts) already publishes the lifecycle supplied by each card and distinguishes an uninitialized registry entry. No registry schema change is identified; cards must supply `loading` as their first published lifecycle.

## Implementation sequence

### 1. Separate pending prerequisites from settled unmet prerequisites

Update the shared prerequisite resolver and `useCardAppContext` contract in [`useBaseCard.ts`](../components/baseCard/useBaseCard.ts):

- Report pending prerequisites separately from settled unmet prerequisites.
- Treat a prerequisite with no registered entry, `initialised: false`, or `currentBaseCardStatus === "loading"` as pending.
- Preserve the existing completion check for settled prerequisites; a registered prerequisite in any settled non-`complete` lifecycle remains unmet.
- Apply the pending gate before card-specific lifecycle priorities, including `blocked`, `complete`, `running`, and `error`.
- Preserve force-unlock behavior for settled unmet prerequisites, but do not let it bypass pending prerequisites or make unavailable prerequisite data appear available.
- Keep cycle detection and existing error reporting explicit; do not convert invalid dependency graphs into a successful or settled prerequisite result.

Add focused shared-helper tests for unregistered, loading, settled-incomplete, complete, transitive, and cyclic prerequisite graphs, plus force-unlock while prerequisites are pending.

### 2. Adopt scope-explicit prerequisite names across cards

Apply the naming convention in [card_design_rules.md](./card_design_rules.md) while updating all standard cards and BaseGithubActions consumers. Prerequisite scope is reflected in identifiers; the conceptual groups do not become a combined code object.

| Current identifier | Proposed identifier | Meaning |
|---|---|---|
| `prerequisiteIds` | `cardPrereqIds` | Declared card-level dependency IDs. |
| `unmetCardPrerequisites` | `unmetCardPrereqIds` | Currently unmet card-level dependency IDs. |
| `blockedPrerequisites` | `unmetCardPrereqIds` | BaseCard's local name for the unmet card-level IDs it displays. |
| `prerequisites` in `useCardAppContext` | `cardPrereqData` | Available data published by prerequisite cards. |
| `unmet` / `actualUnmet` in `useCardAppContext` | `unmetCardPrereqIds` / `actualUnmetCardPrereqIds` | Force-unlock-filtered and actual unmet card-level IDs. |
| `checkPrerequisites` | `checkCardPrereqs` | Shared card-level prerequisite resolver. |
| `GaCardDefinition.prerequisites` | `actionPrereqDefs` | Action-level requirement definitions. |
| `Prerequisite` and its variants | `ActionPrereqDefinition` and action-scoped variant names | Types describing action-level requirement definitions. |
| `actionPrerequisites` / `PrerequisiteAssessment` | `actionPrereqAssessment` / `ActionPrereqAssessment` | Evaluated action-level requirement result and its type. |
| `assessPrerequisites` | `assessActionPrereqs` | Action-level requirement assessment helper. |
| `cardPrereqDefs` in BaseGithubActions UI | `cardPrereqIds` | Card-level prerequisite IDs; these are IDs, not definitions. |

Update all AppContext/BaseCard contracts, card state machines and hooks, BaseGithubActions definitions/configurations/UI, and their tests at the same time. Keep action prerequisite definitions and assessments local to the relevant card/action; BaseCard does not gain an action-prerequisite field.

Because these identifiers are part of the shared AppContext/BaseCard contracts, perform the rename as one atomic migration across all publishers and consumers, with no old-name compatibility aliases. Independent card-specific lifecycle updates can then proceed separately against the settled shared contract and resolver.

### 3. Gate card lifecycle resolution on prerequisite readiness

Update each affected hook to retain/publish BaseCard `loading` while the shared result reports pending prerequisites. Only call the card's normal lifecycle resolution after pending prerequisites clear. Preserve each card's existing settled lifecycle priorities and transition guards; add transitions to/from loading where its graph does not allow the required move.

The standard BaseCard cards reviewed are:

| Card | Card ID | Required work |
|---|---|---|
| ProtoCard | `proto_card` | Apply shared pending gate; test template behavior. |
| GitHub Login V2 | `github_login_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| Azure Login V2 | `azure_login_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| Access Pass V2 | `access_pass_v2` | Apply shared pending gate; preserve settled Azure prerequisite priority; test both pending and settled-unmet outcomes. |
| Repo V2 | `repo_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| Azure Subscription V2 | `azure_subscription_v2` | Change initial lifecycle from `blocked` to `loading`; apply shared pending gate and test. |
| Azure App Registration V2 | `azure_app_registration_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| Core Infra V2 | `core_infra_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| AVD Gallery V2 | `avd_gallery_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| Create Admin Users V2 | `create_admin_users_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| Conditional Access V2 | `conditional_access_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| AWS SSO V2 | `aws_sso_v2` | Change initial lifecycle from `blocked` to `loading`; apply shared pending gate and test. |
| AWS SSO Stack V2 | `aws_sso_stack_v2` | Change initial lifecycle from `blocked` to `loading`; apply shared pending gate and test. |
| DNS Verify V2 | `dns_verify_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| Lockdown | `lockdown` | Apply shared pending gate; test initial publication and dependency wait. |
| PAW Image V2 | `paw_image_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| PAW Deploy V2 | `paw_deploy_v2` | Apply shared pending gate; test initial publication and dependency wait. |
| Private Zeninstaller V2 | `private_zeninstaller_v2` | Change initial lifecycle from `blocked` to `loading`; apply shared pending gate and test. |

The four listed state machines currently start with a non-loading BaseCard lifecycle and require an initial-state change. No other initial-lifecycle change was identified in the reviewed standard cards; they still need the shared gate and behavior tests.

### 4. Clear force-unlock when leaving blocked

Implement force-unlock cleanup in BaseCard. When the underlying BaseCard lifecycle transitions from `blocked` to any other lifecycle, BaseCard must clear the force-unlock value through the controlled setter or its local state. Do not retain a hidden override that can reactivate if the card becomes blocked again later.

Add BaseCard tests for both controlled and local force-unlock state: force-unlock a blocked card, transition its underlying lifecycle out of `blocked`, verify the override is cleared, then transition back to `blocked` and verify it stays blocked until explicitly force-unlocked again.

### 5. Cover the specialized BaseGithubActions cards

`GaCloudFront` and `GaSubscriptionBudget` use the specialized BaseGithubActions model rather than the standard card entrypoint flow. Review and apply the pending-prerequisite gate in [`useBaseGithubActionsMachine.ts`](../components/baseGithubActions/useBaseGithubActionsMachine.ts) and its lifecycle model. Test that both cards start registered as loading, stay loading while a dependency is pending, and resolve under their existing card-specific policies afterward.

Treat the shared BaseGithubActions contract and both consumers (`GaCloudFront` and `GaSubscriptionBudget`) as one implementation unit for naming, lifecycle, and prerequisite-contract changes. Update the shared BaseGithubActions types/hooks/model/UI and both cards' definitions/configurations/tests together; do not add an old-name compatibility layer.

### 6. Verify AppContext publication and card UI

No AppContext registry change is currently planned. Verify each card's first `appCtx.update(...)` publishes `currentBaseCardStatus: "loading"` and that BaseCard displays its loading state until dependencies settle. Confirm the transition to blocked occurs only after a prerequisite settles incomplete.

## Test plan and acceptance criteria

- Shared helper tests distinguish pending prerequisites from settled unmet prerequisites, including transitive dependencies and cycles.
- Each standard card's hook/state-machine tests cover first registered lifecycle `loading`, remaining loading while a dependency is unregistered/loading, and the card-specific resolution after that dependency settles.
- The two BaseGithubActions cards have equivalent coverage through their specialized lifecycle model.
- Type-checking and tests cover the prerequisite identifier rename across AppContext, all card publishers/consumers, BaseGithubActions definitions, and UI.
- When both prerequisite scopes are present, identifiers clearly distinguish `card` from `action`; no combined prerequisite group object is introduced.
- Force-unlock does not release a card from pending loading; it can override settled unmet prerequisites only while the underlying lifecycle is `blocked`.
- BaseCard clears local and controlled force-unlock state whenever the underlying lifecycle leaves `blocked`; returning to `blocked` does not restore a previous override.
- An integration test covers a chain of at least three cards: downstream cards remain loading while upstream cards are pending, then resolve in dependency order.
- Existing lifecycle and UI tests continue to pass, including the behavior and accessible loading/blocked presentation owned by BaseCard.

## Outside the card-lifecycle scope

`CloudVariableDetail`, `CloudVariableDetailV2`, `EnvSecretsDetail`, `SecretsCard`, and `StepRow` are not standalone BaseCard lifecycle cards; no independent lifecycle changes were identified for them.
