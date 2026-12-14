# External User Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

External users accept onboarding invitations in the Microsoft Entra ID portal; invitation delivery, provisioning permissions, and authoritative verification details remain deployment-design decisions. No Internal User account is required or automatically created during external-user onboarding; this flow does not convert the External User or create an Internal User. A separate request from an authenticated internal user attempts to link a new Internal User to the same human identity as a selected External User. Retirement may proceed after Internal User verification even if that identity association is unresolved; details are in the [post-provisioning process](external_user_retirement.md).

A separate internal-user request may select an existing External User to prefill person details. That request does not send an invitation. After all role decisions resolve and Internal User creation is verified, identity association is attempted and the selected External User can be retired independently under the [post-provisioning process](external_user_retirement.md). Both outcomes must be verified before the request completes. This transition is not part of E01/E02 and does not change ordinary external-user onboarding.

## 2. Business Context Diagram

```mermaid
flowchart LR
  external[External user]
  owner[System owner]
  internalUser[Internal user]
  igaAdmin[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    entraConnector[Microsoft Entra connector]
    state[(Azure Table Storage and immutable evidence store)]
  end
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID portal]
    graphApi[Microsoft Graph API]
  end
  internalUser -->|Submit external onboarding case and invitation| portal
  external -->|Accept invitation| entraPortal
  external -->|View assigned access| portal
  owner -->|Decide system access for owned systems| portal
  igaAdmin -->|Monitor governance operation outcomes| portal
  portal -->|Session, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read identities| entraConnector
  worker -->|Write and verify grants| entraConnector
  entraConnector <-->|Microsoft Graph requests and responses| graphApi
  api --> state
  worker --> state
  entraConnector --> state
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| Internal user | zbig onboarding | **E01:** Submit an external onboarding case and invite the external user. |
| External user | Microsoft Entra ID portal | **E02:** Accept the invitation and complete any required identity profile steps. |
| System owner | zbig onboarding approvals | **E04:** Independently approve or reject system access roles for an owned system. |
| System owner | zbig governance | **E09:** Attest or revoke an external-user assignment for an owned system (shared flow AR01). |
| IGA Administrator | zbig administration and governance | **E11:** Monitor failed governance operations. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API checks tenant and identity scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists cases, identities, approvals, catalog entries, requests, assignments, operations and attributable evidence. |
| zbig governance workflow | Provider connectors | Writes or removes mapped group and application-role grant reasons and verifies provider outcomes. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued onboarding and governance operations, retries and resulting state. |

Provider coverage, invitation delivery, read-back guarantees, and evidence retention must be defined during deployment design.

## 4. Process Flows

### E01: Invite an External User

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Authenticated internal user starts an external onboarding case] --> B[Enter external contact details and purpose, and select system roles]
  B --> C{Server validates case, scope and roles?}
  C -->|No| D[Reject or correct case]
  C -->|Yes| G[Initiate invitation]
  G --> E{Invitation operation succeeds?}
  E -->|No| F[Record failure; correct or retry]
  E -->|Yes| R[Route roles to assigned System Owners]
  R --> I[Independent owners decide each system's roles - E04]
  I --> J
  J[Show case and access status]
  end
  subgraph entra["Microsoft Entra ID"]
  H[External user accepts invitation - E02]
  end
  E -->|Yes| H --> J
```

Invitation acceptance and owner decisions can occur in either order. Each system's approved roles are fulfilled only after the invitation is accepted; pending or rejected roles are not granted. The fixture uses a simulated invitation and does not send email or invoke a real provider. Invitation delivery and recovery remain deployment-design decisions.

### E02: Accept Invitation

```mermaid
flowchart TD
  subgraph entra["Microsoft Entra ID"]
  A[External user opens invitation] --> B[Complete invitation and profile steps]
  B --> C{Entra ID accepts invitation?}
  C -->|Yes| E[Entra ID confirms acceptance]
  end
  subgraph zbig["zBig"]
  D[Keep case pending and handle provider outcome]
  F[Receive confirmation and create or link the human identity to the External User account]
  F --> G{System Owner decision available for each system?}
  G -->|Approved| H[Request fulfillment of that system's roles]
  G -->|Pending| I[Keep that system's roles pending]
  G -->|Rejected| J[Do not grant that system's roles]
  I --> L
  J --> L
  V{Provider read-back verified?}
  V -->|Yes| W[Record verified fulfillment]
  V -->|No or unknown| X[Keep outcome open for reconciliation]
  W --> L
  X --> L
  L[Show scoped access and operation status]
  end
  subgraph target["Governed system, including Entra ID when applicable"]
  T[Apply supported access changes and provide read-back]
  end
  C -->|No| D
  E --> F
  H --> T --> V
```

### E04: System-Owner Onboarding Decision

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A["Independent System Owner (SoD approver) opens the system task"] --> B[Check system assignment, approver independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Reject only this system's roles]
  D -->|Approve| F{Invitation accepted?}
  F -->|No| G[Wait for acceptance - E02]
  F -->|Yes| H[Request fulfillment of this system's roles]
  G --> H
  V{Provider read-back verified?}
  V -->|Yes| W[Record verified fulfillment]
  V -->|No or unknown| X[Keep outcome open for reconciliation]
  end
  subgraph target["Governed system, including Entra ID when applicable"]
  T[Apply supported access changes and provide read-back]
  end
  H --> T --> V
```

Requests spanning multiple systems require one decision per distinct affected system. A rejection affects only that system's roles; other systems continue independently. The Segregation of Duties (SoD) independence check requires the owner-side approver to differ from the submitting internal user and the external-user subject. Any assigned System Owner who meets this SoD check may decide. If the submitter is also a system owner, another assigned owner decides; without an independent owner, that system's roles remain pending. A missing or inactive System Owner does not authorize fulfillment.

### E09: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same group or application role are preserved. Assignments without a provider-supported identity mapping remain unverified.

### E11: Monitor Failed Governance Operation

The administration worklist shows operation outcomes. Failed or unknown outcomes remain visible until reconciled or resolved.

## 5. Controls and Limitations

- Provider failures, delayed work, and unknown outcomes must remain visible and must not be reported as verified. Evidence must be attributable, immutable, and retained under approved policy.
- Policy and system ownership changes must be versioned and checked when authorizing commands so that concurrent changes cannot silently invalidate an approval.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [Access review process](access_review.md)
- [Documentation index](../../README.md)
- [Target system architecture](target_system_architecture.md)
