# Systems and System Roles Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

### Catalog Design Decisions

- Decide whether a catalog mapping may contain only application roles, only groups, or a combination, and define validation against the selected provider.
- Treat example systems and role values such as `Reader` as illustrative until resource owners approve the production catalog.

## 2. Business Context Diagram

```mermaid
flowchart LR
  igaAdmin[IGA Administrator]
  internal[Internal user]
  external[External user]
  owner[System owner]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    registry[system registry]
    catalog[Role catalog]
    worker[Background worker]
    directory[Entra directory and app roles]
    store[(Azure Table Storage and immutable evidence store)]
  end
  igaAdmin -->|Configure, validate and retry eligible operations| portal
  internal -->|View assigned access and status| portal
  external -->|Accept invitation and view assigned access| portal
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
  user[Member or External User] --> assignment[Application-role grant reason]
  assignment --> systemRole
  case[Onboarding case] -->|Can justify| assignment
  governance[Governance assignment] -->|Can justify| assignment
```

The role definition records tenant, service-principal ID, role ID, value and display name. Its tenant-scoped ID is derived from the tenant, service principal and value; the same value in two systems identifies distinct roles. Each grant record identifies the user, service principal, app-role ID and source reason. The directory view deduplicates role display per user and role, while separate underlying reasons can remain.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Manager attestation is described in the [access-review process](access_review.md#ar02-manager-attests-a-managed-persons-assignment).

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration, catalog and governance | **S01-S04, S14:** Configure systems and role definitions; create roles from valid mappings or remove roles from the catalog; monitor and retry eligible operations. |
| External user | zbig onboarding | **S10:** Accept the invitation required for onboarding role fulfillment. |
| System owner | zbig onboarding approvals | **S11:** Independently approve or reject system access roles for an owned system. |
| System Owner other than the submitting internal user and subject | zbig internal-user approvals | **S16:** Independently approve or reject system access roles in an internal-user request. |
| System owner | zbig governance | **S12:** Attest or revoke a mapped assignment for an owned system (shared flow AR01). |
| IGA Administrator or System owner | zbig directory | **S15:** Inspect users and their displayed system-role assignments. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated system, catalog, directory, snapshot and command requests. |
| zbig governance configuration | system registry | Resolves the selected active system and its service-principal ID. |
| zbig onboarding workflow | Microsoft Entra connector | Creates the External User on acceptance and writes approved system-role grant reasons independently per system, then verifies them. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Waits for all system-role decisions before Member creation; after verification, invokes the [post-provisioning process](external_user_retirement.md) for identity association and any required External User retirement. |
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

### S03: Validate Role Mapping

```mermaid
flowchart TD
  A[IGA Administrator selects a candidate mapping] --> B[Check active system, owner, mappings, eligibility and policy]
  B --> C{Validation passes and concurrency is current?}
  C -->|No| D[Reject validation; resolve prerequisites]
  C -->|Yes| E[Persist validated status and policy version]
  E --> F[Make mapping available for governed requests]
```

### S04: Retire Role Mapping

```mermaid
flowchart TD
  A[IGA Administrator selects a mapped role] --> B[Check active assignments and pending requests]
  B --> C{Removal prerequisites are clear?}
  C -->|No| D[Reject retirement and identify blockers]
  C -->|Yes| E[Retire mapping and increment policy version]
```

### S08: System Owner Decision

Shared process: [SO02: Decide Onboarding Owner Stage](system_owner.md#so02-decide-onboarding-owner-stage). One independent decision is recorded per distinct affected system.

### S10: Accept External Invitation

```mermaid
flowchart TD
  A[External user opens invitation] --> B[Enter required profile details]
  B --> C{Invitation and case valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create External User]
  E --> F[Link External User account to human identity]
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

Each distinct affected system has one decision, even when several system roles target it. A rejection applies only to that system's roles and does not block approved roles for other systems. The owner-side approver must differ from the submitting internal user and the external-user subject. Any assigned System Owner who meets this independence check may decide. If the submitter is also an owner, another assigned owner must decide; if no independent owner is available, that system's roles remain pending.

### S16: Decide Internal-User System Access Roles

```mermaid
flowchart TD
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

Each distinct affected system has one decision, regardless of how many roles target it. A rejection applies only to that system's roles; approved roles for other systems remain eligible. The authenticated internal submitter must differ from the subject; self-approval is rejected. The owner-side approver must also differ from the submitter and subject. If the submitter is also an affected System Owner, another assigned owner must decide; otherwise the request stays pending. S16 does not wait for invitation acceptance because no invitation is sent; I02 creates the Member only after all system-role decisions resolve. This internal-request gate is separate from S11's external invitation acceptance gate.

### S12: Attest or Revoke Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same application role remain. The action revokes a governance assignment, not an independently selected app-role definition. Outcomes for assignments without directory backing are not provider verification.

### S14: Monitor and Retry Failed Operation

The administration worklist shows operation outcomes and enables retry only when the operation remains eligible. Failed or unknown outcomes remain visible until reconciled or resolved.

### S15: Inspect Directory Roles

```mermaid
flowchart TD
  A[IGA Administrator or System owner opens directory] --> B[API authorizes directory read for active identity]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show each user's application roles and systems]
```

This directory read returns tenant users for authorized Administrators and users assigned to the owned systems for authorized System Owners. The display does not enumerate separate grant reasons for the same role.

## 5. Controls and Limitations

- The backend must check authenticated identities, tenant scope, ownership, approval independence, eligibility and current policies. Governance commands use idempotency keys and snapshot versions; stale writes are rejected.
- External onboarding creates and links the External User on invitation acceptance. A separate internal-user request sends no invitation, creates the Member after all decisions resolve, and removes a selected External User only after Member creation and verification.
- Provider reads, writes and evidence must reflect the declared connector scope. Unsupported access paths remain unresolved and must not be reported as removed; decision and operation evidence must be immutable and attributable.

## 6. References

- [Access review process](access_review.md)
- [Documentation index](../README.md)
- [Target system architecture](target_system_architecture.md)
