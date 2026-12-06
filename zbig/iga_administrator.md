# IGA Administrator Process Document

## 1. Purpose and Scope

This document defines the planned IGA Administrator's responsibilities, including the removal of IGA approval from user-submitted additional business-role requests. Scope includes actor and directory administration, catalog curation, approval-policy configuration, and operation monitoring.

The IGA Administrator is a zbig governance persona. This role is distinct from a System Owner, Manager, business role or application role. The IGA Administrator does not approve user-submitted additional business-role requests; the requested role's System Owner or an explicitly assigned Delegate approves those requests. Direct System Owner grants are a separate process, and System Owners independently decide system access roles for their own systems.

## 2. Business Context Diagram

```mermaid
flowchart LR
  igaAdmin[IGA Administrator]
  owner[System Owner]
  manager[Manager]
  requester[Internal or external user]
  subgraph zbig[Planned zbig application]
    portal[React portal]
    admin[Administration and governance APIs]
    registry[System registry and approval policy]
    catalog[Business-role catalog]
    worker[Background workers]
    directory[Microsoft Entra connector]
    store[(Azure Table Storage and immutable evidence store)]
  end
  igaAdmin -->|Configure, curate, monitor and retry| portal
  owner -->|Configure ownership and approve user requests and system-role requests| portal
  manager -->|Start external invitation and approve business roles| portal
  requester -->|View assigned access and status| portal
  portal -->|Sessions, snapshots and commands| admin
  admin --> registry
  admin --> catalog
  admin --> directory
  admin -->|Queue and process work| worker
  worker -->|Provision and read back grants| directory
  registry --> store
  catalog --> store
  admin --> store
  worker --> store
  directory --> store
```

System ownership and delegates are configured in the system registry. Catalog entries map to one system and are separately validated. The inviter/Manager approves initial business roles at submission; each affected System Owner independently approves system access roles for their system. User-submitted additional-role requests are approved by the requested role's System Owner or an explicitly assigned Delegate; direct owner grants remain separate.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration | **IA02:** Manage permitted actor records and status, and bind internal actors to Members. |
| IGA Administrator | zbig system registry | **IA03:** Configure governed systems, accountable System Owners and explicit delegates. |
| IGA Administrator | zbig business-role catalog | **IA04:** Configure draft business-role mappings, requester eligibility and duration policy. |
| IGA Administrator | zbig approval policy | **IA05:** Configure the Manager route for external onboarding. |
| IGA Administrator | zbig business-role catalog | **IA06:** Validate a draft catalog entry for request paths. |
| IGA Administrator | zbig business-role catalog | **IA07:** Retire an eligible catalog entry. |
| IGA Administrator | zbig directory | **IA09:** Inspect users and displayed system-role assignments. |
| IGA Administrator | zbig operations | **IA10:** Monitor operation outcomes and retry eligible failures. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig administration and governance APIs | Sends authenticated snapshot, configuration and command requests; backend authorization determines tenant and actor scope. |
| Administration API | System registry and approval policy | Persists systems, ownership, delegates, actors, identity bindings and onboarding routing. |
| Governance configuration API | Business-role catalog and Entra connector | Persists draft mappings and validates mapped group and application-role definitions. |
| Governance workflow | Entra connector | Writes or removes request-specific grant reasons and verifies provider outcomes after approvals. |
| zbig API | Durable workers | Queues asynchronous onboarding, governance allocation, lifecycle and retry work. |
| Durable workers | Azure Table Storage and immutable evidence store | Persist workflow state, operation outcomes, reconciliation data and attributable evidence. |

Provider and source integrations, permissions, and evidence retention are deployment-design decisions.

## 4. Process Flows

### IA02: Manage Actors and Identity Bindings

```mermaid
flowchart TD
  A[IGA Administrator opens actor administration] --> B[Load actors and eligible directory users]
  B --> C{Action}
  C -->|Create or update permitted actor| D[Set persona, person and active status]
  C -->|Bind internal actor| E[Select active Internal User actor and enabled Member]
  C -->|Update directory profile or status| F[Select directory user and allowed change]
  D --> G[Validate tenant, persona and concurrency]
  E --> H[Validate identity type, uniqueness and existing bindings]
  F --> I[Validate directory update]
  G --> J{Valid?}
  H --> J
  I --> J
  J -->|No| K[Reject and correct or reload]
  J -->|Yes| L[Persist change and attributable evidence]
```

Internal actor binding associates the actor with a Member; it does not grant access or prove the human's real-world identity. External actors link to their Guest when the invitation is accepted.

### IA03: Configure System Ownership and Delegates

```mermaid
flowchart TD
  A[IGA Administrator opens system administration] --> B[Create or edit governed system]
  B --> C[Specify system and service-principal information]
  C --> D[Assign one active accountable System Owner]
  D --> E[Optionally assign explicit system delegates]
  E --> F{Assignments and concurrency valid?}
  F -->|No| G[Reject and correct or reload]
  F -->|Yes| H[Persist system, owner and delegates]
  H --> I[System is available for catalog configuration]
```

Delegates may be configured in the system registry. For onboarding system access, only a Delegate explicitly assigned to the affected system may provide independent owner-side approval, and only when the inviter/Manager is also that system's owner; the Delegate must differ from the inviter/Manager and External User. For user-submitted additional-role requests, an explicitly assigned Delegate may approve for that system and must be active and independent from the requester. If no eligible owner or Delegate is available, the request remains pending or is rejected under fail-closed policy. These authorities do not extend to direct owner grants.

