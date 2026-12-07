# External User Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This document describes the fixture-mode external-user processes: onboarding initiated by the internal user recorded in the subject identity's `managerIdentityId`, invitation acceptance, initial business-role approval, system access approval, owner-granted role additions and reviews. It includes the people who initiate, approve, administer or support those processes, not only actions performed by the external user.

An external user has a human identity linked to a Guest account and an onboarding case recording the managing internal user's identity and a business purpose. A business role is a catalog entry for a governed system, mapped to directory groups and optionally that system's application roles. A system role is an application role defined on that system and is selected separately from a business role in the intended flow. Neither is a zbig governance persona or system ownership.

The identity provider, invitation delivery mechanism, provisioning permissions, and authoritative verification source are deployment-design decisions. No Internal User account is required or automatically created during external-user onboarding; this flow does not convert the Guest or create a Member. A separate request from the internal user recorded in the subject's `managerIdentityId` can link a new Member to the same human identity as a selected Guest, then disable the Guest, remove all its permissions and verify zero effective access.

A separate internal-user request may select an existing Guest to prefill person details. That request does not send an invitation; after all role decisions resolve and the Member is created and verified, both accounts are linked to the same human identity and the selected Guest is disabled and stripped of all permissions. This transition is not part of E01/E02 and does not change ordinary external-user onboarding.

## 2. Business Context Diagram

```mermaid
flowchart LR
  external[External user]
  owner[System owner]
  manager[Internal user recorded in managerIdentityId]
  igaAdmin[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    directory[Entra directory]
    state[(Azure Table Storage and immutable evidence store)]
  end
  external -->|Accept invitation and view assigned access| portal
  owner -->|Decide system access for owned systems| portal
  manager -->|Start onboarding for managed people and approve business roles| portal
  igaAdmin -->|Retry eligible operations| portal
  portal -->|Session, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read identities| directory
  worker -->|Write and verify grants| directory
  api --> state
  worker --> state
  directory --> state
```

### Business Role and System Relationship

```mermaid
flowchart LR
  person[External user] --> guest[Guest]
  person --> identity[External User identity]
  identity -->|Receives| role[Valid business role]
  role -->|Belongs to| system[Governed system]
  system -->|Has one or more| owner[System owners]
  role -->|Maps to| groups[groups]
  role -->|May map to| appRoles[system application roles]
  guest -->|Receives approved grant reasons| groups
  guest -->|Receives approved grant reasons| appRoles
```

The internal user whose identity is recorded in the external person's managerIdentityId starts the case and approves initial business roles in the same submission. System access roles are selected separately and require an independent decision from an assigned owner of each affected system. If the managing internal user is also one of the affected system's owners, another assigned System Owner must decide; without one, only that system's roles remain pending. After the Guest is created, the external user may request additional business roles through the [request process](additional_business_role_request_use_case.md#bur01-request-additional-business-role); an assigned System Owner independent from the requester decides. A System Owner can also grant an existing business role for a system they own through [BR01: Grant Additional Business Role to an Existing User](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). User status follows [US01: View Personal Status](user_self_service.md#us01-view-personal-status).

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| Internal user whose identity matches the subject's managerIdentityId | zbig onboarding | **E01:** Create an external-user case, select initial business roles and system access roles, and approve the business roles at submission. |
| External user | zbig onboarding | **E02:** Accept the invitation and provide profile details. |
| System owner | zbig onboarding approvals | **E04:** Independently approve or reject system access roles for an owned system. |
| External user | zbig governance | **E06:** Request an additional business role for themselves (shared flow BUR01); an independent System Owner decides through BUR02. |
| System owner | zbig governance | **E09:** Attest or revoke an external-user assignment for an owned system (shared flow AR01). |
| IGA Administrator | zbig administration and governance | **E11:** Monitor or retry eligible failed operations (shared flow AR03). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API checks tenant and identity scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists cases, identities, approvals, catalog entries, requests, assignments, operations and attributable evidence. |
| zbig onboarding workflow | Microsoft Entra connector | Issues invitations; acceptance creates the Guest, links the external identity and enables approved business-role and system-role grants. |
| zbig governance workflow | Provider connectors | Writes or removes mapped group and application-role grant reasons and verifies provider outcomes. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued onboarding and governance operations, retries and resulting state. |

Provider coverage, invitation delivery, read-back guarantees, and evidence retention must be defined during deployment design.

## 4. Process Flows

### E01: Invite External User and Approve Business Roles

