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
    catalog[Role catalog]
    worker[Background workers]
    entraConnector[Microsoft Entra connector]
    store[(Azure Table Storage and immutable evidence store)]
  end
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID portal]
    graphApi[Microsoft Graph API]
  end
  igaAdmin -->|Configure, curate and monitor| portal
  owner -->|Configure ownership and approve user requests and system-role requests| portal
  requester -->|View assigned access and status| portal
  portal -->|Sessions, snapshots and commands| admin
  admin --> registry
  admin --> catalog
  admin --> entraConnector
  admin -->|Queue and process work| worker
  worker -->|Provision and read back grants| entraConnector
  entraConnector <-->|Microsoft Graph requests and responses| graphApi
  registry --> store
  catalog --> store
  admin --> store
  worker --> store
  entraConnector --> store
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig system registry | **IA03:** Configure governed systems and one or more assigned System Owners. |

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

### IA03: Configure System Ownership

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[IGA Administrator opens system administration] --> B[Create or edit governed system]
  B --> C[Specify system and service-principal information]
  C --> D[Assign one or more active System Owners]
  D --> E{Assignments and concurrency valid?}
  E -->|No| G[Reject and correct or reload]
  E -->|Yes| H[Persist system and owners]
  H --> I[System is available for catalog configuration]
  end
```

## 5. Controls and Limitations

- The backend must enforce tenant and authenticated-identity scope, approval independence (SoD), ownership, eligibility and current policy. Identity assurance and authentication requirements are defined with the identity-provider design.
- User-submitted system-access-role requests receive one approval from an assigned System Owner independent from the requester; the requester cannot approve their own request. No additional approval stage applies to these requests.
- System, ownership, catalog, approval policy and governance transactions are stored separately; changes across them are not one atomic transaction.
- System-role removal checks specified governance records and does not prove that every onboarding or external access path is removed.
- Provider read-back must be authoritative for the connector's declared scope. The product must distinguish incomplete effective-access visibility from verified outcomes and retain immutable evidence under an approved retention policy.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Access review process](access_review.md)
- [User self-service process](user_self_service.md)
- [Documentation index](../../README.md)
- [System Owner onboarding decisions](system_owner.md#so02-decide-onboarding-owner-stage)
