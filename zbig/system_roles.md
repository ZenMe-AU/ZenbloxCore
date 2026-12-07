# Systems and System Roles Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document defines governed systems and system roles, including independent System Owner decisions during external onboarding and Manager-requested internal-user creation, plus owner grants of additional business roles.

Here, a **system role** means an application role defined on a system's service principal. A **business role** is a requestable catalog entry for one system that maps to groups and optionally application-role values. A **System owner** is a governance persona assigned to a system, not an application role. A group is another type of mapped grant, not an application role.

### Catalog Design Decisions

- Decide whether application-role definitions are managed independently or through business-role catalog entries.
- Decide whether a catalog mapping may contain only application roles, only groups, or a combination, and define validation against the selected provider.
- Treat removing a business role from the catalog separately from deleting provider role definitions or removing existing grants; retain historical assignment references.
- Treat example systems and role values such as `Reader` as illustrative until resource owners approve the production catalog.

## 2. Business Context Diagram

```mermaid
flowchart LR
  igaAdmin[IGA Administrator]
  internal[Internal user]
  external[External user]
  owner[System owner]
  manager[Manager]
  assessor[Assessor]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    registry[system registry]
    catalog[Business-role catalog and policy]
    worker[Background worker]
    directory[Entra directory and app roles]
    store[(Azure Table Storage and immutable evidence store)]
  end
  igaAdmin -->|Configure, validate and retry eligible operations| portal
  internal -->|View assigned access and status| portal
  external -->|Accept invitation and view assigned access| portal
  owner -->|Grant business roles, approve system roles and review access| portal
  manager -->|Invite external users or request internal users; approve business roles| portal
  assessor -->|Campaign and finding commands| api
  portal -->|Sessions, snapshots and commands| api
  api --> registry
  api --> catalog
  api --> directory
  api -->|Queue and process work| worker
  worker -->|Write and read back grants| directory
  registry --> store
  catalog --> store
  api --> store
  worker --> store
  directory --> store
```

### System and Role Model

```mermaid
flowchart TD
  tenant[Tenant] --> system[Governed system]
  system -->|Identified by| principal[service principal]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  principal -->|Defines| systemRole[application role]
  business[Business-role catalog entry] -->|Belongs to| system
  business -->|Maps to one or more| group[groups]
  business -->|May map to| systemRole
  user[Member or Guest] --> assignment[Application-role grant reason]
  assignment --> systemRole
  case[Onboarding case] -->|Can justify| assignment
  governance[Governance assignment] -->|Can justify| assignment
```

The role definition records tenant, service-principal ID, role ID, value and display name. Its tenant-scoped ID is derived from the tenant, service principal and value; the same value in two systems identifies distinct roles. Each grant record identifies the user, service principal, app-role ID and source reason. The directory view deduplicates role display per user and role, while separate underlying reasons can remain.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automatic expiry and manager-association cleanup are described in section 5.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration, catalog and governance | **S01-S04, S14:** Configure systems and role definitions; create roles from valid mappings or remove roles from the catalog; monitor and retry eligible operations (shared flow AR03). |
| System owner | zbig governance | **S06:** Grant an additional business role for an owned system to an existing internal or external user (shared flow BR01). |
| Internal user or External user | zbig governance | **S07:** Request an additional business role for themselves (shared flow BUR01). |
| System Owner or explicitly assigned Delegate | zbig governance approvals | **S08:** Approve or reject the request for an owned system (shared flow BUR02); this is the only approval stage. |
| Manager, including a System Owner acting as inviter | zbig onboarding | **S09:** Select and approve business roles and select separate system access roles for an external-user case. |
| Manager | zbig internal-user onboarding | **S16:** Submit an internal-user request and approve business roles at submission. |
| External user | zbig onboarding | **S10:** Accept the invitation required for onboarding role fulfillment. |
| System owner | zbig onboarding approvals | **S11:** Independently approve or reject system access roles for an owned system. |
| System Owner or explicitly assigned Delegate for same-person conflict | zbig internal-user approvals | **S16:** Independently approve or reject system access roles in an internal-user request. |
| System owner | zbig governance | **S12:** Attest or revoke a mapped assignment for an owned system (shared flow AR01). |
| Assessor | zbig governance | **S13:** Review campaign assignments and investigate findings that may result in revocation (shared flow AS01). |
| IGA Administrator or System owner | zbig directory | **S15:** Inspect users and their displayed system-role assignments. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated system, catalog, directory, snapshot and command requests. |
| zbig governance configuration | system registry | Resolves the selected active system and its service-principal ID. |
| zbig governance configuration | Microsoft Entra and provider connectors | Checks group and application-role definitions before a candidate becomes a business role. |
| zbig onboarding workflow | Microsoft Entra connector | Creates the Guest on acceptance and writes approved system-role grant reasons independently per system, then verifies them. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Waits for all system-role decisions before Member creation; after verification, removes grants from and disables a selected Guest. |
| zbig governance workflow | Provider connectors | Writes or removes assignment-specific grant reasons and verifies provider outcomes. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued operations, expiry, retry and reconciliation state. |
| zbig API and connectors | Azure Table Storage and immutable evidence store | Persist systems, definitions, users, policies, requests, grant reasons, operations and attributable evidence. |

