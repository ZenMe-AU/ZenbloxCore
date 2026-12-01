# Systems and System Roles Process Document

## 1. Purpose and Scope

This document describes how the **current local zbig prototype** represents governed systems and their system roles, and how people configure, request, approve, inspect and remove access to them.

Here, a **system role** means a mock application role defined on a system's mock service principal. A **business role** is a requestable catalog entry for one system that maps to groups and optionally application-role values. A **System owner** is a governance persona assigned to a system, not an application role. A group is another type of mapped grant, not an application role.

**Simulation boundary:** systems, service principals, users, roles and grants are synthetic and stored in Azurite. Actor selection and mock sign-in are not production authentication. There is no live Microsoft Entra ID or Microsoft Graph connector, target-system permission enforcement or immutable evidence store in these processes.

### Current Implementation Boundaries

- An administrator configures application-role values as part of a draft business-role mapping. The backend creates or ensures the corresponding mock role definitions for the selected system; there is no separate standalone system-role management screen in the current UI.
- The administrator configuration API currently requires at least one group, even when application roles are included. The UI form permits submitting a role-only mapping, but the backend rejects it.
- Catalog retirement changes a business-role entry's status. It does not itself delete the mock application-role definition or prove that every access path has been removed. There is no standalone role-definition deletion workflow documented here.
- The seeded business roles have no application-role mappings. Configured values such as `Reader` are illustrative, not claims about a live application.

## 2. Business Context Diagram

```mermaid
flowchart LR
  admin[Administrator]
  internal[Internal user]
  external[External user]
  owner[System owner]
  manager[Manager]
  resource[Resource owner or delegate]
  ciso[CISO delegate]
  assessor[Assessor - fixture API only]
  operator[IGA operator]
  subgraph zbig[Local zbig prototype]
    portal[Portal]
    api[API and workflow services]
    registry[Mock system registry]
    catalog[Business-role catalog and policy]
    worker[Background worker]
    directory[Mock Entra directory and app roles]
    store[(Azurite Table Storage)]
  end
  admin -->|Configure systems and role mappings| portal
  internal -->|Request mapped access| portal
  external -->|Accept invitation and request access| portal
  owner -->|Propose, approve and review access| portal
  manager -->|Decide onboarding approval| portal
  resource -->|Decide assigned approvals| portal
  ciso -->|Validate mappings and decide independent approvals| portal
  operator -->|Monitor and retry operations| portal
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
  system -->|Identified by| principal[Mock service principal]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  principal -->|Defines| systemRole[Mock application role]
  business[Business-role catalog entry] -->|Belongs to| system
  business -->|Maps to one or more| group[Mock groups]
  business -->|May map to| systemRole
  user[Mock Member or Guest] --> assignment[Application-role grant reason]
  assignment --> systemRole
  case[Onboarding case] -->|Can justify| assignment
  governance[Governance assignment] -->|Can justify| assignment
```

The role definition records tenant, service-principal ID, role ID, value and display name. Its synthetic ID is derived from the tenant, service principal and value; the same value in two systems identifies distinct roles. Each grant record identifies the user, service principal, app-role ID and source reason. The directory view deduplicates role display per user and role, while separate underlying reasons can remain.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automatic expiry and sponsorship cleanup are described in section 5.

