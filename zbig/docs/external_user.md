# External User Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

The identity provider, invitation delivery mechanism, provisioning permissions, and authoritative verification source are deployment-design decisions. No Internal User account is required or automatically created during external-user onboarding; this flow does not convert the Guest or create a Member. A separate request from an authenticated internal user can link a new Member to the same human identity as a selected Guest, then disable the Guest, remove all its permissions and verify zero effective access.

A separate internal-user request may select an existing Guest to prefill person details. That request does not send an invitation; after all role decisions resolve and the Member is created and verified, both accounts are linked to the same human identity and the selected Guest is disabled and stripped of all permissions. This transition is not part of E01/E02 and does not change ordinary external-user onboarding.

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
    directory[Entra directory]
    state[(Azure Table Storage and immutable evidence store)]
  end
  external -->|Accept invitation and view assigned access| portal
  owner -->|Decide system access for owned systems| portal
  igaAdmin -->|Retry eligible operations| portal
  portal -->|Session, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read identities| directory
  worker -->|Write and verify grants| directory
  api --> state
  worker --> state
  directory --> state
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| External user | zbig onboarding | **E02:** Accept the invitation and provide profile details. |
| System owner | zbig onboarding approvals | **E04:** Independently approve or reject system access roles for an owned system. |
| System owner | zbig governance | **E09:** Attest or revoke an external-user assignment for an owned system (shared flow AR01). |
| IGA Administrator | zbig administration and governance | **E11:** Monitor or retry eligible failed operations (shared flow AR03). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API checks tenant and identity scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists cases, identities, approvals, catalog entries, requests, assignments, operations and attributable evidence. |
| zbig governance workflow | Provider connectors | Writes or removes mapped group and application-role grant reasons and verifies provider outcomes. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued onboarding and governance operations, retries and resulting state. |

Provider coverage, invitation delivery, read-back guarantees, and evidence retention must be defined during deployment design.

## 4. Process Flows

### E02: Accept Invitation

```mermaid
flowchart TD
  A[External identity opens invitation] --> B[Enter first name, surname and telephone number]
  B --> C{Invitation and case valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link External User identity to the Guest]
  F --> G{System Owner decision available for each system?}
  G -->|Approved| H[Apply and verify that system's roles]
  G -->|Pending| I[Keep that system's roles pending]
  G -->|Rejected| J[Do not grant that system's roles]
  G -->|Not applicable| K[Do not add system access]
  H --> L[Show scoped access and operation status]
  I --> L
  J --> L
  K --> L
```

### E04: System-Owner Onboarding Decision

```mermaid
flowchart TD
  A[Independent System Owner opens the system task] --> B[Check system assignment, approver independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Reject only this system's roles]
  D -->|Approve| F{Invitation accepted?}
  F -->|No| G[Wait for acceptance - E02]
  F -->|Yes| H[Assign this system's roles and verify read-back]
  G --> H
```

Requests spanning multiple systems require one decision per distinct affected system. A rejection affects only that system's roles; other systems continue independently. The owner-side approver must differ from the submitting internal user and the external-user subject. Any assigned System Owner who meets this independence check may decide. If the submitter is also a system owner, another assigned owner decides; without an independent owner, that system's roles remain pending. A missing or inactive System Owner does not authorize fulfillment.

### E09: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same group or application role are preserved. Assignments without a provider-supported identity mapping remain unverified.

### E11: Monitor and Retry Failed Governance Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

## 5. Controls and Limitations

- Provider failures, delayed work, and unknown outcomes must remain visible and must not be reported as verified. Evidence must be attributable, immutable, and retained under approved policy.
- Policy and system ownership changes must be versioned and checked when authorizing commands so that concurrent changes cannot silently invalidate an approval.

## 6. References

- [Target system architecture](target_system_architecture.md)
- [Access review process](access_review.md)
- [Documentation index](README.md)
- [Target system architecture](target_system_architecture.md)
