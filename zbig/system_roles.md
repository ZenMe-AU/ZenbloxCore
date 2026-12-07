# Systems and System Roles Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This document defines governed systems and system roles, including independent System Owner decisions during external onboarding and manager-relationship-authorized internal-user creation, plus owner grants of additional business roles.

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
  manager[Internal user recorded in managerIdentityId]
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
  manager -->|Start onboarding for managed people and approve business roles| portal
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
  system -->|Has one or more| owner[System owners]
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

Each action ID has a matching process flow in section 4. Manager relationship updates are described in section 5.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration, catalog and governance | **S01-S04, S14:** Configure systems and role definitions; create roles from valid mappings or remove roles from the catalog; monitor and retry eligible operations (shared flow AR03). |
| System owner | zbig governance | **S06:** Grant an additional business role for an owned system to an existing internal or external user (shared flow BR01). |
| Internal user or External user | zbig governance | **S07:** Request an additional business role for themselves (shared flow BUR01). |
| System Owner other than the requester | zbig governance approvals | **S08:** Approve or reject the request for an owned system (shared flow BUR02); this is the only approval stage. |
| Internal user matching subject's managerIdentityId | zbig onboarding | **S09:** Select and approve business roles and select separate system access roles for an external-user case. |
| Internal user matching subject's managerIdentityId | zbig internal-user onboarding | **S16:** Submit an internal-user request and approve business roles at submission. |
| External user | zbig onboarding | **S10:** Accept the invitation required for onboarding role fulfillment. |
| System owner | zbig onboarding approvals | **S11:** Independently approve or reject system access roles for an owned system. |
| System Owner other than the managing internal user and subject | zbig internal-user approvals | **S16:** Independently approve or reject system access roles in an internal-user request. |
| System owner | zbig governance | **S12:** Attest or revoke a mapped assignment for an owned system (shared flow AR01). |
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
| zbig background worker | Workflow services and Azure Table Storage | Processes queued operations, retry and reconciliation state. |
| zbig API and connectors | Azure Table Storage and immutable evidence store | Persist systems, definitions, users, policies, requests, grant reasons, operations and attributable evidence. |

Provider coverage, permissions, read-back guarantees, and evidence retention must be decided for each governed system.

## 4. Process Flows

### S01: Configure a System

```mermaid
flowchart TD
  A[IGA Administrator opens system administration] --> B[Create or update system]
  B --> C[Select one or more active System Owners]
  C --> D{Assignments and concurrency valid?}
  D -->|No| E[Reject and correct or reload]
  D -->|Yes| F[Persist system, service principal and owner identities]
  F --> G[System can be selected in role configuration - S02]
```

### S02: Configure System-Role Mapping

```mermaid
flowchart TD
  A[IGA Administrator creates or edits a candidate definition] --> B[Select active system and provide at least one group]
  B --> C[Optionally enter application-role values for that system]
  C --> D[Set eligibility; owner comes from system registry]
  D --> E{Input, system and concurrency valid?}
  E -->|No| F[Reject and correct or reload]
  E -->|Yes| G[Ensure groups and app-role definitions for service principal]
  G --> H[Save candidate mapping and catalog policy]
  H --> I[Increment mapping version when mapped groups or app roles change]
  I --> J[Make candidate available for validation - S03]
```

Candidate definitions are not business roles and cannot be selected. The display name of a seeded application role is its configured value. Catalog mappings, system ownership and identity manager relationships are stored separately and are not one atomic cross-table transaction.

### S03: Validate Candidate and Create Business Role

