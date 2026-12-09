# System Owner Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

## 2. Business Context Diagram

```mermaid
flowchart LR
  owner[System Owner]
  external[External user]
  internal[Internal user]
  igaAdmin[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[React portal]
    api[API and workflow services]
    worker[Background workers]
    directory[Microsoft Entra and provider connectors]
    store[(Azure Table Storage and immutable evidence store)]
  end
  owner -->|Submit lifecycle events| api
  external -->|Accept invitation and view assigned access| portal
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
| System Owner | zbig onboarding approvals | **SO02:** Independently approve or reject system access roles for an owned system. |
| System Owner | zbig onboarding and directory | **SO03:** Cancel an eligible external-user case. |
| System Owner other than the submitting internal user and subject | zbig internal-user approvals | **SO04:** Independently approve or reject system access roles in an internal-user request. |
| System Owner | zbig lifecycle API | **SO06:** Submit lifecycle events, inspect event outcomes and retry eligible failures. |
| System Owner | zbig governance | **SO08:** Attest or revoke an active assignment for an owned system. |
| System Owner | zbig directory | **SO09:** Inspect users and displayed application-role assignments. |
| System Owner | zbig portal and API | **SO10:** View available cases, requests, assignments, work and status. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API resolves tenant and identity scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists cases, decisions, requests, assignments and operational state. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Creates and verifies the Member after all owner decisions; then removes grants from and disables a selected Guest. |
| zbig governance workflow | Provider connectors | Adds or removes assignment-specific grant reasons and verifies provider outcomes. |
| zbig API | Background workers | Queues onboarding, lifecycle, governance and revocation work for asynchronous processing. |
| Lifecycle worker | Provider connectors | Processes authorized lifecycle events, including identity changes and leaver disablement, then records outcomes. |
| Lifecycle event client | zbig lifecycle API | Submits authenticated lifecycle-event payloads under a defined source contract. |

Source authentication, provider permissions, connector coverage, and evidence retention are deployment-design decisions.

## 4. Process Flows

### SO02: Decide Onboarding Owner Stage

```mermaid
flowchart TD
  A[Route roles to the affected system's assigned owners]
  A --> B[An independent System Owner opens the stage]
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

Each distinct system has one owner decision, regardless of how many roles are requested for that system. A rejection affects only that system's roles. The owner-side approver must differ from the submitting internal user and external subject. Any assigned System Owner who meets this independence check may decide. If the submitter is also an owner, another assigned owner must decide; if no independent owner is assigned, keep that system's roles pending.

### SO03: Cancel an External Case

```mermaid
flowchart TD
  A[System Owner selects an eligible case] --> B{Cancellation allowed?}
  B -->|No| C[Reject command]
  B -->|Yes| D[Queue case-removal operation]
  D --> E[Remove case-specific grant reasons and disable the Guest]
  E --> F{Removal outcome verified?}
  F -->|Yes| G[Record case outcome]
  F -->|No or unknown| H[Keep operation visible for reconciliation or retry]
```

Cancellation removes case-specific grant reasons and disables the Guest after provider verification. It does not automatically revoke separate governance assignments; those require an explicit revocation decision.

### SO04: Decide Internal-User System Access Roles

```mermaid
flowchart TD
  A --> B[Route this system's requested access roles to its System Owners]
  B --> C[Independent System Owner checks scope, policy and current request]
  C -->|Invalid or stale| D[Reject decision command]
  C -->|Valid| E{Decision for this system}
  E -->|Reject| F[Reject only this system's access roles]
  E -->|Approve| G[Approve only this system's access roles]
  F --> H{All affected system decisions resolved?}
  G --> H
  H -->|No| I[Keep request pending; do not create Member]
  H -->|Yes| J[Return decisions to I02 for Member creation]
```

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
  A[System Owner selects assignment] --> B{Assignment active and system owned by identity?}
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
  A[System Owner opens directory view] --> B[API authorizes active identity]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show users and their displayed application roles]
```

The view must be limited to systems owned or assigned by the acting System Owner. Displayed roles should distinguish effective role display from separate grant reasons and disclose connector coverage.

### SO10: View Work and Status

```mermaid
flowchart TD
  A[System Owner opens portal or worklist] --> B[API resolves tenant and active identity]
  B --> C[Load available ownership-scoped cases, requests, assignments and operations]
  C --> D[Display current work and status]
  D --> E[Refresh after an action or background processing]
  E --> B
```

The owner governance audit view contains the identity's own command receipts, not a complete tenant audit.

## 5. Controls and Limitations

- The backend must enforce authenticated tenant scope, owned-system scope and applicable approval rules. Identity assurance is defined with the identity-provider design.
- Lifecycle events require authenticated, versioned source contracts and defined exception handling.
- Provider failures, delayed work and unknown outcomes must remain visible rather than being treated as verified. Evidence must be attributable, immutable, and retained under approved policy.
- Connector coverage must identify supported direct and inherited access paths; unresolved paths require escalation and must not be reported as removed.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Access review process](access_review.md)
- [Target system architecture](target_system_architecture.md)
