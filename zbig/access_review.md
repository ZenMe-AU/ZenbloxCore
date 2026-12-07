# Internal and External User Access Review Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document defines the shared target access-review process for internal and external users. System Owners review active governance assignments for systems they own and record an attestation or initiate revocation. Failed operations and assignment expiry follow shared governance handling. User status viewing is documented in [user_self_service.md](user_self_service.md).

An access review in this document concerns an internal or external user's governance assignment; it is not an onboarding approval.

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
    store[(Azure Table Storage)]
  end
  owner -->|Review, attest or revoke owned-system assignments| portal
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
| IGA Administrator | zbig administration and governance | **AR03:** Monitor and retry eligible failed review-related operations. |
| Background worker | zbig governance worker | **AR04:** Process assignment expiry and revocation when a linked external case ends. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API resolves the tenant and actor scope. |
| zbig governance API | Azure Table Storage and immutable evidence store | Reads assignments and persists attestations, revocation operations and attributable evidence. |
| zbig governance API | zbig background worker | Queues assignment revocations, expiry work and eligible retries. |
| zbig background worker | Provider connectors | Removes assignment-specific grant reasons and verifies provider outcomes. |

Connector coverage, read-back guarantees, and evidence retention must be defined for each governed system.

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
  G -->|No| K[Record outcome as unverified]
```

Only this assignment's grant reasons are removed; other valid reasons for the same group or application role remain. An assignment without a provider-supported identity mapping remains unverified and must not be reported as a provider revocation.

### AR03: Monitor and Retry Failed Operation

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

Assignment expiry uses an approved time-zone and grace-period policy; processing is asynchronous and must expose overdue work. For external users, ending a linked case and revoking governance assignment reasons is separate from removing onboarding-case grant reasons and disabling the Guest. The expiry service must process accepted cases when their approved engagement expiry arrives; case state alone must not suppress access removal. Define reminders, renewal, cancellation, and terminal-state semantics during product design. Connector coverage must disclose direct, inherited, or out-of-band access paths.

## 5. Controls and Limitations

- The backend checks the tenant and active actor. Attestation and revocation require an active assignment belonging to a system owned by the acting System owner.
- Governance commands use idempotency keys and snapshot versions; stale writes are rejected. Policy, system ownership and governance state are stored separately, so concurrent external changes are not atomically serialized with governance commands.
- Provider-backed revocation must be verified before it is marked complete. Removing one assignment's grant reasons must not remove access supported by another valid reason.
- Assignment status is not necessarily a complete view of direct, inherited or out-of-band access. Each connector must disclose effective-access coverage and verification limits.
- Decisions, operations, and receipts require attributable immutable evidence and an approved retention policy.

## 6. References

- [External user process](external_user.md) and [internal user process](internal_user.md)
- [User self-service process](user_self_service.md)
- [Target system architecture](target_system_architecture.md)
- [Target blueprint](initial_blueprint.md)