| User | System | Description |
| --- | --- | --- |
| Administrator | zbig system registry | **S01:** Create or update a mock system and assign its owner and delegates. |
| Administrator | zbig governance configuration | **S02:** Configure a draft business role with group and optional application-role mappings for the selected system. |
| CISO delegate | zbig catalog | **S03:** Validate the draft mapping, including its system roles. |
| CISO delegate | zbig catalog | **S04:** Retire an eligible business-role mapping. |
| Administrator | zbig administration and mock directory | **S05:** Bind a requester actor to a matching mock user for self-service requests. |
| Internal user or External user | zbig governance | **S06:** Request a validated business role that may contain system roles. |
| System owner or assigned system delegate | zbig governance | **S07:** Approve, reject or refer the first-stage self-service request. |
| CISO delegate | zbig governance | **S08:** Approve, reject or refer the independent second-stage request and initiate mock fulfillment. |
| System owner | zbig onboarding | **S09:** Propose mapped business roles for a sponsored external-user case. |
| External user | zbig onboarding | **S10:** Accept the mock invitation required for onboarding role fulfillment. |
| Manager; Resource owner or delegate | zbig onboarding approvals | **S11:** Decide assigned onboarding approval stages for the proposed roles. |
| System owner | zbig governance | **S12:** Attest or revoke a mapped assignment for an owned system. |
| Assessor, fixture API only | zbig governance | **S13:** Review campaign assignments and investigate findings that may result in revocation. |
| IGA operator | zbig governance | **S14:** Monitor and retry an eligible failed assignment or revocation operation. |
| Administrator or System owner | zbig mock directory | **S15:** Inspect mock users and their displayed system-role assignments. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, system, catalog, directory, snapshot and command requests. |
| zbig governance configuration | Mock system registry | Resolves the selected active system and its mock service-principal ID. |
| zbig governance configuration | Mock Entra directory | Ensures mock group and application-role definitions for draft catalog mappings. |
| zbig onboarding workflow | Mock Entra directory | Writes case-specific group and application-role grant reasons after approvals and invitation acceptance, then reads them back. |
| zbig governance workflow | Mock Entra directory | Writes or removes assignment-specific group and application-role grant reasons, then reads them back. |
| zbig background worker | Workflow services and Azurite | Processes queued operations, expiry, retry and reconciliation state. |
| zbig API and mock directory | Azurite Table Storage | Persist synthetic systems, definitions, users, policies, requests, grant reasons, operations and mutable local audit records. |

These are local components, not live calls to Microsoft Graph or governed applications.

## 4. Process Flows

### S01: Configure a System

```mermaid
flowchart TD
  A[Administrator opens system administration] --> B[Create or update mock system]
  B --> C[Select one active System owner and optional explicit delegates]
  C --> D{Assignments and concurrency valid?}
  D -->|No| E[Reject and correct or reload]
  D -->|Yes| F[Persist system, mock service principal, ownership and delegates]
  F --> G[System can be selected in role configuration - S02]
```

### S02: Configure System-Role Mapping

```mermaid
flowchart TD
  A[Administrator creates or edits draft business role] --> B[Select active system and provide at least one group]
  B --> C[Optionally enter application-role values for that system]
  C --> D[Set eligibility, durations and resource approvers]
  D --> E{Input, system and concurrency valid?}
  E -->|No| F[Reject and correct or reload]
  E -->|Yes| G[Ensure mock groups and app-role definitions for service principal]
  G --> H[Persist draft mapping and resource policy]
  H --> I[Increment mapping version when mapped groups or app roles change]
  I --> J[Make draft available for validation - S03]
```

Only drafts can be edited. The display name of a seeded mock application role is its configured value. Mock definitions, approval policy and catalog state are not one atomic cross-table transaction.

### S03: Validate Mapping

```mermaid
flowchart TD
  A[CISO delegate selects draft entry] --> B[Check active system and owner]
  B --> C[Check resource approvers and mapped mock groups]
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
  A[CISO delegate selects catalog entry] --> B{Already retired?}
  B -->|Yes| C[Reject command]
  B -->|No| D[Check active governance assignments and pending governance requests]
  D --> E{Any blocking access or requests?}
  E -->|Yes| F[Reject retirement; resolve them first]
  E -->|No| G[Set business-role entry to retired]
  G --> H[Entry no longer available for new validated-role requests]
```

The guard checks governance records, not a complete inventory of onboarding grants or external access. Retirement does not delete the underlying mock app-role definition or independently revoke grants.

### S05: Bind Requester to Mock User

```mermaid
flowchart TD
  A[Administrator selects active internal or external requester actor] --> B[Select enabled mock user of matching identity type]
  B --> C{Identity and existing bindings valid?}
  C -->|No| D[Reject binding and correct selection]
  C -->|Yes| E[Persist actor-to-directory identity binding]
  E --> F[Requester may submit eligible access request - S06]
```

Binding does not itself grant an application role. External requests also require a matching accepted, current sponsored case.

### S06: Request Mapped System Access

