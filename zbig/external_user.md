# External User Process Document

## 1. Purpose and Scope

This document describes external-user processes in the **current local zbig prototype**: manager-linked onboarding, invitation acceptance, business-role approval, subsequent access requests, reviews, cancellation and expiry. It includes the people who initiate, approve, administer or support those processes, not only actions performed by the external user.

An external user is represented by a Guest and an onboarding case associated with a Manager, business purpose and expiry. A business role is a catalog entry for a governed system, mapped to directory groups and optionally that system's application roles. It is not a zbig governance persona or system ownership.

**Simulation boundary:** the local actor selector and sign-in are not real authentication. The invitation does not send email or authenticate through a home identity provider. Directory changes and verification use an Entra implementation backed by Azurite, not Microsoft Entra ID or Microsoft Graph. No internal employee identity is required or automatically created, linked or converted from the Guest.

## 2. Business Context Diagram

```mermaid
flowchart LR
  external[External user]
  owner[System owner]
  manager[Manager]
  resource[System owner]
  igaAdmin[IGA Administrator]
  subgraph zbig[Local zbig prototype]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    directory[Entra directory]
    state[(Azurite Table Storage)]
  end
  external -->|Accept invitation and request access| portal
  owner -->|Create case and decide scoped access| portal
  manager -->|Decide onboarding approval| portal
  resource -->|Decide assigned approvals| portal
  igaAdmin -->|Bind actors, decide independent access, and retry eligible operations| portal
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
  actor -->|Requests| role[Validated business role]
  role -->|Belongs to| system[Governed system]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  role -->|Maps to| groups[groups]
  role -->|May map to| appRoles[system application roles]
  guest -->|Receives approved grant reasons| groups
  guest -->|Receives approved grant reasons| appRoles
```

The system owner can select only business roles for systems they own when initiating onboarding. Self-service governance requests also check that the role is validated and the external user is eligible. A role assignment does not grant the System owner or other governance persona.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automated expiry is described separately in section 5 because it is not a user-initiated action.

| User | System | Description |
| --- | --- | --- |
| System owner | zbig onboarding | **E01:** Create a manager-linked external-user case and submit eligible business roles for approval. |
| External user | zbig onboarding | **E02:** Accept the invitation and provide profile details. |
| Manager | zbig onboarding approvals | **E03:** Approve or reject the assigned first-stage onboarding task. |
| System owner | zbig onboarding approvals | **E04:** Approve or reject assigned second-stage onboarding tasks. |
| External user | zbig governance | **E06:** Submit a request for a validated business role, with justification, Manager and engagement expiry. |
| System owner or assigned system delegate | zbig governance | **E07:** Approve, reject or refer the first-stage self-service request. |
| System owner | zbig governance | **E09:** Attest or revoke an external-user assignment for an owned system (shared flow AR01). |
| System owner | zbig onboarding | **E10:** Cancel an eligible external-user onboarding case. |
| IGA Administrator | zbig administration and governance | **E05, E08, E11:** Bind the External User actor to its Guest, approve or reject assigned independent self-service requests, and monitor or retry eligible failed operations (shared flow AR03). |
| External user | zbig portal | **E12:** View the user's scoped assignment and request status (shared flow AR02). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, snapshot and command requests; the API checks the tenant and actor. |
| zbig API | Azurite Table Storage | Persists cases, actors, approvals, catalog entries, requests, assignments, operations and mutable local audit records. |
| zbig onboarding workflow | Entra directory | Creates and redeems an invitation, creates a Guest, and assigns or removes case grant reasons. |
| zbig governance workflow | Entra directory | Writes or removes mapped group and application-role grant reasons and reads back directory-backed assignments. |
| zbig background worker | Workflow services and Azurite | Processes queued onboarding and governance operations, external expiry, retries and resulting state. |
| Entra directory | Azurite Table Storage | Stores prototype users, invitations, groups, application roles and membership edges. |

These are local components. There is no live external identity provider, Microsoft Graph connector, email delivery or immutable audit store in this flow.

