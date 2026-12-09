# Manager Relationship and Activities Process

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Automated role and assignment expiry is out of scope. Do not treat it as production-ready.

## 1. Purpose and Scope

This document defines how a manager relationship is established during onboarding and how managers act after that relationship exists. A person onboarding request is submitted by an authenticated internal user; before the subject identity is created, that submitter is not the subject's manager. The request records `submittedByIdentityId`. When onboarding creates a new subject identity, it sets that identity's `managerIdentityId` to the submitter's identity ID. Once that relationship is persisted, the submitter is the subject's manager and can perform manager activities for that identity.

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

### M05: Attest in a Required Access Review

Shared process: [AR02: Manager Attests a Managed Person's Assignment](access_review.md#ar02-manager-attests-a-managed-persons-assignment). The acting internal user must match the subject's current `managerIdentityId`. This activity is available only after that relationship exists, is required only when specified by the review, and is additional to the System Owner's decision.

## 5. Controls and Limitations

- A new onboarding submitter is not the subject's Manager before the subject identity exists. Do not require `managerIdentityId` to authorize onboarding; record `submittedByIdentityId` separately.
- When onboarding creates a new subject identity, set `managerIdentityId` to the authenticated submitter's identity ID as part of identity creation. The submitter becomes Manager only after that link is persisted.
- For an existing identity selected through a Guest account, do not replace its current Manager implicitly. Process any manager change through the authoritative relationship-update flow.
- Manager activities require a current, same-tenant relationship to an active internal identity. Recheck that relationship when authorizing manager-specific commands, including required access-review attestation.
- Changes to the manager relationship do not retroactively alter onboarding approvals, completed attestations, or existing access grants. Pending manager activities use the current relationship; access removal requires its own authorized workflow.
- Approval and identity-link evidence are distinct from provisioning outcomes. Provider write and read-back results remain separately visible.

## 6. References

- [External User process](external_user.md)
- [Internal User process](internal_user.md)
- [System Owner process](system_owner.md)
- [Access review process](access_review.md)
- [Documentation index](README.md)