```mermaid
flowchart TD
  A[Internal or external user selects validated business role] --> B[Enter justification and duration]
  B --> C{External requester?}
  C -->|Yes| D[Supply sponsor and engagement expiry]
  C -->|No| E[Do not supply sponsorship]
  D --> F[Check bound Guest and matching active sponsored case]
  E --> G[Check bound enabled internal Member]
  F --> H[Check eligibility, policy, duration, existing access and SoD]
  G --> H
  H -->|Invalid| I[Reject request with error]
  H -->|Valid| J[Persist request, mapped groups, app roles and versions]
  J --> K[Route to system owner - S07]
```

The user requests the business-role bundle, not an individual application role. External sponsor and engagement must match the linked onboarding case and its expiry constraints.

### S07: System-Owner Self-Service Decision

```mermaid
flowchart TD
  A[System owner opens request for owned system] --> B[Recheck ownership, independence, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to eligible explicit system delegate]
  F --> B
  D -->|Approve| G[Record first-stage approval and route to CISO delegate - S08]
```

### S08: Independent Decision and Mock Fulfillment

```mermaid
flowchart TD
  A[Assigned CISO delegate opens owner-approved request] --> B[Recheck independence, owner, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to another eligible CISO delegate]
  F --> B
  D -->|Approve| G[Create fulfillment operation]
  G --> H[Worker writes group and app-role grant reasons for selected system]
  H --> I{Mock read-back confirms grants?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Retain operation for reconciliation or retry - S14]
```

### S09: Propose Mapped Roles for External Onboarding

```mermaid
flowchart TD
  A[System owner creates sponsored external case] --> B[Select validated external-eligible roles for owned systems]
  B --> C{Case, mappings, owner scope and approval routing valid?}
  C -->|No| D[Reject input or resolve prerequisites]
  C -->|Yes| E[Queue invitation and proposed roles]
  E --> F[Create mock Guest and invitation]
  F --> G[External user accepts - S10]
  F --> H[Manager and resource owners decide - S11]
  G --> I[Wait for acceptance and required approvals]
  H --> I
  I --> J[Write case grant reasons for mapped groups and app roles]
  J --> K[Read back mock grants]
```

A proposal can be submitted with the invitation or separately after invitation creation. Acceptance and approvals may occur in either order.

### S10: Accept External Invitation

```mermaid
flowchart TD
  A[External actor opens invited case] --> B[Enter required profile details]
  B --> C{Case, sponsorship and mock Guest valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Redeem mock invitation]
  E --> F{Role approvals complete?}
  F -->|No| G[Record acceptance and wait for approvals]
  F -->|Yes| H[Assign approved mock grants and verify read-back]
  G -->|Approvals complete later| H
```

### S11: Decide Onboarding Approvals

```mermaid
flowchart TD
  A[Assigned Manager opens onboarding task] --> B{Manager decision}
  B -->|Reject| C[Record rejection; do not grant proposed roles]
  B -->|Approve| D[Route to independent resource owners or delegates]
  D --> E{All required decisions approve?}
  E -->|Rejected| C
  E -->|Pending| F[Keep request open]
  E -->|Yes| G[Record approval and prepare fulfillment]
  G --> H{Invitation accepted?}
  H -->|No| I[Wait for acceptance - S10]
  H -->|Yes| J[Write and verify mapped mock grants]
  I --> J
```

The backend checks assigned actors, independence, case state and current approval policy. A proposal spanning systems can require multiple resource-owner decisions.

### S12: Attest or Revoke Assignment

```mermaid
flowchart TD
  A[System owner selects assignment] --> B[Check active assignment and owned system]
  B -->|Invalid| C[Reject command]
  B -->|Valid| D{Action}
  D -->|Attest| E[Record attestation]
  D -->|Revoke| F[Create revocation operation]
  F --> G{Directory-backed assignment?}
  G -->|Yes| H[Remove this assignment's group and app-role reasons]
  H --> I{Read-back confirms reason removal?}
  I -->|Yes| J[Mark revocation verified]
  I -->|No or unknown| K[Retain operation for reconciliation or retry - S14]
  G -->|No| L[Record simulated fixture outcome]
```

Other valid reasons for the same mock application role remain. The action revokes a governance assignment, not an independently selected app-role definition. Fixture-only outcomes are not provider verification.

### S13: Review Campaign and Findings

