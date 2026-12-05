# System Owner Process Document

## 1. Purpose and Scope

This document describes the System Owner's responsibilities in the **current local zbig prototype**: external-user onboarding, internal Member creation, scoped access decisions and reviews, and identity import and lifecycle operations.

A System Owner is the accountable governance persona assigned to a system in the local system registry. A system may also have explicitly assigned delegates. Delegates can receive referred self-service governance requests, but they cannot decide onboarding owner stages. System ownership is not a business role or an application role.

**Simulation boundary:** the portal, directory, source records, workflow operations and read-back are local prototype behavior. Actor selection is not production authentication. There is no live Microsoft Graph or target-system connector, production identity enforcement, email delivery, or immutable evidence store.

## 2. Business Context Diagram

```mermaid
flowchart LR
  owner[System Owner]
  external[External user]
  internal[Internal user]
  manager[Manager]
  delegate[Assigned system delegate]
  igaAdmin[IGA Administrator]
  subgraph zbig[Local zbig prototype]
    portal[React portal]
    api[API and workflow services]
    source[Local employee records]
    worker[Background workers]
    directory[Entra directory simulation]
    store[(Azurite Table Storage)]
  end
  owner -->|Create external cases, create Members, decide and review access| portal
  owner -->|Submit imports and lifecycle events| api
  external -->|Accept invitation and request access| portal
  internal -->|Request access and view status| portal
  manager -->|Decide first-stage onboarding tasks| portal
  delegate -->|Decide eligible referred governance requests| portal
  igaAdmin -->|Configure and independently approve access| portal
  portal -->|Sessions, snapshots and commands| api
  api -->|Read source records| source
  api -->|Queue and process work| worker
  api -->|Create and read identities| directory
  worker -->|Provision, remove and read back grants| directory
  api --> store
  worker --> store
  directory --> store
  source --> store
```

The System Owner is accountable for assigned systems. Onboarding approval is routed to each affected system's current owner after Manager approval. Self-service requests use a separate System Owner then IGA Administrator approval path. A delegate may decide a governance request referred to them, but cannot approve an onboarding stage.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| System Owner | zbig onboarding | **SO01:** Create a Manager-linked external-user case and propose eligible business roles for owned systems. |
| System Owner | zbig onboarding approvals | **SO02:** Decide assigned onboarding owner stages after Manager approval. |
| System Owner | zbig onboarding and directory | **SO03:** Cancel or explicitly expire an eligible external-user case. |
| System Owner | zbig onboarding and directory | **SO04:** Create an internal Member from a current local employee record and verify baseline groups. |
| System Owner | zbig import API | **SO05:** Submit employee records through the import API. |
| System Owner | zbig lifecycle API | **SO06:** Submit lifecycle events, inspect event outcomes and retry eligible failures. |
| System Owner | zbig governance | **SO07:** Approve, reject or refer a first-stage self-service request for an owned system. |
| System Owner | zbig governance | **SO08:** Attest or revoke an active assignment for an owned system. |
| System Owner | zbig directory | **SO09:** Inspect users and displayed application-role assignments. |
| System Owner | zbig portal and API | **SO10:** View available cases, requests, assignments, work and status. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, snapshot and command requests; the API resolves tenant and actor scope. |
| zbig API | Local employee records and Azurite | Reads imported source records and persists cases, decisions, requests, assignments and operational state. |
| zbig onboarding workflow | Entra directory simulation | Creates Guests and invitations, creates Members, applies approved group or application-role grant reasons, and reads back results. |
| zbig governance workflow | Entra directory simulation | Adds or removes assignment-specific grant reasons and reads back directory-backed outcomes. |
| zbig API | Background workers | Queues onboarding, lifecycle, governance and revocation work for asynchronous processing. |
| Lifecycle worker | Entra directory simulation | Processes local lifecycle events, including identity changes and leaver disablement, then records outcomes. |
| Entra directory simulation | Azurite Table Storage | Stores prototype identities, invitations, groups, application roles and membership edges. |
| Import client | Import and lifecycle API | Submits CSV or SCIM-shaped data and lifecycle event payloads; this is not a live authenticated HR feed. |

