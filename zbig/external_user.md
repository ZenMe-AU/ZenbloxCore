# External User Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document describes the intended external-user processes: manager-linked onboarding, invitation acceptance, initial business-role approval, system access approval, owner-granted role additions, reviews and expiry. It includes the people who initiate, approve, administer or support those processes, not only actions performed by the external user.

An external user is represented by a Guest and an onboarding case associated with a Manager, business purpose and expiry. A business role is a catalog entry for a governed system, mapped to directory groups and optionally that system's application roles. A system role is an application role defined on that system and is selected separately from a business role in the intended flow. Neither is a zbig governance persona or system ownership.

The identity provider, invitation delivery mechanism, provisioning permissions, and authoritative verification source are deployment-design decisions. No Internal User identity is required or automatically created, linked, or converted from the Guest.

A separate Manager-initiated internal-user request may select an existing Guest to prefill person details. That request does not send an invitation; after all role decisions resolve and the Member is created and verified, it removes access from and disables the selected Guest. This transition is not part of E01/E02 and does not change ordinary external-user onboarding.

## 2. Business Context Diagram

```mermaid
flowchart LR
  external[External user]
  owner[System owner]
  manager[Manager]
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
  manager -->|Start invitation and approve business roles| portal
  igaAdmin -->|Retry eligible operations| portal
  portal -->|Session, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read identities| directory
  worker -->|Write and verify grants| directory
  api --> state
  worker --> state
  directory --> state
```

### Business Role and System Relationship

```mermaid
flowchart LR
  person[External user] --> guest[Guest]
  person --> actor[External User actor]
  actor -->|Receives| role[Validated business role]
  role -->|Belongs to| system[Governed system]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  role -->|Maps to| groups[groups]
  role -->|May map to| appRoles[system application roles]
  guest -->|Receives approved grant reasons| groups
  guest -->|Receives approved grant reasons| appRoles
```

