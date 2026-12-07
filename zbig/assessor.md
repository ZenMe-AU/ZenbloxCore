# Assessor Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document defines the target Assessor campaign and finding processes: planning a campaign, certifying or flagging assigned items, and investigating findings by resolving them or requesting assignment revocation.

The Assessor is a governance persona. Campaigns snapshot active governance assignments across identity types and systems; their scope must not be presented as a complete inventory of effective access unless provider coverage supports that claim. Review decisions do not participate in onboarding approval or self-service request approval.

## 2. Business Context

```mermaid
flowchart LR
  assessor[Assessor]
  admin[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[Governance API and workflows]
    worker[Background worker]
    directory[Entra directory]
    store[(Azure Table Storage and immutable evidence store)]
  end
  assessor -->|Plan campaigns, assess assignments, investigate findings| portal
  portal -->|Authenticated campaign and assessment commands| api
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
| Assessor | zbig portal and governance API | **AS01:** Plan a campaign, assess its assigned items, record certification or findings, and investigate flagged items. |
| IGA Administrator | zbig administration and governance | Monitor operation status and retry eligible failed operations through the shared [access review process](access_review.md#ar03-monitor-and-retry-a-failed-review-operation). |
| Background worker | zbig governance worker | Process directory-backed revocations and persist outcomes. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| Assessor portal | zbig governance API | Reads scoped snapshots and submits campaign and assessment commands. |
| zbig governance API | Azure Table Storage and immutable evidence store | Persists campaign snapshots, review decisions, findings, operations and attributable evidence. |
| zbig governance API | zbig background worker | Queues directory-backed assignment revocations. |
| zbig background worker | Provider connectors | Removes assignment-specific grant reasons and verifies provider outcomes. |

Connector coverage, read-back guarantees, and evidence retention must be defined for each governed system.

## 4. Process Flow

### AS01: Plan Campaign, Assess Assignments and Investigate Findings

```mermaid
flowchart TD
  A[Assessor reads governance snapshot] --> B[Submit plan-campaign]
  B --> C{Scope is valid and each reviewer's planned campaign workload stays within 50?}
  C -->|No| D[Reject campaign or revise scope]
  C -->|Yes| E[Lock campaign population and reviewer assignments]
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
  P -->|No| T[Record outcome as unverified]
```

The API must support campaign snapshots and versioned commands such as `plan-campaign`, `assess` and `investigate`. Commands require a current snapshot version and an idempotency key. Campaign names and payload sizes must be bounded. Provider failures and unknown outcomes must come from operation processing, not a user-controlled test flag.

Campaign planning selects and locks a policy-defined population, which may be scoped by tenant, application, package, risk, or identity population; it is not required to include every active tenant assignment. Assign eligible reviewers during planning and enforce a maximum of 50 decisions per reviewer per campaign across all batches. Monitor aggregate concurrent workload across campaigns separately to reduce reviewer fatigue. A campaign and its findings are visible only to their assigned reviewer.

Assessment accepts `certified` or `flagged` for an undecided item in the reviewer's campaign. Flagging creates an open finding. It does not recheck whether the assignment remains active after the snapshot; revocation investigation does require the assignment to still be active. A finding can be investigated once, while open, by its assigned reviewer. `resolve` closes the finding; `revoke` marks it `revocation-requested` and creates an operation.

For provider-backed assignments, revocation is asynchronous. The worker removes only this assignment's grant reasons, preserving other valid reasons, and reads back the result before recording verification. An assignment without a provider-supported identity mapping remains unverified. Failed operations are retried by an IGA Administrator under the shared [retry process](access_review.md#ar03-monitor-and-retry-a-failed-review-operation), not by the Assessor.

## 5. Controls and Limitations

- The API must validate authenticated tenant scope and the Assessor persona before accepting campaign commands.
- Governance commands use idempotency keys and snapshot versions; stale writes are rejected. Campaign, finding, decision, and operation records require immutable attributable evidence.
- Campaigns snapshot active governance assignments, not every direct, inherited or out-of-band entitlement. They do not establish complete effective-access visibility.
- Provider-backed revocation requires authoritative evidence within the connector's declared scope. Outcomes without that evidence remain unverified.
- Assessment results and findings do not establish immutable evidence or trigger onboarding approval.

## 6. References

- [Access review process](access_review.md)
- [Target system architecture](target_system_architecture.md), [business roles process](business_roles.md), [external user process](external_user.md), [internal user process](internal_user.md), and [systems and system roles process](system_roles.md)
- [Target blueprint](initial_blueprint.md)