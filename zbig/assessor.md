# Assessor Process Document

## 1. Purpose and Scope

This document describes the Assessor's campaign and finding processes in the **current local zbig prototype**: planning a campaign, certifying or flagging assigned items, and investigating findings by resolving them or requesting assignment revocation.

The Assessor is an API-only persona and is not available in the current UI actor selector. Campaigns snapshot active governance assignments across identity types and systems; they are not a complete inventory of effective access. Review decisions do not participate in onboarding approval or self-service request approval.

**Simulation boundary:** sessions, assignments, directory changes, read-back and operational records are generated for the local prototype and stored in local state. The API actor is not production authentication. There is no live Microsoft Graph or target-system connector, production enforcement, or immutable evidence store in these flows.

## 2. Business Context

```mermaid
flowchart LR
  assessor[Assessor - API only]
  admin[IGA Administrator]
  subgraph zbig[Local zbig prototype]
    api[Governance API and workflows]
    worker[Background worker]
    directory[Entra directory]
    store[(Azurite Table Storage)]
  end
  assessor -->|Plan campaigns, assess assignments, investigate findings| api
  admin -->|Monitor and retry eligible operations| api
  api -->|Persist campaigns, decisions, findings and operations| store
  api -->|Queue revocations| worker
  worker -->|Remove assignment grant reasons and read back| directory
  worker -->|Persist operation outcomes| store
  directory --> store
```

A campaign snapshots active governance assignments generally, including assignments that may not be tied to a business-role catalog entry. A business-role assignment can map to groups and application roles; the assignment's grant reasons are distinct from other valid reasons for the same membership.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

| User | System | Description |
| --- | --- | --- |
| Assessor, API only | zbig governance API | **AS01:** Plan a campaign, assess its assigned items, record certification or findings, and investigate flagged items. |
| IGA Administrator | zbig administration and governance | Monitor operation status and retry eligible failed operations through the shared [access review process](access_review.md#ar03-monitor-and-retry-a-failed-review-operation). |
| Background worker | zbig governance worker | Process directory-backed revocations and persist outcomes. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| Assessor client | zbig governance API | Reads scoped snapshots and submits campaign and assessment commands. |
| zbig governance API | Azurite Table Storage | Persists campaign snapshots, review decisions, findings, operations and command receipts. |
| zbig governance API | zbig background worker | Queues directory-backed assignment revocations. |
| zbig background worker | Entra directory | Removes assignment-specific group and application-role grant reasons and reads back directory-backed outcomes. |
| Entra directory | Azurite Table Storage | Stores prototype users, groups, application roles and membership edges. |

These are local components, not live calls to Microsoft Graph or governed applications.

## 4. Process Flow

### AS01: Plan Campaign, Assess Assignments and Investigate Findings

```mermaid
flowchart TD
  A[Assessor reads governance snapshot] --> B[Submit plan-campaign]
  B --> C{Active assignments exist and reviewer workload stays within 50?}
  C -->|No| D[Reject campaign]
  C -->|Yes| E[Snapshot active assignments for this reviewer]
  E --> F[Submit assess for an undecided item]
  F --> G{Decision}
  G -->|Certified| H[Record certified decision]
  G -->|Flagged| I[Create open finding]
  I --> J[Submit investigate for an open finding]
  J --> K{Outcome}
  K -->|Resolve| L[Record resolved finding]
  K -->|Revoke| M{Assignment still active?}
  M -->|No| N[Reject investigation command]
  M -->|Yes| O[Create revocation operation]
  O --> P{Directory-backed assignment?}
  P -->|Yes| Q[Worker removes this assignment's grant reasons and reads back]
  Q -->|Verified| R[Record verified revocation]
  Q -->|Failed or unknown| S[Keep operation open for reconciliation or Administrator retry]
  P -->|No| T[Record simulated local outcome]
```

The API exposes `GET /api/v1/governance` for snapshots and `POST /api/v1/governance/commands` for commands. The relevant command types are `plan-campaign`, `assess` and `investigate`. Commands require the current snapshot version and an idempotency key; campaign names are trimmed and limited to 1-200 characters. The command payloads carry the campaign name, campaign and assignment IDs, decision or outcome, and snapshot version as applicable. `investigate` also requires a `fail` boolean, a local simulation control for recording an operation failure rather than a live provider result.

Campaign planning includes every active governance assignment in the tenant, without a system or identity-type filter. It is rejected if no active assignments exist or if adding the campaign would put the reviewer's outstanding undecided items above 50. A campaign and its findings are visible only to their assigned reviewer.

Assessment accepts `certified` or `flagged` for an undecided item in the reviewer's campaign. Flagging creates an open finding. It does not recheck whether the assignment remains active after the snapshot; revocation investigation does require the assignment to still be active. A finding can be investigated once, while open, by its assigned reviewer. `resolve` closes the finding; `revoke` marks it `revocation-requested` and creates an operation.

For directory-backed assignments, revocation is asynchronous. The worker removes only this assignment's grant reasons, preserving other valid reasons, and reads back the result before recording verification. An assignment without directory backing has a simulated local outcome, not provider verification. Failed operations are retried by an IGA Administrator under the shared [retry process](access_review.md#ar03-monitor-and-retry-a-failed-review-operation), not by the Assessor.

## 5. Controls and Limitations

- The API validates the tenant session and active actor persona. The Assessor commands require the Assessor persona; this local actor model is not production authentication.
- Governance commands use idempotency keys and snapshot versions; stale writes are rejected. Stored campaign, finding, receipt and operation records are mutable local state.
- Campaigns snapshot active governance assignments, not every direct, inherited or out-of-band entitlement. They do not establish complete effective-access visibility.
- Directory-backed revocation read-back is simulated and does not prove effective access removal at a real provider. Local outcomes are not provider verification.
- Assessment results and findings do not establish immutable evidence or trigger onboarding approval.

## 6. References

- [Access review process](access_review.md)
- [Current system architecture](current_system_architecture.md), [business roles process](business_roles.md), [external user process](external_user.md), [internal user process](internal_user.md), and [systems and system roles process](system_roles.md)
- [Governance service](backend/src/governance.ts), [API routes](backend/src/server.ts), [session routes](backend/src/api/session.ts), and [governance tests](backend/src/storage.test.ts)