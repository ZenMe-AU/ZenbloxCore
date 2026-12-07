# Assignment Process Document

> **Fixture mode:** This design is fixture-only; automated role and assignment expiry is out of scope. Do not treat it as production-ready.

## 1. Purpose and Scope

This document defines the shared fixture-mode assignment-review processes for internal and external users: System Owner attestation or revocation, and retrying eligible operations. Internal users are represented by Members; external users are represented by Guests associated with onboarding cases. These identity and lifecycle differences do not change the System Owner's attestation or revocation process. User status viewing is documented in [user_self_service.md](user_self_service.md).

Assignment review is separate from request approval, onboarding approval, and Assessor campaign certification. A business-role assignment can map to groups and application roles; revoking it removes only that assignment's grant reasons, preserving other valid reasons for the same membership.

## 2. Business Context

```mermaid
flowchart LR
  owner[System owner]
  internal[Internal user]
  external[External user]
  admin[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[Governance API and workflows]
    worker[Background worker]
    directory[Entra directory]
    store[(Azure Table Storage and immutable evidence store)]
  end
  owner -->|Review, attest or revoke owned-system assignments| portal
  admin -->|Monitor and retry eligible operations| portal
  portal -->|Sessions, snapshots and commands| api
  api -->|Persist campaigns, decisions and operations| store
  api -->|Queue revocation work| worker
  worker -->|Remove assignment grant reasons and read back| directory
  worker -->|Persist operation outcomes| store
  directory --> store
```

Internal and external users follow the same assignment-review workflow. User status is scoped to the active actor and does not provide a complete effective-access inventory. Attestations and revocations do not participate in onboarding approval, self-service request approval, or Assessor campaign decisions.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| System owner | zbig governance | **AR01:** Review, attest or revoke an active internal- or external-user assignment for an owned system. |
| IGA Administrator | zbig administration and governance | **AR03:** Monitor operation status and retry eligible failed review-related operations. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| System owner client | zbig governance API | Sends authenticated assignment-review commands; the API resolves the tenant and validates the actor. |
| zbig governance API | Azure Table Storage and immutable evidence store | Persists assignments, attestations, operations and attributable evidence. |
| zbig governance API | zbig background worker | Queues assignment revocations and eligible retries. |
| zbig background worker | Provider connectors | Removes assignment-specific grant reasons and verifies provider outcomes. |

Connector coverage, read-back guarantees, and evidence retention must be defined for each governed system.

## 4. Process Flows

### AR01: Attest or Revoke an Assignment

```mermaid
flowchart TD
  A[System owner selects an internal- or external-user assignment] --> B[Check active assignment and owned system]
  B -->|Invalid| C[Reject command]
  B -->|Valid| D{Action}
  D -->|Attest| E[Record keep attestation]
  D -->|Revoke| F[Create revocation operation]
  F --> G{Directory-backed assignment?}
  G -->|Yes| H[Remove this assignment's grant reasons and read back]
  H -->|Verified| I[Mark revocation verified]
  H -->|Failed or unknown| J[Keep operation open for reconciliation or retry - AR03]
  G -->|No| K[Record outcome as unverified]
```

The System Owner must own the assignment's governed system. Only this assignment's grant reasons are removed; other valid reasons for the same group or application role are preserved. Provider-backed revocation is verified before completion. Assignments without a provider-supported identity mapping remain unverified. This owner attestation is distinct from an Assessor certifying an assignment in a campaign.

### AR03: Monitor and Retry Failed Operation

```mermaid
flowchart TD
  A[IGA Administrator inspects operation status] --> B{Failed and eligible for retry?}
  B -->|No| C[Continue monitoring or resolve prerequisite]
  B -->|Yes| D[Recheck applicable request or assignment, policy, mapping and retry limit]
  D -->|Invalid| E[Reject retry]
  D -->|Valid| F[Requeue operation]
  F --> G[Worker reconciles and retries provider work]
  G --> H{Read-back verified?}
  H -->|Yes| I[Record verified outcome]
  H -->|No| J[Retain pending, unknown or failed state]
```

Only an IGA Administrator can perform the retry command. Retry eligibility and attempt limits are rechecked; unknown outcomes are reconciled before missing grant reasons are written again. A failed write or read-back is not reported as verified.

## 5. Controls and Limitations

- The API checks tenant and actor scope; assignment attestation and revocation also check that the assignment is active and belongs to a system owned by the acting System owner.
- Governance commands use idempotency keys and snapshot versions; stale writes are rejected. Policy, system ownership and governance state are stored separately, so concurrent external changes are not atomically serialized with governance commands.
- Provider-backed removal must be verified before being marked complete. An unsupported-provider outcome remains unverified.
- Assignment status is not a complete view of direct, inherited or out-of-band access unless connector coverage establishes it. Decisions and operations require attributable immutable evidence and approved retention.

## 6. References

- [Target system architecture](target_system_architecture.md), [business roles process](business_roles.md), [external user process](external_user.md), [internal user process](internal_user.md), and [systems and system roles process](system_roles.md)
- [Access review process](access_review.md)
- [User self-service process](user_self_service.md)
- [Target blueprint](initial_blueprint.md)
