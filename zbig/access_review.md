# Internal and External User Access Review Process Document

## 1. Purpose and Scope

This document describes the shared access-review process for internal and external users in the **current local zbig prototype**. System owners review active governance assignments for systems they own, record an attestation or initiate revocation, and users can view their scoped assignment and request status. Failed operations and assignment expiry follow shared governance handling.

An access review in this document concerns an internal or external user's governance assignment; it is not an onboarding approval.

**Simulation boundary:** users, assignments, directory writes and read-back are generated for the local prototype and stored in local state. The actor selector is not production authentication. There is no live Microsoft Graph or target-system connector, production enforcement, user notification guarantee, or immutable evidence store in these flows.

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
  internal -->|View scoped assignment and review status| portal
  external -->|View scoped assignment and review status| portal
  admin -->|Monitor and retry eligible operations| portal
  portal -->|Sessions, snapshots and commands| api
  api -->|Persist decisions and operations| store
  api -->|Queue revocation and expiry work| worker
  worker -->|Remove assignment grant reasons and read back| directory
  worker -->|Persist operation outcomes| store
  directory --> store
```

Internal and external users follow the same assignment-review workflow. The user type changes the identity and lifecycle context, not the System owner's attestation or revocation decision. Other valid reasons for the same group or application-role membership are preserved when one assignment is revoked.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Assignment expiry is an automated worker process.

| User | System | Description |
| --- | --- | --- |
| System owner | zbig governance | **AR01:** Review, attest or revoke an active governance assignment for an owned system. |
| Internal user or External user | zbig portal | **AR02:** View scoped assignment and review status for the bound identity. |
| IGA Administrator | zbig administration and governance | **AR03:** Monitor and retry eligible failed review-related operations. |
| Background worker | zbig governance worker | **AR04:** Process assignment expiry and revocation when a linked external case ends. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, snapshot and command requests; the API resolves the tenant and actor scope. |
| zbig governance API | Azurite Table Storage | Reads assignments and persists attestations, revocation operations and mutable local records. |
| zbig governance API | zbig background worker | Queues assignment revocations, expiry work and eligible retries. |
| zbig background worker | Entra directory | Removes assignment-specific group and application-role grant reasons, then reads back directory-backed outcomes. |
| Entra directory | Azurite Table Storage | Stores prototype users, groups, application roles and membership edges. |

These are local components, not live calls to Microsoft Graph or governed applications.

## 4. Process Flows

### AR01: Review, Attest or Revoke an Assignment

```mermaid
flowchart TD
  A[System owner selects an internal- or external-user assignment] --> B[Check active assignment and owned system]
  B -->|Invalid| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Attest| E[Record attestation]
  D -->|Revoke| F[Create revocation operation]
  F --> G{Directory-backed assignment?}
  G -->|Yes| H[Remove this assignment's grant reasons and read back]
  H -->|Verified| I[Mark revocation verified]
  H -->|Failed or unknown| J[Keep operation open for reconciliation or retry - AR03]
  G -->|No| K[Record local outcome]
```

Only this assignment's grant reasons are removed; other valid reasons for the same group or application role remain. An assignment without directory backing can have a local outcome, but that is not provider verification.

### AR02: View Assignment and Review Status

```mermaid
flowchart TD
  A[Internal or external user opens the portal] --> B[API resolves tenant and active actor]
  B --> C[Load scoped onboarding and governance snapshots]
  C --> D[Show assignments, requests and current status]
  D --> E[Refresh after actions or background processing]
  E --> B
```

The portal exposes scoped status; the prototype does not guarantee a separate notification when an owner records a decision or a background operation completes.

### AR03: Monitor and Retry a Failed Review Operation

```mermaid
flowchart TD
  A[IGA Administrator inspects operation status] --> B{Failed and eligible for retry?}
  B -->|No| C[Continue monitoring or resolve prerequisite]
  B -->|Yes| D[Recheck applicable assignment, policy, mapping and retry limit]
  D -->|Invalid| E[Reject retry]
  D -->|Valid| F[Requeue operation]
  F --> G[Worker reconciles and retries provider work]
  G --> H{Read-back verified?}
  H -->|Yes| I[Record verified outcome]
  H -->|No| J[Retain pending, unknown or failed state]
```

Unknown outcomes are reconciled before missing grant reasons are written again. Retry is bounded; a failed write or read-back is not reported as verified.

### AR04: Process Automatic Assignment Expiry

```mermaid
flowchart TD
  A[Background worker checks active directory-backed assignments] --> B{Assignment expired or linked external case ended?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue revocation unless an operation is already open]
  D --> E[Remove assignment grant reasons and read back]
  E -->|Verified| F[Record verified revocation]
  E -->|Failure or unknown| G[Keep operation open for reconciliation or retry - AR03]
```

Assignment expiry uses UTC calendar dates; the worker queues revocation once the recorded expiry date is earlier than the current UTC date. Processing is asynchronous and not guaranteed at an exact time. For external users, ending a linked case and revoking governance assignment reasons is separate from removing onboarding-case grant reasons and disabling the Guest. Scheduled onboarding-case expiry skips cases already in the `active` phase; an authorized System owner can explicitly expire or cancel a case through the onboarding process. These paths do not model direct, inherited or out-of-band access.

## 5. Controls and Limitations

- The backend checks the tenant and active actor. Attestation and revocation require an active assignment belonging to a system owned by the acting System owner.
- Governance commands use idempotency keys and snapshot versions; stale writes are rejected. Policy, system ownership and governance state are stored separately, so concurrent external changes are not atomically serialized with governance commands.
- Directory-backed revocation is read back before being marked verified. Removing one assignment's grant reasons does not remove access supported by another valid reason.
- Assignment status is not a complete view of direct, inherited or out-of-band access. Read-back does not prove effective access removal at a real provider.
- Operation records and receipts are mutable local state, not immutable evidence. No live provider enforcement or real target-system provisioning is established.

## 6. References

- [External user process](external_user.md) and [internal user process](internal_user.md)
- [Current system architecture](current_system_architecture.md)
- [Governance service](backend/src/governance.ts), [system registry](backend/src/systems.ts), and [governance workflows](backend/src/workflows/)
