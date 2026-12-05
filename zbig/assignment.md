# Assignment Process Document

## 1. Purpose and Scope

This document describes the shared assignment-review processes for internal and external users in the **current local zbig prototype**: system-owner attestation or revocation, user status visibility, retrying eligible operations, and processing assignment expiry. Internal users are represented by Members; external users are represented by Guests associated with onboarding cases. These identity and lifecycle differences do not change the System owner's attestation or revocation process.

Assignment review is separate from request approval, onboarding approval, and Assessor campaign certification. A business-role assignment can map to groups and application roles; revoking it removes only that assignment's grant reasons, preserving other valid reasons for the same membership.

**Simulation boundary:** the local actor selector is not production authentication. Assignments, directory changes, read-back and operational records are generated for the prototype and stored in local state. There is no live Microsoft Graph or target-system connector, production enforcement, guaranteed user notifications, or immutable evidence store in these flows.

## 2. Business Context

```mermaid
flowchart LR
  owner[System owner]
  internal[Internal user]
  external[External user]
  admin[IGA Administrator]
  subgraph zbig[Local zbig prototype]
    portal[Portal]
    api[Governance API and workflows]
    worker[Background worker]
    directory[Entra directory]
    store[(Azurite Table Storage)]
  end
  owner -->|Review, attest or revoke owned-system assignments| portal
  internal -->|View own scoped assignment and request status| portal
  external -->|View own scoped assignment and request status| portal
  admin -->|Monitor and retry eligible operations| portal
  portal -->|Sessions, snapshots and commands| api
  api -->|Persist campaigns, decisions and operations| store
  api -->|Queue revocations and expiry work| worker
  worker -->|Remove assignment grant reasons and read back| directory
  worker -->|Persist operation outcomes| store
  directory --> store
```

Internal and external users follow the same assignment-review workflow. User status is scoped to the active actor and does not provide a complete effective-access inventory. Attestations and revocations do not participate in onboarding approval, self-service request approval, or Assessor campaign decisions.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Assignment expiry is an automated worker process.

| User | System | Description |
| --- | --- | --- |
| System owner | zbig governance | **AR01:** Review, attest or revoke an active internal- or external-user assignment for an owned system. |
| Internal user or External user | zbig portal | **AR02:** View scoped assignment, request and current status for the bound identity. |
| IGA Administrator | zbig administration and governance | **AR03:** Monitor operation status and retry eligible failed review-related operations. |
| Background worker | zbig governance worker | **AR04:** Process directory-backed assignment expiry and applicable external-case revocations. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| System owner client | zbig governance API | Sends assignment review commands; the API resolves the tenant and validates the active actor. |
| zbig governance API | Azurite Table Storage | Persists assignments, attestations, operations and mutable local records. |
| zbig governance API | zbig background worker | Queues assignment revocations, expiry work and eligible retries. |
| zbig background worker | Entra directory | Removes assignment-specific group and application-role grant reasons and reads back directory-backed outcomes. |
| Entra directory | Azurite Table Storage | Stores prototype users, groups, application roles and membership edges. |

These are local components, not live calls to Microsoft Graph or governed applications.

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
  G -->|No| K[Record local outcome]
```

The System owner must own the assignment's governed system. Only this assignment's grant reasons are removed; other valid reasons for the same group or application role are preserved. Directory-backed revocation is read back before being marked verified. Assignments without a directory identity have a local outcome, not provider verification. This owner attestation is distinct from an Assessor certifying an assignment in a campaign.

### AR02: View Assignment and Request Status

```mermaid
flowchart TD
  A[Internal or external user opens the portal] --> B[API resolves tenant and active actor]
  B --> C[Load scoped onboarding and governance snapshots]
  C --> D[Show own assignments, requests and current status]
  D --> E[Refresh after actions or background processing]
  E --> B
```

Status visibility is scoped to the user's bound identity. It does not imply a separate notification when an owner records a decision or a background operation completes.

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

### AR04: Process Automatic Assignment Expiry

```mermaid
flowchart TD
  A[Background worker checks active directory-backed assignments] --> B{Assignment expired or manager-linked case ended?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue revocation unless an operation is already open]
  D --> E[Remove assignment grant reasons and read back]
  E -->|Verified| F[Record verified revocation]
  E -->|Failure or unknown| G[Keep operation open for reconciliation or retry - AR03]
```

Assignment expiry uses UTC calendar dates; the worker queues revocation once the recorded expiry date is earlier than the current UTC date. Processing is asynchronous and not guaranteed at an exact time. For internal users, the assignment expiry follows the requested access duration. For external users, expiry is the earliest of the requested duration, engagement end, and linked-case expiry; a cancelled, unaccepted, or missing linked case can also trigger revocation. Governance-assignment revocation remains separate from onboarding-case grant removal and Guest disabling. Scheduled onboarding-case expiry skips cases already in the `active` phase; an authorized System owner can explicitly expire or cancel a case through the external-user process. Only directory-backed active assignments are processed by this worker. These flows do not model direct, inherited or out-of-band access.

## 5. Controls and Limitations

- The API checks tenant and actor scope; assignment attestation and revocation also check that the assignment is active and belongs to a system owned by the acting System owner.
- Governance commands use idempotency keys and snapshot versions; stale writes are rejected. Policy, system ownership and governance state are stored separately, so concurrent external changes are not atomically serialized with governance commands.
- Directory-backed removal is read back before being marked verified. Local outcomes for assignments without directory backing are not provider verification; read-back does not prove effective access removal at a real provider.
- Assignment status is not a complete view of direct, inherited or out-of-band access. Campaigns, findings, command receipts and operation records are mutable local state, not immutable evidence. No live provider enforcement or real target-system provisioning is established.

## 6. References

- [Current system architecture](current_system_architecture.md), [business roles process](business_roles.md), [external user process](external_user.md), [internal user process](internal_user.md), and [systems and system roles process](system_roles.md)
- [Access review process](access_review.md)
- [Governance service](backend/src/governance.ts), [system registry](backend/src/systems.ts), and [governance workflows](backend/src/workflows/)
