# Manager Relationship and Activities Process

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Automated role and assignment expiry is out of scope. Do not treat it as production-ready.

## 1. Purpose and Scope

This document defines how a manager relationship is established during onboarding and how managers act after that relationship exists. A person onboarding request is submitted by an authenticated internal user; before the subject identity is created, that submitter is not the subject's manager. The request records `submittedByIdentityId`. When onboarding creates a new subject identity, it sets that identity's `managerIdentityId` to the submitter's identity ID. Once that relationship is persisted, the submitter is the subject's manager and can perform manager activities for that identity.

Manager is a relationship between people, not a governance persona or assignable role. A manager is an internal user whose identity is referenced by another identity's `managerIdentityId`. This relationship is distinct from business roles, system roles, and System Owner authority. For an identity that already exists, onboarding does not silently replace its manager relationship; changes are handled through the relationship-maintenance process below.

## 2. Business Context Diagram

```mermaid
flowchart LR
  internalUser[Authenticated internal user]
  external[External user]
  owner[System Owner]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    state[(Azure Table Storage and immutable evidence store)]
  end
  internalUser -->|Submit onboarding; approve initial business roles| portal
  internalUser -->|After identity creation and manager-linking, perform manager activities| portal
  external -->|Accept invitation and use assigned access| portal
  owner -->|Decide system access and review owned-system assignments| portal
  portal -->|Authenticated snapshots and commands| api
  api -->|Create identity and set managerIdentityId from submitter| state
  api -->|Persist cases, requests, decisions and operations| state
  api -->|Queue provisioning and verification| worker
  worker --> state
```

The two internal-user arrows represent the same person at different stages. Manager activities are available only after the subject identity has been created and linked to that person's identity.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

| User | System | Description |
| --- | --- | --- |
| Authenticated internal user | zbig external-user onboarding | **M01:** Submit an external-user case and approve initial business roles; when a new identity is created on acceptance, link its manager property to the submitter. |
| Authenticated internal user | zbig internal-user onboarding | **M02:** Submit an internal-user request and approve initial business roles; when a new identity is created, link its manager property to the submitter. |
| Manager of an existing identity | zbig identity governance | **M03:** Maintain or update the manager relationship through an authoritative source or approved identity-change process. |
| Manager of an existing identity | zbig lifecycle | **M04:** Respond to validated lifecycle changes affecting identities linked to them. |
| Manager of an existing identity | zbig access review | **M05:** Provide manager attestation when an access review requires it. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated onboarding and manager-activity commands; the API checks tenant, submitter identity and any current manager relationship required by the activity. |
| zbig API | Onboarding case and authoritative identity source | Uses the authenticated submitter for onboarding; sets the new identity's manager reference at creation and resolves later relationship changes from the authoritative source. |
| zbig API | Azure Table Storage and evidence store | Persists submitter identity, manager links and versions, requests, decisions, lifecycle events and attributable evidence. |
| zbig onboarding and governance workflows | Provider connectors | Applies approved grants and reports verified or failed fulfillment outcomes. |

## 4. Process Flows

### M01: Submit External User Onboarding and Approve Initial Business Roles

```mermaid
flowchart TD
  A[Authenticated internal user starts an External User case] --> B[Enter identity, purpose and location]
  B --> C[Select existing initial business roles]
  C --> D[Separately select system access roles]
  D --> E{Submitter authorized; identity and role data valid?}
  E -->|No| F[Reject or correct input]
  E -->|Yes| G[Submitter approves business roles and case records submittedByIdentityId]
  G --> H[Issue invitation]
  H --> I[Route system access roles to each affected System Owner]
  I --> J[System Owners decide independently]
  H --> K[External user accepts invitation - E02]
  J --> K
  K --> L[Create Guest and new human identity]
  L --> M[Set identity.managerIdentityId to submittedByIdentityId]
  M --> N[Apply submitter-approved business roles]
  M --> O[Apply independently approved system roles]
```

At submission, the authenticated internal user approves initial business roles as the submitter, not as the subject's Manager. The case records that submitter independently from the subject identity, which does not exist yet. On invitation acceptance, when the new identity is created, set `managerIdentityId` to the recorded submitter identity; only then does the submitter become the subject's Manager. Affected System Owners independently decide system access roles. If the submitter is also an affected System Owner, another assigned System Owner must decide; without one, only that system's roles remain pending. Business-role grants do not wait for system-owner decisions.

If acceptance resolves to an identity that already exists, do not overwrite its current manager relationship as a side effect of onboarding. Any authorized relationship change follows M03/M04. Manager-link creation or updates do not themselves grant access or remove existing grants.

### M02: Submit Internal-User Request and Approve Business Roles