These are local components, not live connections to Microsoft Graph, HR systems or governed applications.

## 4. Process Flows

### SO01: Create External-User Case and Propose Roles

```mermaid
flowchart TD
  A[System Owner creates a manager-linked case] --> B[Enter external identity, Manager, purpose and expiry]
  B --> C[Select validated external-eligible roles for owned systems]
  C --> D{Case, roles, owner scope and routing valid?}
  D -->|No| E[Reject or correct input]
  D -->|Yes| F[Queue invitation operation]
  F --> G[Create Guest and local invitation]
  G --> H[Prepare Manager and affected System Owner approval tasks - SO02]
  G --> I[External user accepts invitation]
  H --> J[Wait for acceptance and all required approvals]
  I --> J
  J --> K[Apply approved case grant reasons and read back]
  K --> L[Show case and access outcome]
  F -->|Failure| M[Record failure for correction or eligible retry]
```

Acceptance and approval can occur in either order. Grants are fulfilled only after both invitation acceptance and all required approvals.

### SO02: Decide Onboarding Owner Stage

```mermaid
flowchart TD
  A[Manager approves the assigned onboarding proposal] --> B[Route one stage to each affected system's current owner]
  B --> C[System Owner opens assigned stage]
  C --> D{Assignment, independence, policy and case state valid?}
  D -->|No| E[Reject stale or invalid decision]
  D -->|Yes| F{Owner decision}
  F -->|Reject| G[Record rejection; do not grant proposed roles]
  F -->|Approve| H{All affected System Owners approved?}
  H -->|No| I[Keep proposal pending]
  H -->|Yes| J[Record approval and await invitation acceptance if needed]
  J --> K[When all requirements are met, fulfill and verify grants]
```

The proposing System Owner may decide their own stage, but must differ from the Manager and the external-user subject. Owner stages cannot be delegated or referred.

### SO03: Cancel or Explicitly Expire an External Case

```mermaid
flowchart TD
  A[System Owner selects an eligible case] --> B{Cancellation or explicit expiry allowed?}
  B -->|No| C[Reject command]
  B -->|Yes| D[Queue case-removal operation]
  D --> E[Remove case-specific grant reasons and disable the Guest]
  E --> F{Removal outcome verified?}
  F -->|Yes| G[Record case outcome]
  F -->|No or unknown| H[Keep operation visible for reconciliation or retry]
  G --> I[Governance worker handles affected assignment revocations separately]
```

Scheduled onboarding expiry skips cases already in the `active` phase. An authorized System Owner can explicitly expire an active case through the API or cancel an eligible case. Case-grant removal and governance-assignment revocation are separate operations.

### SO04: Create Internal Member

```mermaid
flowchart TD
  A[System Owner selects internal-user creation] --> B[Choose employee record and account settings]
  B --> C[Submit record ID and source version]
  C --> D{Record, version, manager and uniqueness valid?}
  D -->|No| E[Reject or refresh selection]
  D -->|Yes| F[Queue Member creation]
  F --> G[Create a separate Member]
  G --> H[Apply configured baseline groups]
  H --> I{Read-back confirms baseline groups?}
  I -->|Yes| J[Show identity and operation outcome]
  I -->|No| K[Record failure for resolution]
```

Member creation does not automatically convert, link or retire an external Guest, and it does not grant a business role.

### SO05: Import Employee Records

```mermaid
flowchart TD
  A[System Owner submits records to the import API] --> B[Provide CSV or SCIM-shaped data]
  B --> C[Validate payload, fields, references, duplicates and versions]
  C -->|Invalid| D[Reject import and return validation errors]
  C -->|Valid| E[Persist local employee records]
  E --> F[Records become available for Member creation - SO04]
```

Import controls are hidden in the current UI. Endpoint contracts differ; this import is not a live HR integration.

### SO06: Submit and Process Lifecycle Events

