# Systems and System Roles Process Document

## 1. Purpose and Scope

This document describes how the **current local zbig prototype** represents governed systems and their system roles, and how people configure, request, approve, inspect and remove access to them.

Here, a **system role** means an application role defined on a system's service principal. A **business role** is a requestable catalog entry for one system that maps to groups and optionally application-role values. A **System owner** is a governance persona assigned to a system, not an application role. A group is another type of mapped grant, not an application role.

**Simulation boundary:** systems, service principals, users, roles and grants are local prototype data stored in Azurite. Actor selection and sign-in are not production authentication. There is no live Microsoft Entra ID or Microsoft Graph connector, target-system permission enforcement or immutable evidence store in these processes.

### Current Implementation Boundaries

- An administrator configures application-role values as part of a draft business-role mapping. The backend creates or ensures the corresponding role definitions for the selected system; there is no separate standalone system-role management screen in the current UI.
- The administrator configuration API currently requires at least one group, even when application roles are included. The UI form permits submitting a role-only mapping, but the backend rejects it.
- Catalog retirement changes a business-role entry's status. It does not itself delete the application-role definition or prove that every access path has been removed. There is no standalone role-definition deletion workflow documented here.
- The seeded business roles have no application-role mappings. Configured values such as `Reader` are illustrative, not claims about a live application.

## 2. Business Context Diagram

```mermaid
flowchart LR
  igaAdmin[IGA Administrator]
  internal[Internal user]
  external[External user]
  owner[System owner]
  manager[Manager]
  resource[System owner]
  assessor[Assessor - API only]
  subgraph zbig[Local zbig prototype]
    portal[Portal]
    api[API and workflow services]
    registry[system registry]
    catalog[Business-role catalog and policy]
    worker[Background worker]
    directory[Entra directory and app roles]
    store[(Azurite Table Storage)]
  end
  igaAdmin -->|Configure, validate, approve independently, and retry eligible operations| portal
  internal -->|Request mapped access| portal
  external -->|Accept invitation and request access| portal
  owner -->|Propose, approve and review access| portal
  manager -->|Decide onboarding approval| portal
  resource -->|Decide assigned approvals| portal
  assessor -->|Campaign and finding commands| api
  portal -->|Sessions, snapshots and commands| api
  api --> registry
  api --> catalog
  api --> directory
  api -->|Queue and process work| worker
  worker -->|Write and read back grants| directory
  registry --> store
  catalog --> store
  api --> store
  worker --> store
  directory --> store
```

### System and Role Model

```mermaid
flowchart TD
  tenant[Tenant] --> system[Governed system]
  system -->|Identified by| principal[service principal]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  principal -->|Defines| systemRole[application role]
  business[Business-role catalog entry] -->|Belongs to| system
  business -->|Maps to one or more| group[groups]
  business -->|May map to| systemRole
  user[Member or Guest] --> assignment[Application-role grant reason]
  assignment --> systemRole
  case[Onboarding case] -->|Can justify| assignment
  governance[Governance assignment] -->|Can justify| assignment
```

The role definition records tenant, service-principal ID, role ID, value and display name. Its tenant-scoped ID is derived from the tenant, service principal and value; the same value in two systems identifies distinct roles. Each grant record identifies the user, service principal, app-role ID and source reason. The directory view deduplicates role display per user and role, while separate underlying reasons can remain.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automatic expiry and manager-association cleanup are described in section 5.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration, catalog and governance | **S01-S05, S08, S14:** Configure systems, role mappings and requester bindings; validate or retire catalog entries; decide independent requests; monitor and retry eligible operations (shared flow AR03). |
| Internal user or External user | zbig governance | **S06:** Request a validated business role that may contain system roles. |
| System owner or assigned system delegate | zbig governance | **S07:** Approve, reject or refer the first-stage self-service request. |
| System owner | zbig onboarding | **S09:** Propose mapped business roles for a manager-linked external-user case. |
| External user | zbig onboarding | **S10:** Accept the invitation required for onboarding role fulfillment. |
| Manager; System owner | zbig onboarding approvals | **S11:** Decide assigned onboarding approval stages for the proposed roles. |
| System owner | zbig governance | **S12:** Attest or revoke a mapped assignment for an owned system (shared flow AR01). |
| Assessor, API only | zbig governance | **S13:** Review campaign assignments and investigate findings that may result in revocation (shared flow AS01). |
| IGA Administrator or System owner | zbig directory | **S15:** Inspect users and their displayed system-role assignments. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, system, catalog, directory, snapshot and command requests. |
| zbig governance configuration | system registry | Resolves the selected active system and its service-principal ID. |
| zbig governance configuration | Entra directory | Ensures group and application-role definitions for draft catalog mappings. |
| zbig onboarding workflow | Entra directory | Writes case-specific group and application-role grant reasons after approvals and invitation acceptance, then reads them back. |
| zbig governance workflow | Entra directory | Writes or removes assignment-specific group and application-role grant reasons, then reads them back. |
| zbig background worker | Workflow services and Azurite | Processes queued operations, expiry, retry and reconciliation state. |
| zbig API and directory | Azurite Table Storage | Persist local systems, definitions, users, policies, requests, grant reasons, operations and mutable local audit records. |

