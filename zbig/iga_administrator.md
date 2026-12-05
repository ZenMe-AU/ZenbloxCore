# IGA Administrator Process Document

## 1. Purpose and Scope

This document describes the IGA Administrator's responsibilities in the **current local zbig prototype**: demo administration, actor and directory administration, system and business-role configuration, catalog curation, independent governance approval, and operation monitoring.

The IGA Administrator is a zbig governance persona. This role is distinct from a System Owner, Manager, business role or application role. The IGA Administrator makes the independent second-stage decision on owner-approved self-service requests; they do not replace Manager or System Owner onboarding decisions.

**Simulation boundary:** sign-in, actor selection, identities, directory changes, background work and storage are local prototype behavior. There is no production authentication or live Microsoft Graph/Entra connector, target-system enforcement, or immutable evidence store.

## 2. Business Context Diagram

```mermaid
flowchart LR
  igaAdmin[IGA Administrator]
  owner[System Owner]
  manager[Manager]
  requester[Internal or external user]
  delegate[Assigned system delegate]
  subgraph zbig[Local zbig prototype]
    portal[React portal]
    admin[Administration and governance APIs]
    registry[System registry and approval policy]
    catalog[Business-role catalog]
    worker[Background workers]
    directory[Entra directory simulation]
    store[(Azurite Table Storage)]
  end
  igaAdmin -->|Initialize, configure, curate, approve independently and retry| portal
  owner -->|Configure ownership and decide first-stage requests| portal
  manager -->|Decide onboarding approval| portal
  requester -->|Request business access| portal
  delegate -->|Decide eligible referred governance requests| portal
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

System ownership and delegates are configured in the system registry. Catalog entries map to one system and are separately validated. Onboarding approval is Manager then affected System Owner; self-service governance approval is System Owner then independent IGA Administrator.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig portal and administration | **IA01:** Initialize the local demo, establish a session and reset demo tenant data when confirmed. |
| IGA Administrator | zbig administration | **IA02:** Manage permitted actor records, status and actor-to-directory identity bindings. |
| IGA Administrator | zbig system registry | **IA03:** Configure governed systems, accountable System Owners and explicit delegates. |
| IGA Administrator | zbig business-role catalog | **IA04:** Configure draft business-role mappings, requester eligibility and duration policy. |
| IGA Administrator | zbig approval policy | **IA05:** Configure the Manager route for external onboarding. |
| IGA Administrator | zbig business-role catalog | **IA06:** Validate a draft catalog entry for request paths. |
| IGA Administrator | zbig business-role catalog | **IA07:** Retire an eligible catalog entry. |
| IGA Administrator | zbig governance | **IA08:** Independently approve or reject an owner-approved self-service request and initiate fulfillment. |
| IGA Administrator | zbig directory | **IA09:** Inspect users and displayed system-role assignments. |
| IGA Administrator | zbig operations | **IA10:** Monitor operation outcomes and retry eligible failures. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig administration and governance APIs | Sends local session, snapshot, configuration and command requests; backend authorization determines tenant and actor scope. |
| Administration API | System registry and approval policy | Persists systems, ownership, delegates, actors, identity bindings and onboarding routing. |
| Governance configuration API | Business-role catalog and Entra directory simulation | Persists draft mappings and ensures corresponding local group and application-role definitions. |
| Governance workflow | Entra directory simulation | Writes or removes request-specific grant reasons and reads back directory-backed outcomes after approvals. |
| zbig API | Background workers | Queues asynchronous onboarding, governance allocation, lifecycle and retry work. |
| Background workers | Azurite Table Storage | Persist workflow state, operation outcomes, reconciliation data and mutable local audit records. |
| Entra directory simulation | Azurite Table Storage | Stores prototype users, groups, service principals, application roles and membership edges. |

These are local components, not live integrations with Microsoft Graph, HR systems or governed applications.

## 4. Process Flows

### IA01: Initialize or Reset Demo

```mermaid
flowchart TD
  A[Open local portal] --> B[Submit demo credentials]
  B --> C{Credentials valid?}
  C -->|No| D[Reject sign-in]
  C -->|Yes| E[Create or restore local session]
  E --> F[Initialize tenant and IGA Administrator if needed]
  F --> G[Select active actor and use portal]
  G --> H{Administrator confirms reset?}
  H -->|No| G
  H -->|Yes| I[Delete active demo tenant records and invalidate other sessions]
  I --> J[Return current browser to sign-in]