```mermaid
flowchart TD
  A[Internal user whose identity matches managerIdentityId starts case] --> B[Enter external identity, purpose and location]
  B --> C[Select existing business roles and separate system access roles]
  C --> D{Case, roles and approvers valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Managing internal user approves selected business roles in this submission]
  F --> G[Queue invitation and per-system owner decisions]
  G --> H[Route each system's roles to an independent assigned System Owner - E04]
  G --> I[External user accepts invitation - E02]
  H --> J[Each owner decides only their system's roles independently]
  I --> K[Acceptance creates Guest and links external identity]
  K --> L[Apply managing user's approved business roles]
  K --> M{System Owner decision available for each system?}
  J --> M
  M -->|Approved| N[Apply that system's roles]
  M -->|Pending| O[Keep that system's roles pending]
  M -->|Rejected| P[Do not grant that system's roles]
  M -->|Not applicable| R[No owner decision for a business-role-only invite]
  L --> Q[Show each grant set's independent outcome]
  N --> Q
  O --> Q
  P --> Q
  R --> Q
```

The internal user whose identity matches the external identity's `managerIdentityId` approves selected business roles when submitting the invitation; there is no separate manager-relationship approval task. The managing internal user must differ from the External User. If that user also owns an affected system, another assigned System Owner decides the system access roles. If no independent owner is available, keep only that system's roles pending. Each System Owner's decision applies only to their own system: rejection does not block approved roles for another system. Business-role grants do not wait for system-owner decisions, and system-role grants do not wait for decisions about other systems; both wait until the invitation is accepted.

A business-role-only invitation needs only approval by the internal user recorded in managerIdentityId. When system access roles are selected, the independent System Owner decision for each affected system is also required; a System Owner decision is not added solely to approve business roles.

### E02: Accept Invitation

```mermaid
flowchart TD
  A[External identity opens invitation] --> B[Enter first name, surname and telephone number]
  B --> C{Invitation and identity manager relationship valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link External User identity to the Guest]
  F --> G[Apply managing user's approved business roles]
  F --> H{System Owner decision available for each system?}
  H -->|Approved| I[Apply and verify that system's roles]
  H -->|Pending| J[Keep that system's roles pending]
  H -->|Rejected| K[Do not grant that system's roles]
  H -->|Not applicable| L
  G --> L[Show scoped access and operation status]
  I --> L
  J --> L
  K --> L
```

The managing internal user's approval for selected business roles is recorded at E01 submission. There is no separate approval task.

### E04: System-Owner Onboarding Decision

```mermaid
flowchart TD
  A[Independent System Owner opens the system task] --> B[Check system assignment, approver independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Reject only this system's roles]
  D -->|Approve| F{Invitation accepted?}
  F -->|No| G[Wait for acceptance - E02]
  F -->|Yes| H[Assign this system's roles and verify read-back]
  G --> H
```

Requests spanning multiple systems require one decision per distinct affected system. A rejection affects only that system's roles; other systems continue independently. The owner-side approver must differ from the managing internal user and the external-user subject. Any assigned System Owner who meets this independence check may decide. If the managing internal user is also a system owner, another assigned owner decides; without an independent owner, that system's roles remain pending. A missing or inactive manager relationship or System Owner does not authorize fulfillment.

### E06: Request Additional Business Role

Shared flow: [BUR01: Request Additional Business Role](additional_business_role_request_use_case.md#bur01-request-additional-business-role). The external user requests a role for themselves; a System Owner independent from the requester approves through BUR02. The owner-initiated BR01 grant is a separate process.

### E09: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same group or application role are preserved. Assignments without a provider-supported identity mapping remain unverified.

### E11: Monitor and Retry Failed Governance Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

## 5. Controls and Limitations

- The internal user whose identity matches managerIdentityId approves business roles at submission; each distinct System Owner independently approves only system access for their system. The managing internal user cannot approve their own system's access; another assigned owner must decide.
- After creation, external users may request additional business roles for themselves; a System Owner independent from the requester decides. A System Owner may separately initiate a grant for a system they own. External targets must remain linked to an accepted, non-cancelled onboarding case.
- The application must link the external identity to the Guest during invitation acceptance, process each affected System Owner decision independently, and grant additional business roles only through the System Owner process.
- Provider failures, delayed work, and unknown outcomes must remain visible and must not be reported as verified. Evidence must be attributable, immutable, and retained under approved policy.
- Policy and system ownership changes must be versioned and checked when authorizing commands so that concurrent changes cannot silently invalidate an approval.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), and [user self-service process](user_self_service.md)
- [Access review process](access_review.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](proposed_entra_implementation.md)
