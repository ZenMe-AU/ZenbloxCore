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
    entraConnector[Microsoft Entra connector]
    state[(Azure Table Storage and immutable evidence store)]
  end
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID portal]
    graphApi[Microsoft Graph API]
  end
  internalUser -->|Request a manager change or, after manager-linking, perform manager activities| portal
  external -->|Request a manager change and use assigned access| portal
  external -->|Accept onboarding invitation| entraPortal
  owner -->|Decide system access and review owned-system assignments| portal
  portal -->|Authenticated snapshots and commands| api
  api -->|Create identity and set managerIdentityId from submitter| state
  api -->|Record proposed manager changes and approval decisions| state
  api -->|Persist cases, requests, decisions and operations| state
  api -->|Queue provisioning and verification| worker
  api -->|Read invitation status and identity| entraConnector
  entraConnector <-->|Microsoft Graph requests and responses| graphApi
  worker --> state
```

The two internal-user arrows represent the same person at different stages. Manager activities are available only after the subject identity has been created and linked to that person's identity.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

| User | System | Description |
| --- | --- | --- |
| Internal or external identity | zbig identity governance | **M03:** Request a change to its own manager relationship; the proposed manager must approve before the change is applied. |
| Manager of an existing identity | zbig access review | **M05:** Provide manager attestation when an access review requires it. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated onboarding and manager-activity commands; the API checks tenant, acting identity and any current manager relationship required by the activity. |
| zbig API | Manager-change approval workflow | Records a self-requested manager change and routes it to the proposed manager; applies it only after that manager approves. |
| zbig API | Azure Table Storage and evidence store | Persists submitter identity, manager links and versions, pending manager-change requests, decisions, lifecycle events and attributable evidence. |
| zbig onboarding and governance workflows | Provider connectors | Applies approved grants and reports verified or failed fulfillment outcomes. |

## 4. Process Flows

### M03: Maintain Manager Identity Association

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Internal or external identity requests a change to its own manager] --> B[Resolve authenticated subject and proposed Manager identity]
  B --> C{Subject scope and proposed Manager valid?}
  C -->|No| D[Reject request]
  C -->|Yes| E[Record pending request; keep current manager unchanged]
  E --> F[Route approval task to proposed Manager]
  F --> G{Proposed Manager approves?}
  G -->|No| H[Reject request; retain current manager]
  G -->|Yes| I[Recheck subject, proposed Manager and relationship version]
  I --> J{Still valid and current?}
  J -->|No| K[Reject as stale; retain current manager]
  J -->|Yes| L[Apply managerIdentityId and increment relationship version]
  L --> M[Record attributable evidence]
  M --> N[Re-evaluate pending manager activities against current link]
  end
```

An internal or external identity may request a change only to its own manager relationship. The proposed `managerIdentityId` must identify a different, active internal identity in the same tenant. The current manager remains in effect while the request is pending and if the proposed manager rejects it. Only approval by the proposed Manager applies the change; the approval must be checked against the current relationship version so a stale request cannot overwrite a later change. A relationship change does not retroactively rewrite completed approvals or attestations and does not automatically remove grants; access changes use their own authorized workflows.

### M05: Attest in a Required Access Review

Shared process: [AR02: Manager Attests a Managed Person's Assignment](access_review.md#ar02-manager-attests-a-managed-persons-assignment). The acting internal user must match the subject's current `managerIdentityId`. This activity is available only after that relationship exists, is required only when specified by the review, and is additional to the System Owner's decision.

## 5. Controls and Limitations

- A new onboarding submitter is not the subject's Manager before the subject identity exists. Do not require `managerIdentityId` to authorize onboarding; record `submittedByIdentityId` separately.
- When onboarding creates a new subject identity, set `managerIdentityId` to the authenticated submitter's identity ID as part of identity creation. The submitter becomes Manager only after that link is persisted.
- For an existing identity selected through an External User account, do not replace its current Manager implicitly. The identity can request a change through M03, and the proposed Manager must approve before it is applied.
- Manager activities require a current, same-tenant relationship to an active internal identity. Recheck that relationship when authorizing manager-specific commands, including required access-review attestation.
- Changes to the manager relationship do not retroactively alter onboarding approvals, completed attestations, or existing access grants. Pending manager activities use the current relationship; access removal requires its own authorized workflow.
- Approval and identity-link evidence are distinct from provisioning outcomes. Provider write and read-back results remain separately visible.

## 6. References

- [External User process](external_user.md)
- [Internal User process](internal_user.md)
- [System Owner process](system_owner.md)
- [Access review process](access_review.md)
- [Documentation index](../../README.md)