```mermaid
flowchart TD
  A[Assessor uses fixture API to plan campaign] --> B[Snapshot active assignments]
  B --> C{Active assignments exist and reviewer workload within 50?}
  C -->|No| D[Reject campaign]
  C -->|Yes| E[Assess assigned items]
  E --> F{Decision}
  F -->|Certify| G[Record certified decision]
  F -->|Flag| H[Create open finding]
  H --> I{Investigate finding}
  I -->|Resolve| J[Record resolved finding]
  I -->|Revoke| K[Create revocation operation]
  K --> L[Process directory-backed removal or simulated fixture outcome]
```

The Assessor is available via the fixture API, not the current UI actor selector. Campaigns review governance assignments, not a complete independent inventory of every system-role grant.

### S14: Monitor and Retry Failed Operation

```mermaid
flowchart TD
  A[IGA operator inspects operation status] --> B{Failed and eligible for retry?}
  B -->|No| C[Continue monitoring or resolve prerequisite]
  B -->|Yes| D[Recheck request or assignment, policy, mapping and retry limit]
  D -->|Invalid| E[Reject retry]
  D -->|Valid| F[Requeue operation]
  F --> G[Worker reconciles and retries mock provider work]
  G --> H{Read-back verified?}
  H -->|Yes| I[Record verified outcome]
  H -->|No| J[Retain pending, unknown or failed state]
```

Unknown outcomes are reconciled before missing grant reasons are written again. Retry is bounded; a failed write or read-back is not reported as verified.

### S15: Inspect Mock Directory Roles

```mermaid
flowchart TD
  A[Administrator or System owner opens directory] --> B[API authorizes directory read for active actor]
  B --> C[Load tenant mock users, app-role definitions and assignments]
  C --> D[Resolve system and role display names]
  D --> E[Deduplicate displayed roles per user and role ID]
  E --> F[Show each user's mock application roles and systems]
```

This directory read returns tenant mock users for authorized Administrators and System owners; it is not filtered to only systems owned by the System owner. The display does not enumerate separate grant reasons for the same role.

## 5. Automatic Expiry and Cleanup

```mermaid
flowchart TD
  A[Background worker checks active directory-backed assignments] --> B{Assignment expired or linked sponsorship ended?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue revocation unless an operation is already open]
  D --> E[Remove assignment-specific group and app-role reasons]
  E --> F{Read-back confirms removal?}
  F -->|Yes| G[Record verified revocation]
  F -->|No| H[Keep operation open for reconciliation or retry]
  I[Non-active onboarding case expires, or a case is cancelled/explicitly expired] --> J[Remove case-specific grant reasons and disable mock Guest]
  J --> K[Governance worker separately handles affected assignments]
  K --> D
```

Scheduled onboarding expiry skips cases already in the `active` phase, so their Guest and case-specific grant reasons are not automatically removed at the case expiry date. An authorized System owner can submit the onboarding `expire` command through the API or cancel the case. Governance assignments have a separate asynchronous expiry and revocation path; removing one reason does not remove a role still supported by another reason. The mock does not model direct, inherited or out-of-band access, so read-back is not proof of effective access removal at a real provider.

## 6. Controls and Limitations

- A system role is scoped by tenant and mock service principal; a business role maps to a system and may bundle groups and application roles. Neither grants the System owner persona.
- The backend checks active actors, tenant scope, ownership, approval independence, eligibility and current policies. Governance commands use idempotency keys and snapshot versions; stale writes are rejected.
- External onboarding uses **manager then resource owner** approval and invitation acceptance. Self-service requests use **system owner then CISO delegate** approval. These workflows are separate.
- Policy, system ownership and governance state are stored separately; concurrent external changes are not atomically serialized with governance commands. Role retirement is not equivalent to deleting an application role or verifying all access removal.
- The mock provider's reads, writes and mutable local receipts are not real-provider enforcement or immutable audit evidence. No live system-role discovery or complete effective-access inventory is implemented.

## 7. References

- [Current system architecture](current_system_architecture.md), [business roles process](business_roles.md), [internal user process](internal_user.md), and [external user process](external_user.md)
- [Backend runbook](backend/README.md)
- [System registry](backend/src/systems.ts), [governance service](backend/src/governance.ts), and [mock directory](backend/src/entra.ts)
- [Onboarding approval fulfillment](backend/src/workflows/approval-orchestration.ts), [directory API](backend/src/api/onboarding.ts), and [directory UI](ui/src/components/EntraDirectory.tsx)