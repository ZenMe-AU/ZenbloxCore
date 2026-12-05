# System Owner Process Document

## 1. Purpose and Scope

This document defines the System Owner's target responsibilities, including independent per-system onboarding approval for system access roles, initial internal business-role assignment, and direct grants to existing users. Users may also request additional business roles through their Manager. The scope includes internal Member creation, scoped reviews, and identity import and lifecycle operations.

A System Owner is the accountable governance persona assigned to a system in the system registry. A system may also have explicitly assigned delegates. Only a Delegate explicitly assigned to the affected system may provide independent owner-side approval for onboarding system access, and only when the inviter/Manager is also that system's owner. The Delegate must differ from the inviter/Manager and External User. System ownership is not a business role or an application role.

## 2. Business Context Diagram

```mermaid
flowchart LR
  owner[System Owner]
  external[External user]
  internal[Internal user]
  manager[Manager]
  delegate[Assigned system delegate]
  igaAdmin[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[React portal]
    api[API and workflow services]
    source[Authoritative employee source]
    worker[Background workers]
    directory[Microsoft Entra and provider connectors]
    store[(Azure Table Storage and immutable evidence store)]
  end
  owner -->|Act as inviter, assign or grant business roles, decide system access and review owned-system assignments| portal
  owner -->|Submit imports and lifecycle events| api
  external -->|Accept invitation and view assigned access| portal
  internal -->|Request business roles and view assigned access| portal
  manager -->|Start external invitation, approve initial roles and approve user requests| portal
  igaAdmin -->|Configure and retry eligible operations| portal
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

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| Manager, including a System Owner acting as inviter | zbig onboarding | **SO01:** Start an external-user case, select business roles and system access roles, and approve the business roles at submission. |
| System Owner | zbig onboarding approvals | **SO02:** Independently approve or reject system access roles for an owned system. |
| System Owner | zbig onboarding and directory | **SO03:** Cancel or explicitly expire an eligible external-user case. |
| System Owner | zbig onboarding and directory | **SO04:** Create an internal Member from a current authoritative employee record and assign baseline groups and initial business roles. |
| System Owner | zbig import API | **SO05:** Submit employee records through the import API. |
| System Owner | zbig lifecycle API | **SO06:** Submit lifecycle events, inspect event outcomes and retry eligible failures. |
| System Owner | zbig governance | **SO08:** Attest or revoke an active assignment for an owned system. |
| System Owner | zbig directory | **SO09:** Inspect users and displayed application-role assignments. |
| System Owner | zbig portal and API | **SO10:** View available cases, requests, assignments, work and status. |
| System Owner | zbig governance | **SO11:** Grant an additional business role for an owned system to an existing internal or external user (shared flow BR01). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API resolves tenant and actor scope. |
| zbig API | Authoritative source and Azure Table Storage | Reads source records and persists cases, decisions, requests, assignments and operational state. |
| zbig onboarding workflow | Microsoft Entra connector | Issues invitations; acceptance creates and links the Guest; approved business-role and system-role grants are then applied and verified. |
| zbig governance workflow | Provider connectors | Adds or removes assignment-specific grant reasons and verifies provider outcomes. |
| zbig API | Background workers | Queues onboarding, lifecycle, governance and revocation work for asynchronous processing. |
| Lifecycle worker | Provider connectors | Processes authorized lifecycle events, including identity changes and leaver disablement, then records outcomes. |
| Import client | Import and lifecycle API | Submits authenticated source records or lifecycle event payloads under a defined source contract. |

Source authentication, provider permissions, connector coverage, and evidence retention are deployment-design decisions.

## 4. Process Flows

### SO01: Invite External User and Approve Business Roles

```mermaid
flowchart TD
  A[Manager starts a manager-linked case] --> B[Enter external identity, purpose and expiry]
  B --> C[Select validated business roles and separately select system access roles]
  C --> D{Case, roles and Manager eligibility valid?}
  D -->|No| E[Reject or correct input]
  D -->|Yes| F[Manager approves business roles at submission]
  F --> G[Issue invitation and route each system's roles to its owner or explicitly assigned Delegate for same-person conflict - SO02]
  G --> H[Owners decide only their own system's roles independently]
  G --> I[External user accepts invitation]
  I --> J[Create Guest and link External User actor]
  J --> K[Apply Manager-approved business roles]
  J --> L{Owner decision available for each system?}
  H --> L
  L -->|Approved| M[Apply that system's roles]
  L -->|Pending| N[Keep that system's roles pending]
  L -->|Rejected| O[Do not grant that system's roles]
  K --> P[Verify and show each grant outcome]
  M --> P
  N --> P
  O --> P
```

The inviter/Manager approval covers business roles only; those grants do not wait for System Owner decisions. A business-role-only invitation needs no owner stage. Each System Owner can approve or reject only the requested roles for their system, without waiting for decisions about other systems. System-role grants wait for both that system's approval and invitation acceptance. If the inviter/Manager also owns an affected system, an authorized Delegate explicitly assigned to that system may provide the independent owner-side approval; the Delegate must differ from the inviter/Manager and External User. Without an eligible Delegate, only that system's roles remain pending.

### SO02: Decide Onboarding Owner Stage

```mermaid
flowchart TD
  A[Route roles to each affected system's owner or explicitly assigned Delegate when Manager is also owner]
  A --> B[System Owner or eligible Delegate explicitly assigned to that system opens the stage]
  B --> C{Assignment, independence, policy and case state valid?}
  C -->|No| D[Reject stale or invalid decision]
  C -->|Yes| E{Owner decision for this system}
  E -->|Reject| F[Reject this system's roles only]
  E -->|Approve| G[Approve this system's roles only]
  F --> H[Keep other system decisions independent]
  G --> I{Invitation accepted?}
  I -->|No| J[Wait for acceptance]
  I -->|Yes| K[Fulfill and verify this system's approved roles]
```

Each distinct system has one owner decision, regardless of how many roles are requested for that system. A rejection affects only that system's roles. The owner-side approver must differ from the inviter/Manager and the external-user subject. The accountable System Owner decides unless the inviter/Manager is that owner; then an authorized Delegate explicitly assigned to that system may decide. Delegation is permitted only for this same-person conflict, and the Delegate must differ from both the inviter/Manager and the external-user subject. If no eligible Delegate is available, keep that system's roles pending. An owner stage cannot be referred onward by its Delegate.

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

The expiry service must process accepted cases when their approved engagement expiry arrives; case state alone must not suppress access removal. System Owners may cancel eligible cases or request explicit expiry under the approved lifecycle policy. Case-grant removal and governance-assignment revocation are separate operations.

### SO04: Create Internal Member

```mermaid
flowchart TD
  A[System Owner selects internal-user creation] --> B[Choose employee record, account settings and validated roles for owned systems]
  B --> C[Submit record ID, source version and initial business roles]
  C --> D{Record, version, manager, roles and uniqueness valid?}
  D -->|No| E[Reject or refresh selection]
  D -->|Yes| F[Queue Member creation]
  F --> G[Create a separate Member]
  G --> H[Apply baseline groups and selected business roles]
  H --> I{Read-back confirms grants?}
  I -->|Yes| J[Show identity and operation outcome]
  I -->|No| K[Record failure for resolution]
```

Initial business roles are selected and granted during Member creation. After creation, internal users may request additional roles through their Manager or a System Owner may grant validated roles for systems they own through SO11. Member creation does not automatically convert, link or retire an external Guest.

### SO05: Import Employee Records

```mermaid
flowchart TD
  A[System Owner submits records to the import API] --> B[Provide CSV or SCIM-shaped data]
  B --> C[Validate payload, fields, references, duplicates and versions]
  C -->|Invalid| D[Reject import and return validation errors]
  C -->|Valid| E[Persist source records with provenance]
  E --> F[Records become available for Member creation - SO04]
```

The source-record schema, batch limits, authentication, versioning, duplicate handling, and exception process must be specified before implementation. Source-record ingestion remains distinct from identity creation and provisioning commands.

### SO06: Submit and Process Lifecycle Events

```mermaid
flowchart TD
  A[System Owner submits lifecycle event through API] --> B[Validate source, event ID, identity data and version]
  B --> C{New valid event?}
  C -->|Duplicate| D[Return duplicate acknowledgement]
  C -->|No| E[Reject invalid or conflicting event]
  C -->|Yes| F[Persist event for background processing]
  F --> G{Active employment or change?}
  G -->|Yes| H[Process authorized provisioning or identity update]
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

Lifecycle processing is asynchronous. The leaver path must declare which app-role, inherited, or external access paths it can verify and how unresolved grants are escalated.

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
  G -->|No| K[Record outcome as unverified]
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

The view must be limited to systems assigned to the acting System Owner, with delegates shown only for their explicit scope. Displayed roles should distinguish effective role display from separate grant reasons and disclose connector coverage.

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

### SO11: Grant an Additional Business Role

Shared flow: [BR01: Grant Additional Business Role to an Existing User](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). The System Owner selects an existing active Member or accepted Guest and a validated business role for a system they own. This is a separate grant path; user requests follow the Manager-only request use case. External Guests must remain associated with an accepted, current onboarding case.

## 5. Controls and Limitations

- The backend must enforce authenticated tenant scope, owned-system scope and applicable approval rules. Identity assurance is defined with the identity-provider design.
- Initial external business roles are approved by the inviting Manager at submission; each affected System Owner independently approves only system access roles for their system. Initial internal roles are selected by the System Owner during Member creation.
- After identity creation, a user may request an additional business role through their Manager. The System Owner may separately grant roles directly for an owned system. An explicitly assigned Delegate may provide owner-side onboarding approval only when the inviter/Manager and affected System Owner are the same person; the Delegate must be independent of the inviter/Manager and External User. Delegates do not approve direct owner grants.
- Source imports and lifecycle events require authenticated, versioned source contracts and defined exception handling.
- Provider failures, delayed work and unknown outcomes must remain visible rather than being treated as verified. Evidence must be attributable, immutable, and retained under approved policy.
- Connector coverage must identify supported direct and inherited access paths; unresolved paths require escalation and must not be reported as removed.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Business roles process](business_roles.md) and [systems and system roles process](system_roles.md)
- [Access review process](access_review.md) and [assignment process](assignment.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), and [user self-service process](user_self_service.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](entraImplementation.md)