### IA04: Configure Draft Business Role

```mermaid
flowchart TD
  A[IGA Administrator opens catalog configuration] --> B[Create or edit a draft entry]
  B --> C[Select active system and configure mapped groups and optional app roles]
  C --> D[Set requester eligibility and default and maximum duration]
  D --> E[Resolve owner from system registry and validate input]
  E --> F{Input, system and concurrency valid?}
  F -->|No| G[Reject; correct or reload]
  F -->|Yes| H[Ensure mapped group and application-role definitions]
  H --> I[Persist draft mapping and policy versions]
  I --> J[Submit draft for validation - IA06]
```

The catalog design must specify whether role-only mappings are permitted, how mapping validation is performed, and how catalog status and system ownership are versioned and coordinated.

### IA05: Configure External-Onboarding Manager Route

```mermaid
flowchart TD
  A[IGA Administrator opens approval configuration] --> B[Select active Manager for external onboarding]
  B --> C{Manager and policy version valid?}
  C -->|No| D[Reject and correct or reload]
  C -->|Yes| E[Persist Manager route and policy version]
  E --> F[Future external onboarding proposals use current route]
```

This setting identifies the responsible Manager for external onboarding. The Manager is the inviter and approves initial business roles at submission; it is not a separate approval stage. It does not route user-submitted additional-role requests, which resolve the requested role's System Owner and explicitly assigned Delegates. Direct System Owner grants do not use this route.

### IA06: Validate Draft Catalog Entry

```mermaid
flowchart TD
  A[IGA Administrator selects draft entry] --> B[Check active system and accountable owner]
  B --> C[Check owner status and mapped groups]
  C --> D[Check configured app roles belong to selected system]
  D --> E[Check eligibility and duration settings]
  E --> F{All checks pass?}
  F -->|No| G[Reject validation and resolve prerequisites]
  F -->|Yes| H[Set entry status to validated]
  H --> I[Entry may be used in eligible request paths]
```

Validation makes a catalog entry requestable subject to current authorization and policy checks; it does not grant access.

### IA07: Retire Catalog Entry

```mermaid
flowchart TD
  A[IGA Administrator selects catalog entry] --> B{Entry already retired?}
  B -->|Yes| C[Reject command]
  B -->|No| D[Check active governance assignments and pending governance requests]
  D --> E{Blocking governance records exist?}
  E -->|Yes| F[Reject retirement and resolve blockers]
  E -->|No| G[Set catalog status to retired]
  G --> H[Entry is no longer available for new validated-role requests]
```

The guard is scoped to governance records; it is not a complete inventory of onboarding grants or external access. Retirement does not delete role definitions or itself revoke grants.

### IA09: Inspect Directory Users and System Roles

```mermaid
flowchart TD
  A[IGA Administrator opens directory view] --> B[API authorizes active actor]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show users and their displayed application roles]
```

The view should distinguish effective role display from separate grant reasons and disclose connector coverage. It must not be presented as a complete inventory of target-system access unless the configured providers support that coverage.

### IA10: Monitor and Retry Eligible Operation

```mermaid
flowchart TD
  A[IGA Administrator inspects operation status] --> B{Failed and eligible for retry?}
  B -->|No| C[Continue monitoring or resolve prerequisite]
  B -->|Yes| D[Recheck related request or assignment, policy, mapping and retry limit]
  D -->|Invalid| E[Reject retry]
  D -->|Valid| F[Requeue operation]
  F --> G[Worker reconciles and retries provider work]
  G --> H{Read-back verified?}
  H -->|Yes| I[Record verified outcome]
  H -->|No or unknown| J[Retain pending, unknown or failed state]
```

Retries are bounded. Unknown outcomes are reconciled before missing grant reasons are written again; failed writes or read-back are not reported as verified.

## 5. Controls and Limitations

- The backend must enforce tenant and authenticated-actor scope, approval independence, ownership, eligibility and current policy. Identity assurance and authentication requirements are defined with the identity-provider design.
- The Manager approves initial business roles at submission for external onboarding and internal-user requests; for internal requests, the Manager must be authorized and independent of the subject. Each affected System Owner independently approves system access roles. Internal Member creation waits until all affected system-role decisions resolve.
- User-submitted additional-role requests receive one approval from the requested role's System Owner or an explicitly assigned Delegate; the requester cannot approve their own request. System Owners may separately grant roles directly for owned systems. No Manager or IGA Administrator approval stage applies to either additional-role path.
- System, ownership, catalog, approval policy and governance transactions are stored separately; changes across them are not one atomic transaction.
- Catalog retirement checks specified governance records and does not prove that every onboarding or external access path is removed.
- Provider read-back must be authoritative for the connector's declared scope. The product must distinguish incomplete effective-access visibility from verified outcomes and retain immutable evidence under an approved retention policy.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [Systems and system roles process](system_roles.md) and [business roles process](business_roles.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Access review process](access_review.md) and [assignment process](assignment.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), and [request use case](additional_business_role_request_use_case.md)
- [User self-service process](user_self_service.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](proposed_entra_implementation.md)
- [System Owner onboarding decisions](system_owner.md#so02-decide-onboarding-owner-stage)