```mermaid
flowchart TD
  A[Authenticated internal user starts an internal-user request] --> B{Existing External User for this person?}
  B -->|Yes| C[Select Guest from search and copy all available person details]
  B -->|No| D[Enter name, surname, telephone number and external email]
  C --> E[Select location, account status, business roles and system access roles]
  D --> E
  E --> F{Submitter authorized and differs from subject; identity, roles and uniqueness valid?}
  F -->|No| G[Reject or correct request]
  F -->|Yes| H[Submitter approves business roles and request records submittedByIdentityId]
  H --> I[Route system access roles to each System Owner]
  I --> J[System Owners decide independently]
  J --> K{All system-role decisions resolved?}
  K -->|No| L[Keep request pending; do not create Member]
  L --> J
  K -->|Yes| M{New human identity or existing Guest identity?}
  M -->|New| N[Create identity and set managerIdentityId to submittedByIdentityId]
  M -->|Existing Guest| O[Keep current manager relationship; update only through M03/M04]
  N --> P[Continue to Member creation and Guest retirement under I02]
  O --> P
```

At submission, the authenticated internal user approves initial business roles as the submitter, not as an already-existing Manager of the subject. The request records `submittedByIdentityId`; the subject may have no identity or `managerIdentityId` yet. If onboarding creates a new identity, set its `managerIdentityId` to the submitter's identity ID. If an existing Guest identity is selected, preserve its manager relationship unless an authorized update is processed through M03/M04. Each affected System Owner decides only system access roles for that system; a rejection affects only that system. The owner-side approver must differ from the submitter and subject. If the submitter is also an affected System Owner, another assigned System Owner must decide. No invitation or acceptance step applies. Member creation waits until all system-role decisions resolve; provisioning and selected-Guest retirement follow I02. Manual entry does not automatically match or retire a Guest by email. Manager activities for the new subject begin only after its identity-to-manager link is created.

### M03: Maintain Manager Identity Association

```mermaid
flowchart TD
  A[Receive authoritative manager change or approved identity update] --> B[Resolve subject identity and proposed internal Manager identity]
  B --> C{Source, tenant and identities valid?}
  C -->|No| D[Reject or hold for reconciliation]
  C -->|Yes| E[Update subject.managerIdentityId and relationship version]
  E --> F[Record attributable evidence]
  F --> G[Re-evaluate pending manager activities against current link]
```

This process maintains the identity relationship, not the onboarding submitter or approval record. The subject's current `managerIdentityId` must refer to an active internal identity in the same tenant. A relationship change does not retroactively rewrite completed approvals or attestations and does not automatically remove grants; access changes use their own authorized workflows.

### M04: Respond to Manager-Related Lifecycle Changes

```mermaid
flowchart TD
  A[HR or approved identity lifecycle event changes a Manager association] --> B[Validate event and resolve old and new Manager identities]
  B --> C{Change accepted?}
  C -->|No| D[Hold ambiguous or invalid change]
  C -->|Yes| E[Update managerIdentityId and relationship version through M03]
  E --> F[Re-route pending manager activities to the current Manager]
  F --> G[Keep completed decisions and access grants unchanged]
```

The authenticated internal submitter remains the approver recorded on an onboarding request even after becoming the subject's Manager. A later manager change does not transfer or rewrite that submitter approval. Pending access-review manager attestations must use the current relationship; other pending onboarding or business-role requests are not routed to a Manager solely because of this relationship.

### M05: Attest in a Required Access Review

Shared process: [AR02: Manager Attests a Managed Person's Assignment](access_review.md#ar02-manager-attests-a-managed-persons-assignment). The acting internal user must match the subject's current `managerIdentityId`. This activity is available only after that relationship exists, is required only when specified by the review, and is additional to the System Owner's decision.

## 5. Controls and Limitations

- A new onboarding submitter is not the subject's Manager before the subject identity exists. Do not require `managerIdentityId` to authorize onboarding; record `submittedByIdentityId` separately.
- When onboarding creates a new subject identity, set `managerIdentityId` to the authenticated submitter's identity ID as part of identity creation. The submitter becomes Manager only after that link is persisted.
- For an existing identity selected through a Guest account, do not replace its current Manager implicitly. Process any manager change through the authoritative relationship-update flow.
- Manager activities require a current, same-tenant relationship to an active internal identity. Recheck that relationship when authorizing manager-specific commands, including required access-review attestation.
- Changes to the manager relationship do not retroactively alter onboarding approvals, completed attestations, or existing access grants. Pending manager activities use the current relationship; access removal requires its own authorized workflow.
- Initial business-role approval is recorded against the authenticated onboarding submitter. System access roles require an independent decision from each affected System Owner; if the submitter is also an owner, another assigned System Owner decides.
- Approval and identity-link evidence are distinct from provisioning outcomes. Provider write and read-back results remain separately visible.

## 6. References

- [External User process](external_user.md)
- [Internal User process](internal_user.md)
- [Additional Business Role Request Process](additional_business_role_request.md)
- [Additional Business Role Request Use Case](additional_business_role_request_use_case.md)
- [System Owner process](system_owner.md)
- [Access review process](access_review.md)
- [Target blueprint](initial_blueprint.md)
