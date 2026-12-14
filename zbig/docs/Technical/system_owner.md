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
    entraConnector[Microsoft Entra and provider connectors]
    store[(Azure Table Storage and immutable evidence store)]
  end
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID portal]
    graphApi[Microsoft Graph API]
  end
  owner -->|Decide access and review assignments| portal
  external -->|View assigned access| portal
  external -->|Accept onboarding invitation| entraPortal
  igaAdmin -->|Configure and monitor operations| portal
  portal -->|Sessions, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read identities| entraConnector
  worker -->|Provision, remove and read back grants| entraConnector
  entraConnector <-->|Microsoft Graph requests and responses| graphApi
  api --> store
  worker --> store
  entraConnector --> store
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| System Owner | zbig onboarding approvals | **SO02:** Independently approve or reject system access roles for an owned system. |
| System Owner other than the submitting internal user and subject | zbig access approvals | **SO04:** Independently approve or reject system access roles for internal or external users. |
| System Owner | zbig governance | **SO08:** Attest or revoke an active assignment for an owned system. |
| System Owner | zbig directory | **SO09:** Inspect users and displayed application-role assignments. |
| System Owner | zbig portal and API | **SO10:** View available cases, requests, assignments, work and status. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API resolves tenant and identity scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists cases, decisions, requests, assignments and operational state. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Creates and verifies the Internal User after all owner decisions; then invokes the [post-provisioning process](external_user_retirement.md) for identity association and any required External User retirement. |
| zbig governance workflow | Provider connectors | Adds or removes assignment-specific grant reasons and verifies provider outcomes. |
| zbig API | Background workers | Queues onboarding, governance and revocation work for asynchronous processing. |

Source authentication, provider permissions, connector coverage, and evidence retention are deployment-design decisions.

## 4. Process Flows

### SO02: Decide Onboarding Owner Stage

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Route roles to the affected system's assigned owners]
  A --> B["An independent System Owner (SoD approver) opens the stage"]
  B --> C{Assignment, independence, policy and case state valid?}
  C -->|No| D[Reject stale or invalid decision]
  C -->|Yes| E{Owner decision for this system}
  E -->|Reject| F[Reject this system's roles only]
  E -->|Approve| G[Approve this system's roles only]
  F --> H[Keep other system decisions independent]
  G --> I{User account active?}
  I -->|No| J[Wait for user account to become active]
  I -->|Yes| K[Request fulfillment of this system's approved roles]
  J --> K
  V{Provider read-back verified?}
  V -->|Yes| W[Record verified fulfillment]
  V -->|No or unknown| X[Keep outcome open for reconciliation]
  end
  subgraph target["Governed system, including Entra ID when applicable"]
  T[Apply supported access changes and provide read-back]
  end
  K --> T --> V
```

Each distinct system has one owner decision, regardless of how many roles are requested for that system. A rejection affects only that system's roles. This Segregation of Duties (SoD) independence check requires the owner-side approver to differ from the submitting internal user and external subject. Any assigned System Owner who meets this SoD check may decide. If the submitter is also an owner, another assigned owner must decide; if no independent owner is assigned, keep that system's roles pending.

### SO04: Decide System Access Roles

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  B[Route this system's requested access roles to its System Owners]
  B --> C["Independent System Owner (SoD approver) checks scope, policy and current request"]
  C -->|Invalid or stale| D[Reject decision command]
  C -->|Valid| E{Decision for this system}
  E -->|Reject| F[Reject only this system's access roles; record and return decision to request]
  E -->|Approve| G[Approve only this system's access roles]
  G --> H{Target user account active?}
  H -->|Yes| I[Request immediate fulfillment of this system's approved roles]
  H -->|No or unknown| J{New Internal User request?}
  J -->|Yes| K[Return decision to I02; wait for all decisions and Internal User creation]
  J -->|No| L[Keep roles pending until the target account is active]
  K --> M[Request fulfillment when the Internal User is active]
  L --> N[Recheck authorization and account state before fulfillment]
  N --> H
  V{Provider read-back verified?}
  V -->|Yes| W[Record verified fulfillment]
  V -->|No or unknown| X[Keep outcome open for reconciliation]
  end
  subgraph target["Governed system, including Entra ID when applicable"]
  T[Apply supported access changes and provide read-back]
  end
  I --> T
  M --> T
  T --> V
```

An active target account's approved roles are applied without waiting for decisions on other systems. For a new Internal User, I02 creates the Internal User only after all system-role decisions resolve; a selected External User is not the target account for that request. Failed or unknown fulfillment outcomes remain visible and are not reported as verified.

### SO08: Attest or Revoke Assignment

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[System Owner selects assignment] --> B{Assignment active and system owned by identity?}
  B -->|No| C[Reject command]
  B -->|Yes| D{Decision}
  D -->|Attest| E[Record attestation]
  D -->|Revoke| F[Create revocation operation]
  F --> G{Directory-backed assignment?}
  G -->|Yes| R[Remove this assignment's grant reasons and request required changes]
  G -->|No| K[Record outcome as unverified]
  V{Provider read-back verified?}
  V -->|Yes| I[Record verified revocation]
  V -->|Failed or unknown| J[Keep operation open for reconciliation or retry]
  end
  subgraph target["Governed system, including Entra ID when applicable"]
  H[Apply necessary entitlement changes and provide read-back]
  end
  R --> H --> V
```

Other valid reasons for the same group or application-role membership are preserved.

### SO09: Inspect Directory Users and Roles

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[System Owner opens directory view] --> B[API authorizes active identity]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show users and their displayed application roles]
  end
```

The view must be limited to systems owned or assigned by the acting System Owner. Displayed roles should distinguish effective role display from separate grant reasons and disclose connector coverage.

### SO10: View Work and Status

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[System Owner opens portal or worklist] --> B[API resolves tenant and active identity]
  B --> C[Load available ownership-scoped cases, requests, assignments and operations]
  C --> D[Display current work and status]
  D --> E[Refresh after an action or background processing]
  E --> B
  end
```

The owner governance audit view contains the identity's own command receipts, not a complete tenant audit.

## 5. Controls and Limitations

- The backend must enforce authenticated tenant scope, owned-system scope and applicable approval rules. Identity assurance is defined with the identity-provider design.
- Provider failures, delayed work and unknown outcomes must remain visible rather than being treated as verified. Evidence must be attributable, immutable, and retained under approved policy.
- Connector coverage must identify supported direct and inherited access paths; unresolved paths require escalation and must not be reported as removed.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Access review process](access_review.md)
- [Target system architecture](target_system_architecture.md)