These are local components, not live calls to Microsoft Graph or governed applications.

## 4. Process Flows

### S01: Configure a System

```mermaid
flowchart TD
  A[IGA Administrator opens system administration] --> B[Create or update system]
  B --> C[Select one active System owner and optional explicit delegates]
  C --> D{Assignments and concurrency valid?}
  D -->|No| E[Reject and correct or reload]
  D -->|Yes| F[Persist system, service principal, ownership and delegates]
  F --> G[System can be selected in role configuration - S02]
```

### S02: Configure System-Role Mapping

```mermaid
flowchart TD
  A[IGA Administrator creates or edits draft business role] --> B[Select active system and provide at least one group]
  B --> C[Optionally enter application-role values for that system]
  C --> D[Set eligibility and durations; owner comes from system registry]
  D --> E{Input, system and concurrency valid?}
  E -->|No| F[Reject and correct or reload]
  E -->|Yes| G[Ensure groups and app-role definitions for service principal]
  G --> H[Persist draft mapping and catalog policy]
  H --> I[Increment mapping version when mapped groups or app roles change]
  I --> J[Make draft available for validation - S03]
```

Only drafts can be edited. The display name of a seeded application role is its configured value. Catalog mappings, system ownership, and the onboarding Manager route are stored separately and are not one atomic cross-table transaction.

### S03: Validate Mapping

```mermaid
flowchart TD
  A[IGA Administrator selects draft entry] --> B[Check active system and owner]
  B --> C[Check active system owner and mapped groups]
  C --> D[Check each app role exists on selected service principal]
  D --> E[Check eligibility and duration settings]
  E --> F{All checks pass?}
  F -->|No| G[Reject validation; resolve prerequisites]
  F -->|Yes| H[Set business-role entry to validated]
```

Validation makes the catalog entry eligible for request paths; it does not assign an application role to a user.

### S04: Retire Business-Role Mapping

```mermaid
flowchart TD
  A[IGA Administrator selects catalog entry] --> B{Already retired?}
  B -->|Yes| C[Reject command]
  B -->|No| D[Check active governance assignments and pending governance requests]
  D --> E{Any blocking access or requests?}
  E -->|Yes| F[Reject retirement; resolve them first]
  E -->|No| G[Set business-role entry to retired]
  G --> H[Entry no longer available for new validated-role requests]
```

The guard checks governance records, not a complete inventory of onboarding grants or external access. Retirement does not delete the underlying app-role definition or independently revoke grants.

### S05: Bind Requester to User

```mermaid
flowchart TD
  A[IGA Administrator selects active internal or external requester actor] --> B[Select enabled user of matching identity type]
  B --> C{Identity and existing bindings valid?}
  C -->|No| D[Reject binding and correct selection]
  C -->|Yes| E[Persist actor-to-directory identity binding]
  E --> F[Requester may submit eligible access request - S06]
```

Binding does not itself grant an application role. External requests also require a matching accepted, current manager-linked case.

### S06: Request Mapped System Access

```mermaid
flowchart TD
  A[Internal or external user selects validated business role] --> B[Enter justification and duration]
  B --> C{External requester?}
  C -->|Yes| D[Supply Manager and engagement expiry]
  C -->|No| E[Do not supply external-user Manager details]
  D --> F[Check bound Guest and matching active manager-linked case]
  E --> G[Check bound enabled internal Member]
  F --> H[Check eligibility, policy, duration, existing access and SoD]
  G --> H
  H -->|Invalid| I[Reject request with error]
  H -->|Valid| J[Persist request, mapped groups, app roles and versions]
  J --> K[Route to system owner - S07]
```

The user requests the business-role bundle, not an individual application role. The Manager and engagement for an external user must match the linked onboarding case and its expiry constraints.

### S07: System-Owner Self-Service Decision

```mermaid
flowchart TD
  A[System owner opens request for owned system] --> B[Recheck ownership, independence, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to eligible explicit system delegate]
  F --> B
  D -->|Approve| G[Record first-stage approval and route to IGA Administrator - S08]
```

### S08: Independent Decision and Fulfillment

```mermaid
flowchart TD
  A[Assigned IGA Administrator opens owner-approved request] --> B[Recheck independence, owner, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Approve| G[Create fulfillment operation]
  G --> H[Worker writes group and app-role grant reasons for selected system]
  H --> I{read-back confirms grants?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Retain operation for reconciliation or retry - S14]
```

### S09: Propose Mapped Roles for External Onboarding

```mermaid
flowchart TD
  A[System owner creates manager-linked external case] --> B[Select validated external-eligible roles for owned systems]
  B --> C{Case, mappings, owner scope and approval routing valid?}
  C -->|No| D[Reject input or resolve prerequisites]
  C -->|Yes| E[Queue invitation and proposed roles]
  E --> F[Create Guest and invitation]
  F --> G[External user accepts - S10]
  F --> H[Manager and system owners decide - S11]
  G --> I[Wait for acceptance and required approvals]
  H --> I
  I --> J[Write case grant reasons for mapped groups and app roles]
  J --> K[Read back grants]
```