Provider coverage, permissions, read-back guarantees, and evidence retention must be decided for each governed system.

## 4. Process Flows

### S01: Configure a System

```mermaid
flowchart TD
  A[IGA Administrator opens system administration] --> B[Create or update system]
  B --> C[Select one active System owner and optional explicit delegates]
  C --> D{Assignments and concurrency valid?}
  D -->|No| E[Reject and correct or reload]
  D -->|Yes| F[Persist system, service principal, ownership and delegates]
  F --> G[System can be selected in role configuration - S02]
```

### S02: Configure System-Role Mapping

```mermaid
flowchart TD
  A[IGA Administrator creates or edits a candidate definition] --> B[Select active system and provide at least one group]
  B --> C[Optionally enter application-role values for that system]
  C --> D[Set eligibility and durations; owner comes from system registry]
  D --> E{Input, system and concurrency valid?}
  E -->|No| F[Reject and correct or reload]
  E -->|Yes| G[Ensure groups and app-role definitions for service principal]
  G --> H[Save candidate mapping and catalog policy]
  H --> I[Increment mapping version when mapped groups or app roles change]
  I --> J[Make candidate available for validation - S03]
```

Candidate definitions are not business roles and cannot be selected. The display name of a seeded application role is its configured value. Catalog mappings, system ownership, and the onboarding Manager route are stored separately and are not one atomic cross-table transaction.

### S03: Validate Candidate and Create Business Role

```mermaid
flowchart TD
  A[IGA Administrator selects candidate definition] --> B[Check active system and owner]
  B --> C[Check active system owner and mapped groups]
  C --> D[Check each app role exists on selected service principal]
  D --> E[Check eligibility and duration settings]
  E --> F{All checks pass?}
  F -->|No| G[Reject candidate; no business role is created]
  F -->|Yes| H[Create business role in the catalog]
```

Only a valid candidate becomes a business role eligible for request paths; creation does not assign an application role to a user.

### S04: Remove Business Role from Catalog

```mermaid
flowchart TD
  A[IGA Administrator selects existing business role] --> B[Check active governance assignments and pending governance requests]
  B --> C{Any blocking access or requests?}
  C -->|Yes| D[Reject removal; resolve them first]
  C -->|No| E[Remove role from current catalog]
  E --> F[Role is unavailable for new requests; retain historical assignment references]
```

The guard checks governance records, not a complete inventory of onboarding grants or external access. Removing a business role does not delete the underlying app-role definition or independently revoke grants.