The Manager who invites the external user selects and approves initial business roles in the same submission. System access roles are selected separately and require an independent decision from each affected system's owner. If the inviter/Manager is also an affected System Owner, only an authorized Delegate explicitly assigned to that system may provide the independent owner-side approval; the Delegate must differ from the inviter/Manager and the External User. If no eligible Delegate is available, only that system's roles remain pending. After the Guest is created, the external user may request additional business roles through the [request process](additional_business_role_request.md#additional-business-role-request-process); the requested role's System Owner or explicitly assigned Delegate decides the request. A System Owner can also grant an existing business role for a system they own through [BR01: Grant Additional Business Role to an Existing User](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). User status follows [US01: View Personal Status](user_self_service.md#us01-view-personal-status).

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automated expiry is described separately in section 5 because it is not a user-initiated action.

| User | System | Description |
| --- | --- | --- |
| Manager, including a System Owner acting as inviter | zbig onboarding | **E01:** Create an external-user case, select initial business roles and system access roles, and approve the business roles at submission. |
| External user | zbig onboarding | **E02:** Accept the invitation and provide profile details. |
| System owner | zbig onboarding approvals | **E04:** Independently approve or reject system access roles for an owned system. |
| External user | zbig governance | **E06:** Request an additional business role for themselves (shared flow BUR01); approval follows the System Owner or assigned Delegate flow BUR02. |
| System owner | zbig governance | **E09:** Attest or revoke an external-user assignment for an owned system (shared flow AR01). |
| IGA Administrator | zbig administration and governance | **E11:** Monitor or retry eligible failed operations (shared flow AR03). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API checks tenant and actor scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists cases, actors, approvals, catalog entries, requests, assignments, operations and attributable evidence. |
| zbig onboarding workflow | Microsoft Entra connector | Issues invitations; acceptance creates the Guest, links the external actor and enables approved business-role and system-role grants. |
| zbig governance workflow | Provider connectors | Writes or removes mapped group and application-role grant reasons and verifies provider outcomes. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued onboarding and governance operations, external expiry, retries and resulting state. |

Provider coverage, invitation delivery, read-back guarantees, and evidence retention must be defined during deployment design.

## 4. Process Flows

### E01: Invite External User and Approve Business Roles

```mermaid
flowchart TD
  A[Manager starts invitation and onboarding case] --> B[Enter external identity, purpose, location and expiry]
  B --> C[Select existing business roles and separate system access roles]
  C --> D{Case, roles and approvers valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Manager approves selected business roles in this submission]
  F --> G[Queue invitation and per-system owner decisions]
  G --> H[Route each system's roles to its owner or explicitly assigned Delegate for same-person conflict - E04]
  G --> I[External user accepts invitation - E02]
  H --> J[Each owner decides only their system's roles independently]
  I --> K[Acceptance creates Guest and links external actor]
  K --> L[Apply Manager-approved business roles]
  K --> M{System Owner decision available for each system?}
  J --> M
  M -->|Approved| N[Apply that system's roles]
  M -->|Pending| O[Keep that system's roles pending]
  M -->|Rejected| P[Do not grant that system's roles]
  M -->|Not applicable| R[No owner decision for a business-role-only invite]
  L --> Q[Show each grant set's independent outcome]
  N --> Q
  O --> Q
  P --> Q
  R --> Q
```

The inviter is the responsible Manager and explicitly approves the selected business roles when submitting the invitation; there is no separate Manager approval task. If the inviter also owns a system with requested access, route that system's owner stage to an authorized Delegate explicitly assigned to that system. The Delegate must be a different person from the inviter/Manager and the External User. If no eligible Delegate is available, keep only that system's roles pending. Each System Owner's decision applies only to their own system: rejection does not block approved roles for another system. Business-role grants do not wait for system-owner decisions, and system-role grants do not wait for decisions about other systems; both wait until the invitation is accepted.

A business-role-only invitation needs only the Manager approval. When system access roles are selected, the distinct System Owner approval for each affected system is also required; a System Owner decision is not added solely to approve business roles.

### E02: Accept Invitation

```mermaid
flowchart TD
  A[External actor opens invitation] --> B[Enter first name, surname and telephone number]
  B --> C{Invitation and manager-linked case valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link External User actor to the Guest]
  F --> G[Apply Manager-approved business roles]
  F --> H{System Owner decision available for each system?}
  H -->|Approved| I[Apply and verify that system's roles]
  H -->|Pending| J[Keep that system's roles pending]
  H -->|Rejected| K[Do not grant that system's roles]
  H -->|Not applicable| L
  G --> L[Show scoped access and operation status]
  I --> L
  J --> L
  K --> L
```

Manager approval for the selected business roles is recorded at E01 submission. There is no separate Manager onboarding task.

### E04: System-Owner Onboarding Decision

```mermaid
flowchart TD
  A[System Owner or explicitly assigned Delegate for same-person conflict opens the system task] --> B[Check system assignment, approver independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Reject only this system's roles]
  D -->|Approve| F{Invitation accepted?}
  F -->|No| G[Wait for acceptance - E02]
  F -->|Yes| H[Assign this system's roles and verify read-back]
  G --> H
```

Requests spanning multiple systems require one decision per distinct affected system. A rejection affects only that system's roles; other systems continue independently. The owner-side approver must differ from the inviter/Manager and the external-user subject. The accountable System Owner decides unless that owner is also the inviter/Manager; in that case, an authorized Delegate explicitly assigned to that system may decide. Delegates may approve onboarding system access only in this same-person case and must differ from both the inviter/Manager and the external-user subject. If no eligible Delegate is available, that system's roles remain pending; a missing or inactive Manager or System Owner does not authorize fulfillment.

### E06: Request Additional Business Role

Shared flow: [BUR01: Request Additional Business Role](additional_business_role_request_use_case.md#bur01-request-additional-business-role). The external user requests a role for themselves; the requested role's System Owner or an explicitly assigned Delegate approves through BUR02. The owner-initiated BR01 grant is a separate process.

### E09: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same group or application role are preserved. Assignments without a provider-supported identity mapping remain unverified.

### E11: Monitor and Retry Failed Governance Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

## 5. Automatic Onboarding-Case Expiry and Access Removal

```mermaid
flowchart TD
  A[Expiry service checks cases with an approved engagement end date] --> B{Expiry reached?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue case expiry]
  D --> E[Remove case grant reasons and disable Guest]
  E --> F[Governance worker handles affected assignment revocations - AR04]
```

The expiry service must process accepted cases when their approved engagement expiry arrives; case state alone must not suppress access removal. Explicit case cancellation or expiry remains a System Owner lifecycle action under [SO03](system_owner.md#so03-cancel-or-explicitly-expire-an-external-case). Governance assignment revocations follow [AR04](access_review.md#ar04-process-automatic-assignment-expiry) as separate operations. Define time-zone, grace-period, renewal, notification, and terminal-state semantics during product design. Connector coverage must disclose direct, inherited, or out-of-band access paths, and read-back must be interpreted within that coverage.

## 6. Controls and Limitations

- The requested onboarding flow has no separate Manager task: the inviter/Manager approves business roles at submission, while each distinct System Owner independently approves only system access for their system. The Manager cannot approve their own system's access; only an explicitly assigned Delegate for that system may provide the independent owner-side approval in this conflict case.
- After creation, external users may request additional business roles for themselves; the requested role's System Owner or an explicitly assigned Delegate decides that request. A System Owner may separately initiate a grant for a system they own. External targets must remain linked to an accepted, non-cancelled, unexpired onboarding case.
- The application must link the external actor to the Guest during invitation acceptance, process each affected System Owner decision independently, and grant additional business roles only through the System Owner process.
- Provider failures, delayed work, and unknown outcomes must remain visible and must not be reported as verified. Evidence must be attributable, immutable, and retained under approved policy.
- Policy and system ownership changes must be versioned and checked when authorizing commands so that concurrent changes cannot silently invalidate an approval.

## 7. References

- [Target system architecture](target_system_architecture.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), and [user self-service process](user_self_service.md)
- [Access review process](access_review.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](proposed_entra_implementation.md)
