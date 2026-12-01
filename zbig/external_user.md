# External User Process Document

## 1. Purpose and Scope

This document describes external-user processes in the **current local zbig prototype**: sponsored onboarding, invitation acceptance, business-role approval, subsequent access requests, reviews, cancellation and expiry. It includes the people who initiate, approve, administer or support those processes, not only actions performed by the external user.

An external user is represented by a simulated Guest and an onboarding case with a sponsor, business purpose and expiry. A business role is a catalog entry for a governed system, mapped to mock directory groups and optionally that system's application roles. It is not a zbig governance persona or system ownership.

**Simulation boundary:** the local actor selector and mock sign-in are not real authentication. The invitation does not send email or authenticate through a home identity provider. Directory changes and verification use a mock Entra implementation backed by Azurite, not Microsoft Entra ID or Microsoft Graph. No internal employee identity is required or automatically created, linked or converted from the Guest.

## 2. Business Context Diagram

```mermaid
flowchart LR
  external[External user]
  owner[System owner]
  manager[Manager]
  resource[Resource owner or delegate]
  ciso[CISO delegate]
  admin[Administrator]
  operator[IGA operator]
  subgraph zbig[Local zbig prototype]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    directory[Mock Entra directory]
    state[(Azurite Table Storage)]
  end
  external -->|Accept invitation and request access| portal
  owner -->|Create case and decide scoped access| portal
  manager -->|Decide onboarding approval| portal
  resource -->|Decide assigned approvals| portal
  ciso -->|Independent access decision| portal
  admin -->|Bind actor to mock Guest| portal
  operator -->|Monitor and retry failed operations| portal
  portal -->|Session, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read simulated identities| directory
  worker -->|Write and verify mock grants| directory
  api --> state
  worker --> state
  directory --> state
```

### Business Role and System Relationship

```mermaid
flowchart LR
  person[External user] --> guest[Mock Guest]
  person --> actor[External User simulated actor]
  actor -->|Requests| role[Validated business role]
  role -->|Belongs to| system[Governed system]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  role -->|Maps to| groups[Mock groups]
  role -->|May map to| appRoles[Mock system application roles]
  guest -->|Receives approved grant reasons| groups
  guest -->|Receives approved grant reasons| appRoles
```

The system owner can select only business roles for systems they own when initiating onboarding. Self-service governance requests also check that the role is validated and the external user is eligible. A role assignment does not grant the System owner or other governance persona.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automated expiry is described separately in section 5 because it is not a user-initiated action.

| User | System | Description |
| --- | --- | --- |
| System owner | zbig onboarding | **E01:** Create a sponsored external-user case and submit eligible business roles for approval. |
| External user | zbig onboarding | **E02:** Accept the mock invitation and provide profile details. |
| Manager | zbig onboarding approvals | **E03:** Approve or reject the assigned first-stage onboarding task. |
| Resource owner or delegate | zbig onboarding approvals | **E04:** Approve or reject assigned second-stage onboarding tasks. |
| Administrator | zbig administration and mock directory | **E05:** Bind an active External User actor to the matching mock Guest for self-service requests. |
| External user | zbig governance | **E06:** Submit a request for a validated business role, with justification, sponsor and engagement expiry. |
| System owner or assigned system delegate | zbig governance | **E07:** Approve, reject or refer the first-stage self-service request. |
| CISO delegate | zbig governance | **E08:** Approve, reject or refer the independent second-stage self-service request. |
| System owner | zbig governance | **E09:** Attest or revoke an external-user assignment for an owned system. |
| System owner | zbig onboarding | **E10:** Cancel an eligible external-user onboarding case. |
| IGA operator | zbig governance | **E11:** Monitor and retry an eligible failed assignment or revocation operation. |
| External user | zbig portal | **E12:** View the user's scoped onboarding and access-request status. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, snapshot and command requests; the API checks the tenant and simulated actor. |
| zbig API | Azurite Table Storage | Persists cases, actors, approvals, catalog entries, requests, assignments, operations and mutable local audit records. |
| zbig onboarding workflow | Mock Entra directory | Creates and redeems a mock invitation, creates a Guest, and assigns or removes case grant reasons. |
| zbig governance workflow | Mock Entra directory | Writes or removes mapped group and application-role grant reasons and reads back directory-backed assignments. |
| zbig background worker | Workflow services and Azurite | Processes queued onboarding and governance operations, external expiry, retries and resulting state. |
| Mock Entra directory | Azurite Table Storage | Stores synthetic users, invitations, groups, application roles and membership edges. |