```mermaid
flowchart TD
  A[IGA Administrator selects candidate definition] --> B[Check active system and owner]
  B --> C[Check active System Owners and mapped groups]
  C --> D[Check each app role exists on selected service principal]
  D --> E[Check eligibility settings]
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

Internal Member accounts link to their human identities during [internal-user onboarding](internal_user.md#i02-request-and-create-internal-user). External Guest accounts link to their human identities on invitation acceptance. Account-to-identity links do not themselves grant application roles. Users may request additional business roles for themselves through S07; a System Owner may separately grant roles through S06.

### S06: Grant Additional Business Role

Shared flow: [BR01: Grant Additional Business Role to an Existing User](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). The System Owner assigned to the business role's system may initiate this separate direct grant.

### S07: Request Additional Business Role

Shared flow: [BUR01: Request Additional Business Role](additional_business_role_request_use_case.md#bur01-request-additional-business-role). An internal or external user can request an existing business role for themselves; a System Owner independent from the requester approves through BUR02.

### S08: System Owner Decision

Shared flow: [BUR02: Approve or Reject the Request](additional_business_role_request_use_case.md#bur02-approve-or-reject-the-request). The requester cannot approve their own request; no separate manager-relationship or IGA Administrator approval follows.

### S09: Select Business Roles and System Access Roles for Onboarding

```mermaid
flowchart TD
  A[Internal user recorded in managerIdentityId starts external case] --> B[Select existing business roles and separate system access roles]
  B --> C{Manager relationship, case, mappings and system owners valid?}
  C -->|No| D[Reject input or resolve prerequisites]
  C -->|Yes| E[Managing internal user approves business roles at submission]
  E --> F[Issue invitation and route each system's roles to an independent assigned System Owner]
  F --> G[Each owner decides only their own system's roles - S11]
  F --> H[External user accepts - S10]
  H --> I[Create Guest and link identity]
  I --> J[Apply managing user's approved business roles]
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

The managing internal user's approval covers business roles only. A business-role-only invitation needs no owner stage. System Owners approve system access roles independently; a rejection for one system does not block approved roles for another. Both grant types wait for invitation acceptance. The owner-side approver must differ from the managing internal user and External User. If the managing internal user is also one of the affected system's owners, another assigned owner decides; if none is independent, only that system's roles remain pending.

### S10: Accept External Invitation

```mermaid
flowchart TD
  A[External user opens invitation] --> B[Enter required profile details]
  B --> C{Invitation and identity manager relationship valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link Guest account to human identity]
  F --> G[Apply managing user's approved business roles]
  F --> H[Apply system roles already approved by their owners]
  G --> I[Keep pending system decisions independent]
  H --> I
```

### S11: Decide Onboarding Approvals

```mermaid
flowchart TD
  A[Independent System Owner opens the system-role request] --> B{Assignment, independence, policy and case valid?}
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

Each distinct affected system has one decision, even when several system roles target it. A rejection applies only to that system's roles and does not block approved roles for other systems. The owner-side approver must differ from the managing internal user and the external-user subject. Any assigned System Owner who meets this independence check may decide. If the managing internal user is also an owner, another assigned owner must decide; if no independent owner is available, that system's roles remain pending.

### S16: Decide Internal-User System Access Roles

```mermaid
flowchart TD
  A[Internal user recorded in managerIdentityId submits request and approves business roles] --> B[Route system access roles to each affected system's owners]
  B --> C[Independent System Owner checks scope, policy and request version]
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

Each distinct affected system has one decision, regardless of how many roles target it. A rejection applies only to that system's roles; approved roles for other systems remain eligible. The authenticated internal user must match the subject identity's managerIdentityId and differ from the subject; self-approval is rejected. The owner-side approver must also differ from that managing internal user and subject. If the managing internal user is also an affected System Owner, another assigned owner must decide; otherwise the request stays pending. S16 does not wait for invitation acceptance because no invitation is sent; I02 creates the Member only after all system-role decisions resolve. This internal-request gate is separate from S11's external invitation acceptance gate.

### S12: Attest or Revoke Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same application role remain. The action revokes a governance assignment, not an independently selected app-role definition. Outcomes for assignments without directory backing are not provider verification.

### S14: Monitor and Retry Failed Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

### S15: Inspect Directory Roles

```mermaid
flowchart TD
  A[IGA Administrator or System owner opens directory] --> B[API authorizes directory read for active identity]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show each user's application roles and systems]
```

This directory read returns tenant users for authorized Administrators and System owners; it is not filtered to only systems owned by the System owner. The display does not enumerate separate grant reasons for the same role.

## 5. Controls and Limitations

- A system role is scoped by tenant and service principal; a business role maps to a system and may bundle groups and application roles. Neither grants the System owner persona.
- The backend must check authenticated identities, tenant scope, ownership, approval independence, eligibility and current policies. Governance commands use idempotency keys and snapshot versions; stale writes are rejected.
- For external onboarding and internal-user requests, the authenticated internal user whose identity matches the subject's `managerIdentityId` approves business roles at submission. Each affected System Owner independently approves or rejects only system access roles for their system; the managing user cannot approve that system access. If the managing user is an assigned System Owner, another assigned System Owner independent from the managing user and subject must decide. Internal Member creation waits until all affected system-role decisions resolve.
- External onboarding creates and links the Guest on invitation acceptance. A separate internal-user request sends no invitation, creates the Member after all decisions resolve, and removes a selected Guest only after Member creation and verification.
- Policy, system ownership and governance state require coordinated version checks so concurrent changes cannot silently invalidate commands. Removing a business role from the catalog is distinct from deleting an application role or revoking existing grants.
- Provider reads, writes and evidence must reflect the declared connector scope. Unsupported access paths remain unresolved and must not be reported as removed; decision and operation evidence must be immutable and attributable.

## 6. References

- [Target system architecture](target_system_architecture.md), [business roles process](business_roles.md), [internal user process](internal_user.md), and [external user process](external_user.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), [request use case](additional_business_role_request_use_case.md), and [user self-service process](user_self_service.md)
- [Access review process](access_review.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](proposed_entra_implementation.md)