## 4. Process Flows

### E01: Create Manager-Linked External-User Case

```mermaid
flowchart TD
  A[System owner creates onboarding case] --> B[Enter external email, name, company, Manager, purpose, location and expiry]
  B --> C[Select validated roles for owned systems]
  C --> D{Case, roles and approvers valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Queue invitation operation]
  F --> G{invitation succeeds?}
  G -->|No| H[Record failure; correct or retry]
  G -->|Yes| I[Create Guest and invitation]
  I --> J[Prepare manager and system-owner approval tasks]
  I --> K[External user accepts invitation - E02]
  J --> L[Manager and system owners decide - E03 and E04]
  K --> M[Wait for acceptance and required approvals]
  L --> M
  M --> N[Assign approved grants and verify read-back]
```

A proposal can be submitted with the invitation or separately after the invitation exists. Acceptance and approvals can occur in either order; approved grants are applied only after both conditions are satisfied. Submission does not itself constitute approval.

### E02: Accept Invitation

```mermaid
flowchart TD
  A[External actor opens invited case] --> B[Enter first name, surname and telephone number]
  B --> C{Manager-linked case and Guest valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Queue acceptance and redeem invitation]
  E --> F{Business roles already approved?}
  F -->|No| G[Record acceptance and wait for approvals]
  F -->|Yes| H[Assign approved grants and verify read-back]
  G -->|Approval completed later| H
  H --> I[Show resulting access or pending failure]
```

### E03: Manager Onboarding Decision

```mermaid
flowchart TD
  A[Manager opens assigned onboarding task] --> B[Check assigned actor, independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Manager decision}
  D -->|Reject| E[Record rejection; do not grant proposed roles]
  D -->|Approve| F[Record decision and route to affected systems' owners - E04]
```

### E04: System-Owner Onboarding Decision

```mermaid
flowchart TD
  A[Assigned System owner opens task] --> B[Check system assignment, Manager independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection; do not grant proposed roles]
  D -->|Approve| F{All distinct affected system owners approved?}
  F -->|No| G[Wait for remaining decisions]
  F -->|Yes| H[Record approval and prepare fulfillment]
  H --> I{Invitation accepted?}
  I -->|No| J[Wait for acceptance - E02]
  I -->|Yes| K[Assign approved grants and verify read-back]
  J --> K
```

Requests spanning multiple systems require one owner stage per distinct affected system. The accountable System owner may approve a proposal they submitted, but cannot be the Manager or the external-user subject. Delegates cannot approve onboarding requests. An expired or unavailable Manager policy does not authorize fulfillment.

### E05: Bind External Actor to Guest

```mermaid
flowchart TD
  A[IGA Administrator opens actor and directory administration] --> B[Select active External User actor and Guest]
  B --> C{Matching active identity and binding valid?}
  C -->|No| D[Reject binding and correct selection]
  C -->|Yes| E[Persist actor-to-directory identity binding]
  E --> F[External user can submit an eligible request - E06]
```

Binding alone does not grant access: the Guest must also be linked to an accepted, current manager-linked onboarding case for self-service requests.

### E06: Request Additional Business Access

```mermaid
flowchart TD
  A[External user selects validated business role] --> B[Enter justification, Manager, engagement end and duration]
  B --> C[Check active bound Guest and accepted manager-linked case]
  C --> D[Check Manager matches case and engagement ends within case expiry]
  D --> E[Check eligibility, policy, duration, existing access and separation of duties]
  E -->|Invalid| F[Reject request with error]
  E -->|Valid| G[Persist request, role mapping and policy versions]
  G --> H[Route to system owner - E07]
```

The assignment expiry is bounded by the requested duration, engagement end and case expiry. Finance analyst and Payroll administrator are examples of incompatible seeded roles in governance checks.

### E07: System-Owner Self-Service Decision

```mermaid
flowchart TD
  A[System owner opens request for owned system] --> B[Recheck ownership, independence, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to eligible explicit system delegate]
  F --> B
  D -->|Approve| G[Record first-stage approval and route to IGA Administrator - E08]
```

