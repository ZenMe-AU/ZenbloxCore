# GitHub Variables and AppContext Refactor Plan

## Status

Planning document. No refactor has been implemented yet.

## Goal

Make ownership of GitHub environment variables explicit and prevent cards from depending directly on another card's persistence details. Keep variable names local to the card that owns and writes them. When another card genuinely needs a value, publish only the required typed data through an explicit AppContext contract.

This should make an unpublished cross-card dependency visible during development and force an intentional decision about whether to extend the producer's contract.

## Design direction

- Keep the existing per-card AppContext registry as the cross-card contract.
- Publish ordinary shared data under the owning card's entry as a small, typed, semantic projection (for example, `cards[ownerCardId].published.domainName`), declared through that card's `SharedCardDataById` augmentation.
- Do not add a flat, top-level bag of all GitHub variables or use an open-ended `Record<string, string>` for cross-card data.
- Keep GitHub variable key names and producer-specific persistence logic inside the owning card's folder. Consumers should depend on published meaning, not another card's GitHub variable names.
- Publish only values that have a real cross-card consumer. Keep private state and callbacks out of AppContext.
- Treat GitHub variables required by remote workflows as an explicit GitHub integration contract. AppContext publication does not replace values that the workflow itself must read.
- Where a GitHub variable is consumed by a workflow or another external system, add a comment next to its definition in the owning card identifying the dependency and where to update it if the variable is renamed.
- A workflow consuming another card's variable does not grant its card permission to update that variable. By default, only the owning card writes it.

## Secret exceptions

Secret sharing is exceptional and should be strongly discouraged. If a concrete use case cannot avoid sharing a secret, represent it as an explicitly named, strongly typed string in a separate top-level AppContext secret section. Do not place secrets in the ordinary per-card publication or in a generic map. Document why the secret must cross the boundary and which cards may consume it.

Do not change the existing MSAL flow as part of this refactor. Azure Login publishes account identity metadata and the selected tenant, not access tokens. Other cards use the shared MSAL helper to acquire tokens for their own scopes; tokens are not passed through AppContext.

## Work plan

1. **Inventory variables and ownership**
   - Find every GitHub variable key, read, write, editor, and consumer.
   - Identify the owning card from the code that creates or edits the value.
   - Record direct cross-card reads and distinguish UI/configuration reads from values required by GitHub workflows.
   - Identify secrets and verify whether each really must cross a card boundary.

2. **Define typed publications**
   - For each cross-card value, define the smallest semantic shape on its owning card's `SharedCardDataById` entry.
   - Record consumers and define missing/loading/null behavior.
   - Keep each card's publication separate and statically typed; adding a new dependency must require an explicit contract change.
   - Exclude sensitive values unless an approved secret exception applies.

3. **Move variable definitions into owner folders**
   - Move each GitHub variable key definition to the card that owns and writes it.
   - Update that card's reads, writes, editors, and tests to use its local definitions.
   - Remove central or shared variable-key definitions after their references have migrated.

4. **Replace cross-card persistence reads**
   - Change consumers that read another card's GitHub variables to consume that card's typed AppContext publication.
   - Keep direct GitHub variable access for values the consumer itself owns.
   - Preserve direct GitHub variable requirements of remote workflows as read-side integration contracts. Document each external dependency in a comment beside the variable definition in its owning card, identifying where a rename must also be made. This does not authorize one card to write another card's variables.
   - Keep the existing MSAL identity and token-acquisition flow unchanged.

5. **Update design rules and verify**
   - Document variable ownership, typed publication, workflow-boundary exceptions, and the secret exception in the card design rules.
   - Add or update focused tests for publication and consumers.
   - Run the relevant tests and type-check.
   - Search for variable keys outside their owning card, untyped cross-card reads, and remaining consumers that reach into another card's GitHub persistence.

## Completion criteria

- Each GitHub variable has a documented owning card and its key definition is in that card's folder.
- Each variable consumed by an external system has a comment beside its definition identifying that dependency and where to update it when renamed.
- Cross-card consumers use a typed AppContext publication unless the value is an explicit GitHub workflow integration requirement or an approved secret exception.
- AppContext does not become a general-purpose variable or secret bag.
- New cross-card data requirements require an explicit, typed publication change.
- Existing MSAL behavior is unchanged, and no access token is published through AppContext.

## Cross-card updates

Cross-card writes are not part of this refactor. Do not add a generic API that lets a card update another card's GitHub variables by key. If a concrete use case later requires a cross-card update, treat it as a separate design decision: define a narrow, typed request for an owner-approved operation, keep validation and persistence with the owner, and require clear user confirmation for the write. Do not expose the operation as an AppContext callback or allow unattended arbitrary writes.