```mermaid
flowchart TD
  A[System Owner submits lifecycle event through API] --> B[Validate source, event ID, identity data and version]
  B --> C{New valid event?}
  C -->|Duplicate| D[Return duplicate acknowledgement]
  C -->|No| E[Reject invalid or conflicting event]
  C -->|Yes| F[Persist event for background processing]
  F --> G{Active employment or change?}
  G -->|Yes| H[Process local provisioning or identity update]
  G -->|Leave or inactive| I[Find matching identity, remove supported memberships and disable it]
  H --> J{Processing successful?}
  I --> J
  J -->|Yes| K[Record completed event outcome]
  J -->|No| L[Record failure and expose event status]
  L --> M{Retry eligible?}
  M -->|No| N[Resolve prerequisite or leave failed]
  M -->|Yes| O[System Owner requests retry]
  O --> F
```

Lifecycle processing is local and asynchronous. The leaver path does not establish removal of every app-role, inherited or external access path.

### SO07: Decide or Refer Self-Service Request

```mermaid
flowchart TD
  A[System Owner opens request for an owned system] --> B[Recheck ownership, independence, policy, mapping, expiry and conflicts]
  B -->|Invalid or stale| C[Reject command and resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejected request]
  D -->|Refer| F[Assign eligible explicit system delegate with a reason]
  F --> G[Delegate reviews the referred request under the same checks]
  G -->|Reject| E
  G -->|Approve| H[Record first-stage approval and route to IGA Administrator]
  D -->|Approve| H
```

The independent IGA Administrator decision is required after first-stage approval. Delegates may decide referred governance requests, not onboarding owner stages.

### SO08: Attest or Revoke Assignment

```mermaid
flowchart TD
  A[System Owner selects assignment] --> B{Assignment active and system owned by actor?}
  B -->|No| C[Reject command]
  B -->|Yes| D{Decision}
  D -->|Attest| E[Record attestation]
  D -->|Revoke| F[Create revocation operation]
  F --> G{Directory-backed assignment?}
  G -->|Yes| H[Remove this assignment's grant reasons and read back]
  H -->|Verified| I[Record verified revocation]
  H -->|Failed or unknown| J[Keep operation open for reconciliation or retry]
  G -->|No| K[Record local outcome, not provider verification]
```

Other valid reasons for the same group or application-role membership are preserved.

### SO09: Inspect Directory Users and Roles

```mermaid
flowchart TD
  A[System Owner opens directory view] --> B[API authorizes active actor]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show users and their displayed application roles]
```

This view is tenant-wide for authorized System Owners; it is not filtered to systems assigned to the acting owner. Displayed roles are deduplicated and do not enumerate separate grant reasons.

### SO10: View Work and Status

```mermaid
flowchart TD
  A[System Owner opens portal or worklist] --> B[API resolves tenant and active actor]
  B --> C[Load available ownership-scoped cases, requests, assignments and operations]
  C --> D[Display current work and status]
  D --> E[Refresh after an action or background processing]
  E --> B
```

The owner governance audit view contains the actor's own command receipts, not a complete tenant audit.

## 5. Controls and Limitations

- Backend checks enforce tenant, active actor, owned-system scope and applicable approval rules; local actor selection does not prove a real identity.
- Onboarding uses Manager approval followed by each affected System Owner. Self-service governance uses System Owner approval followed by independent IGA Administrator approval.
- System Owners can inspect a tenant-wide directory view in the prototype even though other owner work is scoped to owned systems.
- Imports and lifecycle events are API-driven local simulation, not authenticated production HR feeds. Some controls are not exposed in the current UI.
- Directory writes and read-back do not establish real-provider enforcement or complete effective-access visibility. Local operational and audit records are mutable, not immutable evidence.

## 6. References

- [Current system architecture](current_system_architecture.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Business roles process](business_roles.md) and [systems and system roles process](system_roles.md)
- [Access review process](access_review.md) and [assignment process](assignment.md)
- [Lifecycle API](backend/src/api/lifecycle.ts) and [lifecycle workflows](backend/src/workflows/lifecycle.ts)