### E08: Independent Self-Service Decision and Fulfillment

```mermaid
flowchart TD
  A[Assigned IGA Administrator opens owner-approved request] --> B[Recheck independence, owner, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Approve| G[Create fulfillment operation]
  G --> H[Worker writes mapped group and application-role grant reasons]
  H --> I{Read-back confirms grants?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Retain operation for reconciliation or retry - E11]
```

### E09: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same group or application role are preserved. Assignments without a directory identity have a local outcome, not provider verification.

### E10: Cancel Manager-Linked Case

```mermaid
flowchart TD
  A[System owner selects external onboarding case] --> B{Case eligible for cancellation?}
  B -->|No| C[Reject cancellation]
  B -->|Yes| D[Queue cancellation operation]
  D --> E[Remove case grant reasons and disable the Guest]
  E --> F[Record cancellation and removal outcome]
  F --> G[Governance worker detects the ended manager-linked case and queues applicable assignment revocations]
  G --> H[Verify removal or retain operation for reconciliation]
```

The Guest record remains available for inspection. Cancellation and the subsequent governance revocations are separate operations; they should not be treated as one atomic transaction.

### E11: Monitor and Retry Failed Governance Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

### E12: View Personal Status

```mermaid
flowchart TD
  A[External actor opens portal] --> B[API resolves tenant and active actor]
  B --> C[Load scoped onboarding and governance snapshots]
  C --> D[Show available invitation, requests, assignments and status]
  D --> E[Refresh after decisions or background processing]
  E --> B
```

## 5. Automatic Onboarding-Case Expiry and Access Removal

```mermaid
flowchart TD
  A[Worker checks non-active onboarding cases] --> B{Case expired?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue case expiry]
  D --> E[Remove case grant reasons and disable Guest]
  E --> F[Governance worker handles affected assignment revocations - AR04]
```

Scheduled onboarding expiry is processed asynchronously only for cases not in the `active` phase; active cases are skipped, so their Guest and onboarding grant reasons are not automatically removed at the case expiry date. For other cases, the worker uses UTC calendar dates and considers a case expired only once its recorded expiry date is earlier than the current UTC date. An authorized System owner can submit the onboarding `expire` command through the API or cancel the case. Cancellation and explicit expiry remove case grants and disable the Guest; governance assignment revocations follow [AR04](access_review.md#ar04-process-automatic-assignment-expiry) as separate operations. Assignment expiry uses UTC calendar dates and is processed asynchronously once the recorded date is earlier than the current UTC date, not at a guaranteed exact time. The system does not model direct, inherited or out-of-band access, so read-back is not proof of effective access removal in a real provider.

## 6. Controls and Limitations

- The backend checks the active tenant and actor, owner scope, approver independence, eligibility and current approval policy. Governance commands also use an idempotency key and snapshot version; stale writes are rejected.
- External self-service requests require an enabled, bound Guest and an accepted, non-cancelled, unexpired onboarding case. The Manager must match the case and the requested engagement must not outlast it.
- Onboarding approval is **Manager then each affected system's owner**; the proposing owner may approve their own stage, while the Manager remains independent. Later self-service access approval is **system owner then IGA Administrator**. These are separate workflows.
- directory writes and read-back, operation receipts and audit records do not establish production identity assurance, real-provider enforcement or immutable evidence. Provider failures, delayed work and unknown outcomes remain visible rather than being treated as verified.
- Policy and system ownership are stored separately from governance transactions; concurrent external changes to those tables are not atomically serialized with governance commands.

## 7. References

- [Current system architecture](current_system_architecture.md)
- [Access review process](access_review.md)
- [Backend runbook](backend/README.md)
- [Onboarding validation](backend/src/workflows/validation.ts), [onboarding transitions](backend/src/workflows/transition.ts), and [approval fulfillment](backend/src/workflows/approval-orchestration.ts)
- [Governance service](backend/src/governance.ts) and [system registry](backend/src/systems.ts)