```

Reset removes local demo tenant data; it is not an Azurite account reset or a production recovery procedure.

### IA02: Manage Actors and Identity Bindings

```mermaid
flowchart TD
  A[IGA Administrator opens actor administration] --> B[Load actors and eligible directory users]
  B --> C{Action}
  C -->|Create or update permitted actor| D[Set persona, person and active status]
  C -->|Bind actor| E[Select active requester actor and matching enabled identity]
  C -->|Update directory profile or status| F[Select local directory user and allowed change]
  D --> G[Validate tenant, persona and concurrency]
  E --> H[Validate identity type, uniqueness and existing bindings]
  F --> I[Validate directory update]
  G --> J{Valid?}
  H --> J
  I --> J
  J -->|No| K[Reject and correct or reload]
  J -->|Yes| L[Persist local change and applicable audit record]
```

Binding associates an actor with a local directory identity; it does not grant access or prove the human's real-world identity.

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

Delegates may receive referred governance requests. They are not substitutes for the accountable owner on onboarding approval stages.

### IA04: Configure Draft Business Role

```mermaid
flowchart TD
  A[IGA Administrator opens catalog configuration] --> B[Create or edit a draft entry]
  B --> C[Select active system and configure mapped groups and optional app roles]
  C --> D[Set requester eligibility and default and maximum duration]
  D --> E[Resolve owner from system registry and validate input]
  E --> F{Input, system and concurrency valid?}
  F -->|No| G[Reject; correct or reload]
  F -->|Yes| H[Ensure local group and application-role definitions]
  H --> I[Persist draft mapping and policy versions]
  I --> J[Submit draft for validation - IA06]
```

The mapping API and underlying model have differing constraints around role-only mappings; this document does not assert that a role-only mapping can be saved. Mappings, catalog status and system ownership are separate records.

### IA05: Configure External-Onboarding Manager Route

```mermaid
flowchart TD
  A[IGA Administrator opens approval configuration] --> B[Select active Manager for external onboarding]
  B --> C{Manager and policy version valid?}
  C -->|No| D[Reject and correct or reload]
  C -->|Yes| E[Persist Manager route and policy version]
  E --> F[Future external onboarding proposals use current route]
```

This route applies to external onboarding only. Self-service governance requests follow the System Owner then IGA Administrator approval path.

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

### IA08: Independent Self-Service Decision and Fulfillment

```mermaid
flowchart TD
  A[IGA Administrator opens owner-approved request] --> B[Recheck independence, owner, policy, mapping, expiry and conflicts]
  B -->|Invalid or stale| C[Reject command and resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejected request]
  D -->|Approve| F[Create fulfillment operation]
  F --> G[Worker writes mapped group and app-role grant reasons]
  G --> H{Read-back confirms grants?}
  H -->|Yes| I[Mark assignment and operation verified]
  H -->|No or unknown| J[Retain operation for reconciliation or eligible retry - IA10]
```

The IGA Administrator must be independent of the requester and prior decision as required by the workflow. Onboarding owner decisions are not part of this process.

### IA09: Inspect Directory Users and System Roles

```mermaid
flowchart TD
  A[IGA Administrator opens directory view] --> B[API authorizes active actor]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show users and their displayed application roles]
```

The view deduplicates displayed roles and does not enumerate separate grant reasons. It is a local directory view, not a live Graph or target-system inventory.

### IA10: Monitor and Retry Eligible Operation

```mermaid
flowchart TD
  A[IGA Administrator inspects operation status] --> B{Failed and eligible for retry?}
  B -->|No| C[Continue monitoring or resolve prerequisite]
  B -->|Yes| D[Recheck related request or assignment, policy, mapping and retry limit]
  D -->|Invalid| E[Reject retry]
  D -->|Valid| F[Requeue operation]
  F --> G[Worker reconciles and retries local provider work]
  G --> H{Read-back verified?}
  H -->|Yes| I[Record verified outcome]
  H -->|No or unknown| J[Retain pending, unknown or failed state]
```

Retries are bounded. Unknown outcomes are reconciled before missing grant reasons are written again; failed writes or read-back are not reported as verified.

## 5. Controls and Limitations

- Backend checks enforce tenant and active-actor scope, approval independence, ownership, eligibility and current policy. Local actor selection is not production authentication.
- Onboarding approval is Manager then each affected System Owner; self-service governance is System Owner then independent IGA Administrator. Delegates may decide eligible referred governance requests, not onboarding stages.
- System, ownership, catalog, approval policy and governance transactions are stored separately; changes across them are not one atomic transaction.
- Catalog retirement checks specified governance records and does not prove that every onboarding or external access path is removed.
- Local directory read-back, operation receipts and mutable audit records do not establish production enforcement, complete effective-access visibility or immutable evidence.

## 6. References

- [Current system architecture](current_system_architecture.md)
- [Systems and system roles process](system_roles.md) and [business roles process](business_roles.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Access review process](access_review.md) and [assignment process](assignment.md)
- [Demo setup and backend runbook](backend/README.md)
- [System registry](backend/src/systems.ts), [governance service](backend/src/governance.ts), and [onboarding workflows](backend/src/workflows/)