A proposal can be submitted with the invitation or separately after invitation creation. Acceptance and approvals may occur in either order.

### S10: Accept External Invitation

```mermaid
flowchart TD
  A[External actor opens invited case] --> B[Enter required profile details]
  B --> C{Manager-linked case and Guest valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Redeem invitation]
  E --> F{Role approvals complete?}
  F -->|No| G[Record acceptance and wait for approvals]
  F -->|Yes| H[Assign approved grants and verify read-back]
  G -->|Approvals complete later| H
```

### S11: Decide Onboarding Approvals

```mermaid
flowchart TD
  A[Assigned Manager opens onboarding task] --> B{Manager decision}
  B -->|Reject| C[Record rejection; do not grant proposed roles]
  B -->|Approve| D[Route to each affected system's current System owner]
  D --> E{All required decisions approve?}
  E -->|Rejected| C
  E -->|Pending| F[Keep request open]
  E -->|Yes| G[Record approval and prepare fulfillment]
  G --> H{Invitation accepted?}
  H -->|No| I[Wait for acceptance - S10]
  H -->|Yes| J[Write and verify mapped grants]
  I --> J
```

Each distinct affected system contributes one owner stage, even when the proposal contains multiple roles for that system. The accountable System owner may be the case proposer, but must differ from the Manager and the external-user subject. The Manager stage remains independent and must be approved first. Onboarding approvals cannot be delegated; the separate system-delegate relationship is used for scoped governance referrals, not this workflow.

### S12: Attest or Revoke Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same application role remain. The action revokes a governance assignment, not an independently selected app-role definition. Outcomes for assignments without directory backing are not provider verification.

### S13: Review Campaign and Findings

Shared process flow: [AS01: Plan Campaign, Assess Assignments and Investigate Findings](assessor.md#as01-plan-campaign-assess-assignments-and-investigate-findings). Campaigns include governance assignments but are not a complete independent inventory of every system-role grant.

### S14: Monitor and Retry Failed Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

### S15: Inspect Directory Roles

```mermaid
flowchart TD
  A[IGA Administrator or System owner opens directory] --> B[API authorizes directory read for active actor]
  B --> C[Load tenant users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show each user's application roles and systems]
```

This directory read returns tenant users for authorized Administrators and System owners; it is not filtered to only systems owned by the System owner. The display does not enumerate separate grant reasons for the same role.

## 5. Automatic Onboarding-Case Cleanup

```mermaid
flowchart TD
  A[Non-active onboarding case expires, or a case is cancelled or explicitly expired] --> B[Remove case-specific grant reasons and disable Guest]
  B --> C[Governance worker handles affected assignment revocations - AR04]
```

Scheduled onboarding expiry skips cases already in the `active` phase, so their Guest and case-specific grant reasons are not automatically removed at the case expiry date. For other cases, the worker uses UTC calendar dates and considers a case expired only once its recorded expiry date is earlier than the current UTC date; processing is asynchronous. An authorized System owner can submit the onboarding `expire` command through the API or cancel the case. Governance assignments have a separate asynchronous expiry and revocation path in [AR04](access_review.md#ar04-process-automatic-assignment-expiry); the worker queues revocation once an assignment's recorded expiry date is earlier than the current UTC date. Removing one reason does not remove a role still supported by another reason. The system does not model direct, inherited or out-of-band access, so read-back is not proof of effective access removal at a real provider.

## 6. Controls and Limitations

- A system role is scoped by tenant and service principal; a business role maps to a system and may bundle groups and application roles. Neither grants the System owner persona.
- The backend checks active actors, tenant scope, ownership, approval independence, eligibility and current policies. Governance commands use idempotency keys and snapshot versions; stale writes are rejected.
- External onboarding uses **Manager then each affected system's owner** approval and invitation acceptance. The proposing System owner may approve their own owner stage; the Manager and external-user subject must remain distinct. Self-service requests use **system owner then IGA Administrator** approval. These workflows are separate.
- Policy, system ownership and governance state are stored separately; concurrent external changes are not atomically serialized with governance commands. Role retirement is not equivalent to deleting an application role or verifying all access removal.
- The provider's reads, writes and mutable local receipts are not real-provider enforcement or immutable audit evidence. No live system-role discovery or complete effective-access inventory is implemented.

## 7. References

- [Current system architecture](current_system_architecture.md), [business roles process](business_roles.md), [internal user process](internal_user.md), and [external user process](external_user.md)
- [Access review process](access_review.md)
- [Backend runbook](backend/README.md)
- [System registry](backend/src/systems.ts), [governance service](backend/src/governance.ts), and [directory](backend/src/entra.ts)
- [Onboarding approval fulfillment](backend/src/workflows/approval-orchestration.ts), [directory API](backend/src/api/onboarding.ts), and [directory UI](ui/src/components/EntraDirectory.tsx)