These are local components. There is no live external identity provider, Microsoft Graph connector, email delivery or immutable audit store in this flow.

## 4. Process Flows

### E01: Create Sponsored External-User Case

```mermaid
flowchart TD
  A[System owner creates onboarding case] --> B[Enter external email, name, company, sponsor, purpose, location and expiry]
  B --> C[Select validated roles for owned systems]
  C --> D{Case, roles and approvers valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Queue invitation operation]
  F --> G{Mock invitation succeeds?}
  G -->|No| H[Record failure; correct or retry]
  G -->|Yes| I[Create mock Guest and invitation]
  I --> J[Prepare manager and resource-owner approval tasks]
  I --> K[External user accepts invitation - E02]
  J --> L[Manager and resource owners decide - E03 and E04]
  K --> M[Wait for acceptance and required approvals]
  L --> M
  M --> N[Assign approved mock grants and verify read-back]
```

A proposal can be submitted with the invitation or separately after the invitation exists. Acceptance and approvals can occur in either order; approved grants are applied only after both conditions are satisfied. Submission does not itself constitute approval.

### E02: Accept Invitation

```mermaid
flowchart TD
  A[External actor opens invited case] --> B[Enter first name, surname and telephone number]
  B --> C{Case, sponsorship and mock Guest valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Queue acceptance and redeem mock invitation]
  E --> F{Business roles already approved?}
  F -->|No| G[Record acceptance and wait for approvals]
  F -->|Yes| H[Assign approved mock grants and verify read-back]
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
  D -->|Approve| F[Record decision and route to resource owners - E04]
```

### E04: Resource-Owner Onboarding Decision

```mermaid
flowchart TD
  A[Assigned resource owner or delegate opens task] --> B[Check assignment, independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection; do not grant proposed roles]
  D -->|Approve| F{All required resource owners approved?}
  F -->|No| G[Wait for remaining decisions]
  F -->|Yes| H[Record approval and prepare fulfillment]
  H --> I{Invitation accepted?}
  I -->|No| J[Wait for acceptance - E02]
  I -->|Yes| K[Assign approved mock grants and verify read-back]
  J --> K
```

Requests spanning multiple systems can require multiple independent resource-owner decisions. An expired or unavailable approval policy does not authorize fulfillment.

### E05: Bind External Actor to Mock Guest

```mermaid
flowchart TD
  A[Administrator opens actor and directory administration] --> B[Select active External User actor and mock Guest]
  B --> C{Matching active identity and binding valid?}
  C -->|No| D[Reject binding and correct selection]
  C -->|Yes| E[Persist actor-to-directory identity binding]
  E --> F[External user can submit an eligible request - E06]
```

Binding alone does not grant access: the Guest must also be linked to an accepted, current sponsored onboarding case for self-service requests.

### E06: Request Additional Business Access

```mermaid
flowchart TD
  A[External user selects validated business role] --> B[Enter justification, sponsor, engagement end and duration]
  B --> C[Check active bound Guest and accepted sponsored case]
  C --> D[Check sponsor matches case and engagement ends within case expiry]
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
  D -->|Approve| G[Record first-stage approval and route to CISO delegate - E08]
```

### E08: Independent Self-Service Decision and Fulfillment

```mermaid
flowchart TD
  A[Assigned CISO delegate opens owner-approved request] --> B[Recheck independence, owner, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to another eligible CISO delegate]
  F --> B
  D -->|Approve| G[Create fulfillment operation]
  G --> H[Worker writes mapped mock group and application-role grant reasons]
  H --> I{Read-back confirms grants?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Retain operation for reconciliation or retry - E11]
```

### E09: Attest or Revoke an Assignment

```mermaid
flowchart TD
  A[System owner selects external-user assignment] --> B[Check active assignment and owned system]
  B -->|Invalid| C[Reject command]
  B -->|Valid| D{Action}
  D -->|Attest| E[Record attestation]
  D -->|Revoke| F[Create revocation operation]
  F --> G[Remove this assignment's mock grant reasons]
  G --> H{Read-back confirms removal?}
  H -->|Yes| I[Mark directory-backed revocation verified]
  H -->|No or unknown| J[Retain operation for reconciliation or retry - E11]
```