Internal actors are automatically associated with their verified Members during [internal-user onboarding](internal_user.md#i02-request-and-create-internal-user). Association does not itself grant an application role. External actors link to their Guest on invitation acceptance. Users may request additional business roles for themselves through S07; a System Owner may separately grant roles through S06.

### S06: Grant Additional Business Role

Shared flow: [BR01: Grant Additional Business Role to an Existing User](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). The System Owner assigned to the business role's system may initiate this separate direct grant.

### S07: Request Additional Business Role

Shared flow: [BUR01: Request Additional Business Role](additional_business_role_request_use_case.md#bur01-request-additional-business-role). An internal or external user can request an existing business role for themselves; the requested role's System Owner or an explicitly assigned Delegate approves through BUR02.

### S08: System Owner Decision

Shared flow: [BUR02: Approve or Reject the Request](additional_business_role_request_use_case.md#bur02-approve-or-reject-the-request). The requester cannot approve their own request; no Manager or IGA Administrator approval follows.

### S09: Select Business Roles and System Access Roles for Onboarding

```mermaid
flowchart TD
  A[Manager starts manager-linked external case] --> B[Select existing business roles and separate system access roles]
  B --> C{Case, mappings, Manager and system owners valid?}
  C -->|No| D[Reject input or resolve prerequisites]
  C -->|Yes| E[Manager approves business roles at submission]
  E --> F[Issue invitation and route each system's roles to its owner or explicitly assigned Delegate for same-person conflict]
  F --> G[Each owner decides only their own system's roles - S11]
  F --> H[External user accepts - S10]
  H --> I[Create Guest and link actor]
  I --> J[Apply Manager-approved business roles]
  I --> K{Owner decision available for each system?}
  G --> K
  K -->|Approved| L[Apply that system's roles]
  K -->|Pending| M[Keep that system's roles pending]
  K -->|Rejected| N[Do not grant that system's roles]
  J --> O[Read back and record each grant outcome]
  L --> O
  M --> O
  N --> O
```

The inviter/Manager approval covers business roles only. A business-role-only invitation needs no owner stage. System Owners approve system access roles independently; a rejection for one system does not block approved roles for another. Both grant types wait for invitation acceptance. If the inviter/Manager also owns an affected system, an authorized Delegate explicitly assigned to that system may provide the independent owner-side approval; the Delegate must differ from the inviter/Manager and External User. If none is eligible, only that system's roles remain pending.

### S10: Accept External Invitation

```mermaid
flowchart TD
  A[External actor opens invitation] --> B[Enter required profile details]
  B --> C{Invitation and manager-linked case valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link External User actor]
  F --> G[Apply Manager-approved business roles]
  F --> H[Apply system roles already approved by their owners]
  G --> I[Keep pending system decisions independent]
  H --> I
```

### S11: Decide Onboarding Approvals

```mermaid
flowchart TD
  A[System Owner or explicitly assigned Delegate for same-person conflict opens the system-role request] --> B{Assignment, independence, policy and case valid?}
  B -->|No| C[Reject stale or invalid decision]
  B -->|Yes| D{Decision for this system}
  D -->|Reject| E[Reject this system's roles only]
  D -->|Approve| F[Approve this system's roles only]
  E --> G[Other system decisions continue independently]
  F --> H{Invitation accepted?}
  H -->|No| I[Wait for acceptance - S10]
  H -->|Yes| J[Write and verify this system's approved roles]
  I --> J
```

Each distinct affected system has one decision, even when several system roles target it. A rejection applies only to that system's roles and does not block approved roles for other systems. The owner-side approver must differ from the inviter/Manager and the external-user subject. The accountable System Owner decides unless that owner is also the inviter/Manager; then an authorized Delegate explicitly assigned to that system may decide. Delegates may approve only in this same-person conflict and must differ from both the inviter/Manager and the external-user subject. If no eligible Delegate is available, that system's roles remain pending.

### S16: Decide Internal-User System Access Roles

```mermaid
flowchart TD
  A[Manager submits internal-user request and approves business roles] --> B[Route system access roles to each affected System Owner]
  B --> C[System Owner or eligible Delegate checks scope, independence, policy and request version]
  C -->|Invalid or stale| D[Reject decision command]
  C -->|Valid| E{Decision for this system}
  E -->|Reject| F[Reject only this system's roles]
  E -->|Approve| G[Approve only this system's roles]
  F --> H{All affected system decisions resolved?}
  G --> H
  H -->|No| I[Keep request pending; do not create Member]
  I --> B
  H -->|Yes| J[Return decisions to I02 for Member creation]
```

Each distinct affected system has one decision, regardless of how many roles target it. A rejection applies only to that system's roles; approved roles for other systems remain eligible. The initiating Manager must be authorized and differ from the internal-user subject; self-approval is rejected. The owner-side approver must also differ from the Manager and subject. If the Manager is also the affected System Owner, only an explicitly assigned, active Delegate may decide, and that Delegate must differ from the Manager and subject. S16 does not wait for invitation acceptance because no invitation is sent; I02 creates the Member only after all system-role decisions resolve. This internal-request gate is separate from S11's external invitation acceptance gate.

### S12: Attest or Revoke Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same application role remain. The action revokes a governance assignment, not an independently selected app-role definition. Outcomes for assignments without directory backing are not provider verification.

### S13: Review Campaign and Findings

Shared process flow: [AS01: Plan Campaign, Assess Assignments and Investigate Findings](assessor.md#as01-plan-campaign-assess-assignments-and-investigate-findings). Campaigns include governance assignments but are not a complete independent inventory of every system-role grant.

### S14: Monitor and Retry Failed Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

### S15: Inspect Directory Roles

```mermaid
flowchart TD
  A[IGA Administrator or System owner opens directory] --> B[API authorizes directory read for active actor]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show each user's application roles and systems]
```

This directory read returns tenant users for authorized Administrators and System owners; it is not filtered to only systems owned by the System owner. The display does not enumerate separate grant reasons for the same role.

## 5. Automatic Onboarding-Case Cleanup

```mermaid
flowchart TD
  A[Accepted case expires, or a case is cancelled or explicitly expired] --> B[Remove case-specific grant reasons and disable Guest]
  B --> C[Governance worker handles affected assignment revocations - AR04]
```

Case expiry and assignment expiry must be distinct, durable workflows. Define time-zone and grace-period rules, cancellation authority, and provider verification before implementation. Accepted cases must not be exempt from expiry solely because they are active. Removing one grant reason must not remove a role still supported by another valid reason. Connector coverage must identify direct, inherited, and out-of-band access paths that cannot be observed or revoked.

## 6. Controls and Limitations

- A system role is scoped by tenant and service principal; a business role maps to a system and may bundle groups and application roles. Neither grants the System owner persona.
- The backend must check authenticated actors, tenant scope, ownership, approval independence, eligibility and current policies. Governance commands use idempotency keys and snapshot versions; stale writes are rejected.
- For external onboarding and internal-user requests, the Manager approves business roles at submission. Each affected System Owner independently approves or rejects only system access roles for their system; the Manager cannot approve that system access. Internal Member creation waits until all affected system-role decisions resolve.
- External onboarding creates and links the Guest on invitation acceptance. A separate internal-user request sends no invitation, creates the Member after all decisions resolve, and removes a selected Guest only after Member creation and verification.
- Policy, system ownership and governance state require coordinated version checks so concurrent changes cannot silently invalidate commands. Removing a business role from the catalog is distinct from deleting an application role or revoking existing grants.
- Provider reads, writes and evidence must reflect the declared connector scope. Unsupported access paths remain unresolved and must not be reported as removed; decision and operation evidence must be immutable and attributable.

## 7. References

- [Target system architecture](target_system_architecture.md), [business roles process](business_roles.md), [internal user process](internal_user.md), and [external user process](external_user.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), [request use case](additional_business_role_request_use_case.md), and [user self-service process](user_self_service.md)
- [Access review process](access_review.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](proposed_entra_implementation.md)
