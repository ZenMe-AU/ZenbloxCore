# System Owner Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document defines the System Owner's target responsibilities, including independent per-system approval of external and internal onboarding system access roles, approval of user-submitted additional business-role requests, and direct grants to existing users. The scope includes internal Member requests, scoped reviews, and lifecycle operations.

A System Owner is the accountable governance persona assigned to a system in the system registry. A system may also have explicitly assigned delegates. Only a Delegate explicitly assigned to the affected system may provide independent owner-side approval for onboarding system access, and only when the initiating Manager is also that system's owner. The Delegate must differ from the initiating Manager and the external or internal user. System ownership is not a business role or an application role.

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
    worker[Background workers]
    directory[Microsoft Entra and provider connectors]
    store[(Azure Table Storage and immutable evidence store)]
  end
  owner -->|Decide system access roles for owned systems, grant business roles and review assignments| portal
  owner -->|Submit lifecycle events| api
  external -->|Accept invitation and view assigned access| portal
  internal -->|Request business roles and view assigned access| portal
  manager -->|Start external invitations or internal-user requests; approve business roles| portal
  igaAdmin -->|Configure and retry eligible operations| portal
  portal -->|Sessions, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read identities| directory
  worker -->|Provision, remove and read back grants| directory
  api --> store
  worker --> store
  directory --> store
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| Manager, including a System Owner acting as inviter | zbig onboarding | **SO01:** Start an external-user case, select business roles and system access roles, and approve the business roles at submission. |
| System Owner | zbig onboarding approvals | **SO02:** Independently approve or reject system access roles for an owned system. |
| System Owner | zbig onboarding and directory | **SO03:** Cancel or explicitly expire an eligible external-user case. |
| System Owner or explicitly assigned Delegate for same-person conflict | zbig internal-user approvals | **SO04:** Independently approve or reject system access roles in a Manager-submitted internal-user request. |
| System Owner | zbig lifecycle API | **SO06:** Submit lifecycle events, inspect event outcomes and retry eligible failures. |
| System Owner or explicitly assigned Delegate | zbig governance approvals | **SO07:** Approve or reject a user's additional business-role request for an owned system (shared flow BUR02). |
| System Owner | zbig governance | **SO08:** Attest or revoke an active assignment for an owned system. |
| System Owner | zbig directory | **SO09:** Inspect users and displayed application-role assignments. |
| System Owner | zbig portal and API | **SO10:** View available cases, requests, assignments, work and status. |
| System Owner | zbig governance | **SO11:** Grant an additional business role for an owned system to an existing internal or external user (shared flow BR01). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API resolves tenant and actor scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists cases, decisions, requests, assignments and operational state. |
| zbig onboarding workflow | Microsoft Entra connector | Issues invitations; acceptance creates and links the Guest; approved business-role and system-role grants are then applied and verified. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Creates and verifies the Member after all owner decisions; then removes grants from and disables a selected Guest. |
| zbig governance workflow | Provider connectors | Adds or removes assignment-specific grant reasons and verifies provider outcomes. |
| zbig API | Background workers | Queues onboarding, lifecycle, governance and revocation work for asynchronous processing. |
| Lifecycle worker | Provider connectors | Processes authorized lifecycle events, including identity changes and leaver disablement, then records outcomes. |
| Lifecycle event client | zbig lifecycle API | Submits authenticated lifecycle-event payloads under a defined source contract. |

Source authentication, provider permissions, connector coverage, and evidence retention are deployment-design decisions.

## 4. Process Flows

### SO01: Invite External User and Approve Business Roles

