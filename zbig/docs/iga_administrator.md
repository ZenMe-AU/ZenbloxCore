# IGA Administrator Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

## 2. Business Context Diagram

```mermaid
flowchart LR
  igaAdmin[IGA Administrator]
  owner[System Owner]
  internalUser[Internal user]
  requester[Internal or external user]
  subgraph zbig[Planned zbig application]
    portal[React portal]
    admin[Administration and governance APIs]
    registry[System registry and approval policy]
    worker[Background workers]
    directory[Microsoft Entra connector]
    store[(Azure Table Storage and immutable evidence store)]
  end
  igaAdmin -->|Configure, curate, monitor and retry| portal
  owner -->|Configure ownership and approve user requests and system-role requests| portal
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

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration | **IA02:** Manage permitted identity records and status. |
| IGA Administrator | zbig system registry | **IA03:** Configure governed systems and one or more assigned System Owners. |
| IGA Administrator | zbig directory | **IA09:** Inspect users and displayed system-role assignments. |
| IGA Administrator | zbig operations | **IA10:** Monitor operation outcomes and retry eligible failures. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig administration and governance APIs | Sends authenticated snapshot, configuration and command requests; backend authorization determines tenant and identity scope. |
| Administration API | System registry and approval policy | Persists systems, ownership, identities and approval routing. |
| Governance workflow | Entra connector | Writes or removes request-specific grant reasons and verifies provider outcomes after approvals. |
| zbig API | Durable workers | Queues asynchronous onboarding, governance allocation, lifecycle and retry work. |
| Durable workers | Azure Table Storage and immutable evidence store | Persist workflow state, operation outcomes, reconciliation data and attributable evidence. |

Provider and source integrations, permissions, and evidence retention are deployment-design decisions.

## 4. Process Flows

### IA02: Manage Identities and Directory Profiles

```mermaid
flowchart TD
  A[IGA Administrator opens identity administration] --> B[Load identities and eligible directory users]
  B --> C{Action}
  C -->|Create or update permitted identity| D[Set persona, person and active status]
  C -->|Update directory profile or status| F[Select directory user and allowed change]
  D --> G[Validate tenant, persona and concurrency]
  F --> I[Validate directory update]
  G --> J{Valid?}
  I --> J
  J -->|No| K[Reject and correct or reload]
  J -->|Yes| L[Persist change and attributable evidence]
```

Internal identity-to-Member association is established automatically during [internal-user onboarding](internal_user.md#i02-request-and-create-internal-user), not by an administrator. External identities link to their Guest when the invitation is accepted.

### IA03: Configure System Ownership

```mermaid
flowchart TD
  A[IGA Administrator opens system administration] --> B[Create or edit governed system]
  B --> C[Specify system and service-principal information]
  C --> D[Assign one or more active System Owners]
  D --> E{Assignments and concurrency valid?}
  E -->|No| G[Reject and correct or reload]
  E -->|Yes| H[Persist system and owners]
  H --> I[System is available for catalog configuration]
```

### IA04: Configure Candidate Role Definition

```mermaid
flowchart TD
  A[IGA Administrator opens catalog configuration] --> B[Create or edit a candidate definition]
  B --> C[Select active system and configure mapped groups and optional app roles]
  C --> D[Set requester eligibility]
  D --> E[Resolve owner from system registry and validate input]
  E --> F{Input, system and concurrency valid?}
  F -->|No| G[Reject candidate; correct or reload]
  F -->|Yes| H[Ensure mapped group and application-role definitions]
  H --> I[Save candidate mapping and policy versions]
  I --> J[Submit candidate for validation - IA05]
```

### IA05: Validate Candidate Role Definition

```mermaid
flowchart TD
  A[IGA Administrator selects a candidate definition] --> B[Check active system, owner, mappings, eligibility and policy]
  B --> C{Validation passes and concurrency is current?}
  C -->|No| D[Reject validation; resolve prerequisites]
  C -->|Yes| E[Persist validated status and policy version]
  E --> F[Make role available for governed requests]
```

### IA09: Inspect Directory Users and System Roles

```mermaid
flowchart TD
  A[IGA Administrator opens directory view] --> B[API authorizes active identity]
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

- The backend must enforce tenant and authenticated-identity scope, approval independence, ownership, eligibility and current policy. Identity assurance and authentication requirements are defined with the identity-provider design.
- User-submitted system-access-role requests receive one approval from an assigned System Owner independent from the requester; the requester cannot approve their own request. No additional approval stage applies to these requests.
- System, ownership, catalog, approval policy and governance transactions are stored separately; changes across them are not one atomic transaction.
- System-role removal checks specified governance records and does not prove that every onboarding or external access path is removed.
- Provider read-back must be authoritative for the connector's declared scope. The product must distinguish incomplete effective-access visibility from verified outcomes and retain immutable evidence under an approved retention policy.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Access review process](access_review.md)
- [User self-service process](user_self_service.md)
- [Documentation index](README.md)
- [System Owner onboarding decisions](system_owner.md#so02-decide-onboarding-owner-stage)
