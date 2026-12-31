# Card Chaining Implementation Plan

## Goal

Implement the registration and chained-loading rule from [card_design_rules.md](./card_design_rules.md):

- A card's first registered BaseCard lifecycle is `loading`.
- A card remains `loading` while any card-level prerequisite is unregistered or has lifecycle `loading`.
- Once all prerequisites are registered and no longer loading, the card applies its own lifecycle rules. A settled but incomplete prerequisite may then make the card `blocked`.

The pending-prerequisite gate takes precedence over card-specific lifecycle resolution. Force-unlock may bypass a settled prerequisite-completion gate, but must not bypass pending prerequisite registration/loading because prerequisite data may not yet be available.

## Findings

The shared resolver in [`useBaseCard.ts`](../components/baseCard/useBaseCard.ts) returns `pendingCardPrereqIds` (unregistered or loading, ignores force-unlock) alongside `unmetCardPrerequisites`, which still includes the pending IDs. Cards must therefore check `pendingCardPrereqIds` first.

The AppContext registry mechanism is unchanged. Its published card-level dependency field is now `cardPrereqIds`; every card must publish `[]` for a known leaf and `loading` as its first registered lifecycle.

## Implementation sequence

### 1. Shared resolver and BaseCard foundation — complete

The shared prerequisite resolver and `useCardAppContext` contract in [`useBaseCard.ts`](../components/baseCard/useBaseCard.ts) now:

- Return `pendingCardPrereqIds` for unregistered or loading IDs; `unmetCardPrerequisites` still includes them.
- Keep `cardPrereqData` unavailable while any prerequisite is unmet, unless force-unlocked.
- Allow force-unlock to empty `unmetCardPrerequisites`; `pendingCardPrereqIds` is unaffected.
- Preserve recursive traversal and reject self-dependencies without treating a cycle as success.

Shared tests cover pending IDs under force-unlock, recursive and cyclic graphs, and the compatibility store mirroring.

### 2. Scope-explicit naming — shared code complete, cards pending

The naming convention in [card_design_rules.md](./card_design_rules.md) is applied to the shared contract only. Cards and BaseGithubActions still use the old names and move one at a time (the GA unit moves together). Prerequisite scope is reflected in identifiers; the conceptual groups are not a combined code object.

A temporary compatibility layer, tagged `COMPAT(prereq-names)`, lets old and new names work side by side:

- `BaseCardContext` and published `SharedCard` entries accept `prerequisiteIds` or `cardPrereqIds`; the store saves both.
- `useCardAppContext` also returns `prerequisites`, `unmet`, `actualUnmet` and `blockedSummary`.- `checkPrerequisites` wraps `checkCardPrereqs`.

While both context names are optional, TypeScript does not flag a card that declares neither.

| Current identifier | Proposed identifier | Meaning |
|---|---|---|
| `prerequisiteIds` | `cardPrereqIds` | Declared card-level dependency IDs. |
| `blockedPrerequisites` | `unmetCardPrerequisites` | BaseCard's local name for the unmet card-level IDs it displays. |
| `prerequisites` in `useCardAppContext` | `cardPrereqData` | Available data published by prerequisite cards. |
| `unmet` / `actualUnmet` in `useCardAppContext` | `unmetCardPrerequisites` / `actualUnmetCardPrereqIds` | Unmet IDs including pending, after and before force-unlock. |
| `blockedSummary` in `useCardAppContext` | `blockedCardPrereqSummary` | Label of the first unmet prerequisite. |
| `checkPrerequisites` | `checkCardPrereqs` | Shared card-level prerequisite resolver. |
| `GaCardDefinition.prerequisites` | `actionPrereqDefs` | Action-level requirement definitions. |
| `Prerequisite` and its variants | `ActionPrereqDefinition` and action-scoped variant names | Types describing action-level requirement definitions. |
| `actionPrerequisites` / `PrerequisiteAssessment` | `actionPrereqAssessment` / `ActionPrereqAssessment` | Evaluated action-level requirement result and its type. |
| `assessPrerequisites` | `assessActionPrereqs` | Action-level requirement assessment helper. |
| `cardPrereqDefs` in BaseGithubActions UI | `cardPrereqIds` | Card-level prerequisite IDs; these are IDs, not definitions. |

Keep action prerequisite definitions and assessments local to the relevant card/action; BaseCard does not gain an action-prerequisite field.

Once every card and the GA unit use the new names, delete every `COMPAT(prereq-names)` block and its test, and make `cardPrereqIds` required again.

Card-specific lifecycle and naming updates can proceed independently.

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

### 4. Clear force-unlock when leaving blocked — complete

BaseCard clears force-unlock through the controlled setter or local state whenever the underlying lifecycle leaves `blocked`. The override cannot reactivate if the card becomes blocked again later.

Tests cover controlled and local force-unlock: leave `blocked`, confirm the override clears, then return to `blocked` and confirm it stays blocked until explicitly force-unlocked again.

### 5. Cover the specialized BaseGithubActions cards

`GaCloudFront` and `GaSubscriptionBudget` use the specialized BaseGithubActions model rather than the standard card entrypoint flow. Review and apply the pending-prerequisite gate in [`useBaseGithubActionsMachine.ts`](../components/baseGithubActions/useBaseGithubActionsMachine.ts) and its lifecycle model. Test that both cards start registered as loading, stay loading while a dependency is pending, and resolve under their existing card-specific policies afterward.

BaseGithubActions and both consumers (`GaCloudFront` and `GaSubscriptionBudget`) still use the old prerequisite names. Rename them, and make future shared lifecycle and prerequisite-contract changes, as one implementation unit.

### 6. Verify AppContext publication and card UI

The AppContext registry mechanism is unchanged; the published card-level field is `cardPrereqIds`. Verify each card's first `appCtx.update(...)` publishes `currentBaseCardStatus: "loading"` and that BaseCard displays loading until dependencies settle. Confirm the transition to blocked occurs only after a prerequisite settles incomplete.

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