Other valid reasons for the same mock group or application role are preserved. Fixture-only assignments without a directory identity have a simulated outcome, not provider verification.

### E10: Cancel Sponsored Case

```mermaid
flowchart TD
  A[System owner selects external onboarding case] --> B{Case eligible for cancellation?}
  B -->|No| C[Reject cancellation]
  B -->|Yes| D[Queue cancellation operation]
  D --> E[Remove case grant reasons and disable the mock Guest]
  E --> F[Record cancellation and removal outcome]
  F --> G[Governance worker detects ended sponsorship and queues applicable assignment revocations]
  G --> H[Verify removal or retain operation for reconciliation]
```

The Guest record remains available for inspection. Cancellation and the subsequent governance revocations are separate operations; they should not be treated as one atomic transaction.

### E11: Monitor and Retry Failed Governance Operation

```mermaid
flowchart TD
  A[IGA operator inspects operation status] --> B{Failed and eligible for retry?}
  B -->|No| C[Continue monitoring or resolve prerequisite]
  B -->|Yes| D[Recheck request or assignment, policy and retry limit]
  D -->|Invalid| E[Reject retry]
  D -->|Valid| F[Requeue operation]
  F --> G[Worker reconciles and retries mock provider work]
  G --> H{Read-back verified?}
  H -->|Yes| I[Record verified outcome]
  H -->|No| J[Retain pending, unknown or failed state]
```

Unknown outcomes are reconciled before missing grant reasons are written again. Retry is bounded; a failed write or read-back is not reported as verified.

### E12: View Personal Status

```mermaid
flowchart TD
  A[External actor opens portal] --> B[API resolves tenant and active simulated actor]
  B --> C[Load scoped onboarding and governance snapshots]
  C --> D[Show available invitation, requests, assignments and status]
  D --> E[Refresh after decisions or background processing]
  E --> B
```

## 5. Automatic Expiry and Access Removal

```mermaid
flowchart TD
  A[Worker checks non-active onboarding cases and active assignments] --> B{Non-active case expired?}
  B -->|Yes| C[Queue case expiry]
  C --> D[Remove case grant reasons and disable mock Guest]
  D --> E[Governance worker detects ended sponsorship]
  B -->|No| F{Assignment expired or sponsorship ended?}
  F -->|Yes| G[Queue assignment revocation]
  F -->|No| H[Continue monitoring]
  E --> G
  G --> I[Remove assignment grant reasons and read back]
  I -->|Verified| J[Record verified revocation]
  I -->|Failure or unknown| K[Keep operation open for reconciliation or retry]
```

Scheduled onboarding expiry is processed asynchronously only for cases not in the `active` phase; active cases are skipped, so their Guest and onboarding grant reasons are not automatically removed at the case expiry date. An authorized System owner can submit the onboarding `expire` command through the API or cancel the case. Cancellation and explicit expiry remove case grants and disable the Guest; governance assignment revocations remain separate operations. Assignment expiry is also asynchronous, not guaranteed at an exact time. The mock does not model direct, inherited or out-of-band access, so read-back is not proof of effective access removal in a real provider.

## 6. Controls and Limitations

- The backend checks the active tenant and actor, owner scope, approver independence, eligibility and current approval policy. Governance commands also use an idempotency key and snapshot version; stale writes are rejected.
- External self-service requests require an enabled, bound mock Guest and an accepted, non-cancelled, unexpired onboarding case. The sponsor must match the case and the requested engagement must not outlast it.
- Onboarding approval is **manager then resource owner**; later self-service access approval is **system owner then CISO delegate**. These are separate workflows.
- Simulated directory writes and read-back, operation receipts and audit records do not establish production identity assurance, real-provider enforcement or immutable evidence. Provider failures, delayed work and unknown outcomes remain visible rather than being treated as verified.
- Policy and system ownership are stored separately from governance transactions; concurrent external changes to those tables are not atomically serialized with governance commands.

## 7. References

- [Current system architecture](current_system_architecture.md)
- [Backend runbook](backend/README.md)
- [Onboarding validation](backend/src/workflows/validation.ts), [onboarding transitions](backend/src/workflows/transition.ts), and [approval fulfillment](backend/src/workflows/approval-orchestration.ts)
- [Governance service](backend/src/governance.ts) and [system registry](backend/src/systems.ts)