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
    entraConnector[Microsoft Entra and provider connectors]
    store[(Azure Table Storage and immutable evidence store)]
  end
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID portal]
    graphApi[Microsoft Graph API]
  end
  igaAdmin -->|Configure, validate and monitor operations| portal
  internal -->|View assigned access and status| portal
  external -->|View assigned access| portal
  external -->|Accept onboarding invitation| entraPortal
  portal -->|Sessions, snapshots and commands| api
  api --> registry
  api --> catalog
  api --> entraConnector
  api -->|Queue and process work| worker
  worker -->|Write and read back grants| entraConnector
  entraConnector <-->|Microsoft Graph requests and responses| graphApi
  registry --> store
  catalog --> store
  api --> store
  worker --> store
  entraConnector --> store
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Manager attestation is described in the [access-review process](access_review.md#ar02-manager-attests-a-managed-persons-assignment).

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration, catalog and governance | **S01-S04:** Configure systems and role definitions; create roles from valid mappings or remove roles from the catalog. |
| External user | Microsoft Entra ID portal | Accept the invitation required for onboarding role fulfillment (shared process [E02](external_user.md#e02-accept-invitation)). |
| System owner | zbig onboarding approvals | Independently approve or reject system access roles for an owned system (shared process [SO02](system_owner.md#so02-decide-onboarding-owner-stage)). |
| System Owner other than the submitting internal user and subject | zbig internal-user approvals | Independently approve or reject system access roles in an internal-user request (shared process [SO04](system_owner.md#so04-decide-system-access-roles)). |
| System owner | zbig governance | Attest or revoke a mapped assignment for an owned system (shared process [AR01](access_review.md#ar01-review-attest-or-revoke-an-assignment)). |
| IGA Administrator or System owner | zbig directory | Inspect users and their displayed system-role assignments (shared processes [SO09](system_owner.md#so09-inspect-directory-users-and-roles) and [IA09](access_review.md#subtask-ia09-inspect-directory-users-and-system-roles)). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated system, catalog, directory, snapshot and command requests. |
| zbig governance configuration | system registry | Resolves the selected active system and its service-principal ID. |
| zbig onboarding workflow | Microsoft Entra connector | Processes confirmed Entra ID invitation acceptance, links the External User, and writes approved system-role grant reasons independently per system, then verifies them. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Waits for all system-role decisions before Internal User creation; after verification, invokes the [post-provisioning process](external_user_retirement.md) for identity association and any required External User retirement. |
| zbig governance workflow | Provider connectors | Writes or removes assignment-specific grant reasons and verifies provider outcomes. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued operations, retry and reconciliation state. |
| zbig API and connectors | Azure Table Storage and immutable evidence store | Persist systems, definitions, users, policies, requests, grant reasons, operations and attributable evidence. |

Provider coverage, permissions, read-back guarantees, and evidence retention must be decided for each governed system.

## 4. Process Flows

### S01: Configure a System

System configuration establishes the governed system and its service-principal context required for role mappings. Full system ownership configuration is defined in [IA03: Configure System Ownership](iga_administrator.md#ia03-configure-system-ownership); after the system is active, continue with S02.

### S02: Configure System-Role Mapping

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[IGA Administrator creates or edits a candidate definition] --> B[Select active system and provide at least one group]
  B --> C[Optionally enter application-role values for that system]
  C --> D[Set eligibility; owner comes from system registry]
  D --> E{Input, system and concurrency valid?}
  E -->|No| F[Reject and correct or reload]
  E -->|Yes| G[Ensure groups and app-role definitions for service principal]
  G --> H[Save candidate mapping and catalog policy]
  H --> I[Increment mapping version when mapped groups or app roles change]
  I --> J[Make candidate available for validation - S03]
  end
```

### S03: Validate Role Mapping

The IGA Administrator validates a catalog mapping against the active system, mapped identities or roles, owner state and policy. Validation and retirement rules are shared with [P04: Validate or Retire Catalog Entry](target_system_architecture.md#p04-validate-or-retire-catalog-entry).

### S04: Retire Role Mapping

The IGA Administrator retires a mapped role after active assignments and pending requests permit removal. Retire prerequisites and concurrency checks are shared with [P04: Validate or Retire Catalog Entry](target_system_architecture.md#p04-validate-or-retire-catalog-entry).

### S08: System Owner Decision

Shared process: [SO02: Decide Onboarding Owner Stage](system_owner.md#so02-decide-onboarding-owner-stage). Internal or external role decisions also use [SO04: Decide System Access Roles](system_owner.md#so04-decide-system-access-roles).

### S12: Attest or Revoke Assignment

Shared process: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Retain catalog-specific mapping and grant-reason scope in this document; use the shared process for attestation, revocation and provider-outcome rules.

### S15: Inspect Directory Roles

Shared processes: [SO09: Inspect Directory Users and Roles](system_owner.md#so09-inspect-directory-users-and-roles) and [IA09: Inspect Directory Users and System Roles](access_review.md#subtask-ia09-inspect-directory-users-and-system-roles). Directory display is scoped to the acting identity and deduplicates effective role display without replacing separate grant reasons.

## 5. Controls and Limitations

- The backend must check authenticated identities, tenant scope, ownership, approval independence (SoD), eligibility and current policies. Governance commands use idempotency keys and snapshot versions; stale writes are rejected.
- External onboarding and internal-user post-provisioning follow their shared [external-user](external_user.md) and [post-provisioning](external_user_retirement.md) processes.
- Provider reads, writes and evidence must reflect the declared connector scope. Unsupported access paths remain unresolved and must not be reported as removed; operation evidence must be immutable and attributable.

## 6. References

- [Access review process](access_review.md)
- [Documentation index](../../README.md)
- [Target system architecture](target_system_architecture.md)