```mermaid
flowchart TD
  A[Manager starts a manager-linked case] --> B[Enter external identity, purpose and expiry]
  B --> C[Select existing business roles and separately select system access roles]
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

### SO04: Decide Internal-User System Access Roles

```mermaid
flowchart TD
  A[Manager submits internal-user request and approves business roles]
  A --> B[Route this system's requested access roles to its System Owner]
  B --> C[System Owner or eligible Delegate checks scope, independence, policy and current request]
  C -->|Invalid or stale| D[Reject decision command]
  C -->|Valid| E{Decision for this system}
  E -->|Reject| F[Reject only this system's access roles]
  E -->|Approve| G[Approve only this system's access roles]
  F --> H{All affected system decisions resolved?}
  G --> H
  H -->|No| I[Keep request pending; do not create Member]
  H -->|Yes| J[Return decisions to I02 for Member creation]
```

The Manager approves business roles at submission; each System Owner decides only system access roles for their system. A rejection affects only that system's roles. The owner-side approver must differ from the initiating Manager and the internal-user subject. If the Manager is also the affected System Owner, only an explicitly assigned Delegate may decide, and that Delegate must differ from the Manager and subject. SO04 records decisions; I02 creates the Member only after all affected system decisions resolve. I02 creates and verifies the Member before it removes grants from and disables a selected Guest. If Member creation fails, the selected Guest remains unchanged. Ordinary external onboarding remains a separate invitation flow. After creation, internal users may request additional roles through the System Owner or an explicitly assigned Delegate under SO07, or a System Owner may grant existing business roles for systems they own through SO11.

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

### SO07: Approve or Reject a User-Submitted Additional Business-Role Request

Shared flow: [BUR02: Approve or Reject the Request](additional_business_role_request_use_case.md#bur02-approve-or-reject-the-request).

```mermaid
flowchart TD
  A[User submits a request for an existing role] --> B[Resolve the role's system owner and explicitly assigned delegates]
  B --> C[Route to one eligible approver]
  C --> D{Approver active, in scope, independent and request current?}
  D -->|No| E[Keep pending or reject; do not grant]
  D -->|Yes| F{Owner or Delegate decision}
  F -->|Reject| G[Record rejection and reason]
  F -->|Approve| H[Recheck ownership, policy, eligibility, mapping and SoD]
  H --> I{Still valid?}
  I -->|No| J[Reject stale request; do not grant]
  I -->|Yes| K[Create fulfillment operation]
  K --> L[Write mapped grants and read back]
  L --> M{Read-back confirmed?}
  M -->|Yes| N[Record verified assignment]
  M -->|No or unknown| O[Keep operation open for reconciliation or retry]
```

The requested role's accountable System Owner is the approver; an explicitly assigned Delegate may approve for that system instead. The requester's Manager and IGA Administrator do not approve this flow. The requester cannot approve their own request; if the System Owner is the requester, route only to an eligible independent Delegate. Do not fall back to the Manager or IGA Administrator when no eligible owner or Delegate is available. `SO07` approves a user-submitted request; `SO11` is a separate owner-initiated direct grant.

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

Shared flow: [BR01: Grant Additional Business Role to an Existing User](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). The System Owner selects an existing active Member or accepted Guest and an existing business role for a system they own. This is a separate owner-initiated grant path; user-submitted requests require a separate `SO07` approval decision. External Guests must remain associated with an accepted, current onboarding case.

## 5. Controls and Limitations

- The backend must enforce authenticated tenant scope, owned-system scope and applicable approval rules. Identity assurance is defined with the identity-provider design.
- Initial external and internal business roles are approved by the responsible Manager at submission; each affected System Owner independently approves only system access roles for their system. Internal Member creation waits until all affected system-role decisions resolve.
- After identity creation, a user may request an additional business role for a system through `SO07`; the accountable System Owner or an explicitly assigned Delegate approves, and the requester cannot approve their own request. The System Owner may separately grant roles directly for an owned system through `SO11`. For onboarding, an explicitly assigned Delegate may provide owner-side system-access approval only when the inviter/Manager and affected System Owner are the same person; that separate fallback remains subject to its own independence rules. Delegates do not initiate direct owner grants.
- Lifecycle events require authenticated, versioned source contracts and defined exception handling.
- Provider failures, delayed work and unknown outcomes must remain visible rather than being treated as verified. Evidence must be attributable, immutable, and retained under approved policy.
- Connector coverage must identify supported direct and inherited access paths; unresolved paths require escalation and must not be reported as removed.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Business roles process](business_roles.md) and [systems and system roles process](system_roles.md)
- [Access review process](access_review.md) and [assignment process](assignment.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), and [user self-service process](user_self_service.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](proposed_entra_implementation.md)
