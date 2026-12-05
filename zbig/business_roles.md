# Business Roles Process Document

## 1. Purpose and Scope

This document describes business-role processes in the **current local zbig prototype**: configuring systems and role definitions, validating and retiring catalog entries, requesting roles, approvals, assignment, review, revocation and expiry. It includes actions by the people who configure, request, approve and support those processes.

A **business role** is a requestable catalog entry for one governed system. It maps to directory groups and optionally application roles on that system's service principal. It is not a zbig governance persona, system ownership or an individual system application role. Manual internal-user baseline groups are separate from the business-role catalog.

**Simulation boundary:** the actor selector and sign-in are not production authentication. Systems, users, groups, application roles, invitations, writes and read-back are local prototype data stored in Azurite. There is no live Microsoft Entra ID or Microsoft Graph connector or immutable evidence store in these flows.

## 2. Business Context Diagram

```mermaid
flowchart LR
  igaAdmin[IGA Administrator]
  internal[Internal user]
  external[External user]
  owner[System owner]
  manager[Manager]
  resource[Assigned system delegate]
  assessor[Assessor - API only]
  subgraph zbig[Local zbig prototype]
    portal[Portal]
    api[API and workflow services]
    catalog[Business-role catalog and policy]
    registry[System registry]
    worker[Background worker]
    directory[Entra directory]
    store[(Azurite Table Storage)]
  end
  igaAdmin -->|Configure systems, validate and retire roles, bind identities, decide independent requests, and retry operations| portal
  internal -->|Request business access| portal
  external -->|Accept invitation and request access| portal
  owner -->|Propose onboarding roles, decide owner stages and review owned-system access| portal
  manager -->|Decide onboarding approval| portal
  resource -->|Decide eligible referred self-service requests| portal
  assessor -->|Campaign and finding commands| api
  portal -->|Sessions, snapshots and commands| api
  api --> catalog
  api --> registry
  api -->|Queue and process work| worker
  api --> directory
  worker -->|Write and verify grants| directory
  catalog --> store
  registry --> store
  api --> store
  worker --> store
  directory --> store
```

### Business Role, System and Identity Relationship

```mermaid
flowchart TD
  person[Internal or external user] --> actor[actor and governance persona]
  person --> identity[Member or Guest]
  actor -->|Requests or approves| request[Onboarding proposal or self-service request]
  request -->|Selects| role[Business-role catalog entry]
  role -->|Belongs to one| system[Governed system]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  system -->|Identified by| principal[service principal]
  principal -->|Defines| appRole[system application role]
  role -->|Maps to groups and optional app roles| group[directory group]
  role -->|May map to| appRole
  request -->|After applicable approvals| reason[Case or assignment grant reason]
  reason --> identity
  reason --> group
  reason --> appRole
```

An entry has an ID, name, system, mappings, eligibility, default and maximum duration, mapping version and status. The administrator configuration API currently requires at least one group; its model also supports app roles. Onboarding owner approval is resolved from the selected system's active owner assignment; there is no per-role owner or delegate policy. Grant reasons are tracked per onboarding case or governance assignment, so removing one reason does not remove another valid reason for the same grant.

### Seeded Examples

| Business role | Governed system | groups | Initial state |
| --- | --- | --- | --- |
| Finance analyst | Finance Suite | `grp-finance-read`, `grp-finance-reporting` | Validated |
| Payroll administrator | Payroll System | `grp-payroll-admin` | Validated |
| Vendor collaboration workspace | Vendor Workspace | `grp-vendor-workspace` | Draft |

These are illustrative examples. Finance analyst and Payroll administrator are mutually incompatible for governance self-service checks. Seeded definitions have no application-role mappings; administrators can configure app-role mappings.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automatic assignment expiry is described in section 5.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration and governance | **B01-B05, B10, B13, B16:** Configure systems, actors, directory bindings, roles and approval routing; validate or retire catalog entries; decide independent self-service approvals; monitor and retry eligible operations (shared flow AR03). |
| System owner | zbig onboarding | **B06:** Propose business roles for a manager-linked external-user case. |
| External user | zbig onboarding | **B07:** Accept the invitation required for onboarding role fulfillment. |
| Manager | zbig onboarding approvals | **B08:** Approve or reject the first-stage onboarding proposal. |
| System owner | zbig onboarding approvals | **B09:** Approve or reject assigned second-stage onboarding role proposals for owned systems. |
| Internal user or External user | zbig governance | **B11:** Request a validated business role for the bound identity. |
| System owner or assigned system delegate | zbig governance | **B12:** Approve, reject or refer the first-stage self-service request. |
| System owner | zbig governance | **B14:** Attest or revoke a business-role assignment for an owned system (shared flow AR01). |
| Assessor, API only | zbig governance | **B15:** Plan and assess a campaign, then investigate flagged assignments (shared flow AS01). |
| Applicable actor | zbig portal and API | **B17:** View the actor's scoped catalog, role requests, approvals, assignments or operation status. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, catalog, snapshot, configuration and command requests; the API checks the tenant and actor. |
| zbig governance configuration | System registry and approval policy | Resolves the selected active system and its owner; the onboarding Manager route is tenant-level policy. |
| zbig API and workflows | Azurite Table Storage | Persist catalog entries, policies, cases, requests, decisions, assignments, operations and mutable local audit records. |
| zbig onboarding workflow | Entra directory | Applies approved onboarding case grant reasons after invitation acceptance and verifies the grants. |
| zbig governance workflow | Entra directory | Writes or removes group and application-role grant reasons and reads back directory-backed assignments. |
| zbig background worker | Workflow services and Azurite | Processes queued onboarding and governance operations, expiry, retry and reconciliation state. |
| Entra directory | Azurite Table Storage | Stores prototype users, groups, service principals, application roles and membership edges. |

These are local components, not live connectors to cataloged applications or Microsoft Graph.

## 4. Process Flows

### B01: Configure System Ownership

```mermaid
flowchart TD
  A[IGA Administrator opens system administration] --> B[Create or update system]
  B --> C[Select one active System owner and optional explicit delegates]
  C --> D{Assignments and concurrency valid?}
  D -->|No| E[Reject and correct or reload]
  D -->|Yes| F[Persist system, service principal, ownership and delegates]
  F --> G[System can be selected in role configuration - B02]
```

System ownership does not follow from a business-role name or assignment. Onboarding approval uses the active owner assigned to the catalog entry's system; no separate role-level approver is configured.

### B02: Configure Draft Business Role

```mermaid
flowchart TD
  A[IGA Administrator opens governance configuration] --> B[Create entry or select existing draft]
  B --> C[Choose system, groups, optional app roles, eligibility and durations]
  C --> D[Resolve System owner from the system registry]
  D --> E{Input, system and concurrency valid?}
  E -->|No| F[Reject and correct or reload]
  E -->|Yes| G[Persist draft mapping and catalog policy]
  G --> H[Update mapping version when group or app-role mappings change]
  H --> I[Make draft available for IGA Administrator validation - B04]
```

Only drafts can be edited. The configuration API requires at least one group, permits optional app roles, and seeds the corresponding directory definitions. System ownership, catalog state, and the tenant-level Manager route are stored separately, not as one atomic cross-table transaction. Incompatibilities are represented in the model, but the configuration input does not offer a general SoD rule editor.

### B03: Configure Onboarding Manager Route

```mermaid
flowchart TD
  A[IGA Administrator opens approval configuration] --> B[Select active Manager]
  B --> C{Manager and policy version valid?}
  C -->|No| D[Reject and correct or reload]
  C -->|Yes| E[Persist external-onboarding manager route and policy version]
  E --> F[Future onboarding role proposals use current routing]
```

This manager route is for external onboarding; self-service governance approvals use the system owner and IGA Administrator instead.

### B04: Validate Draft Role

```mermaid
flowchart TD
  A[IGA Administrator selects draft entry] --> B[Check active system and System owner]
  B --> C[Check active system owner, group and app-role mappings]
  C --> D[Check requester eligibility and duration settings]
  D --> E{All checks pass?}
  E -->|No| F[Reject validation; resolve prerequisites]
  E -->|Yes| G[Set catalog status to validated]
  G --> H[Role is available to eligible request paths]
```

Requestability is still subject to current actor, policy, system and other workflow checks. External onboarding also limits a proposing System owner to roles for their owned systems.

### B05: Retire Role

```mermaid
flowchart TD
  A[IGA Administrator selects catalog entry] --> B{Already retired?}
  B -->|Yes| C[Reject command]
  B -->|No| D[Check active governance assignments and pending governance requests]
  D --> E{Any blocking access or requests?}
  E -->|Yes| F[Reject retirement; resolve them first]
  E -->|No| G[Set catalog status to retired]
  G --> H[Entry is no longer available for new validated-role requests]
```

The implemented retirement guard checks governance assignments and specified governance request stages. It is not a claim that every onboarding case or external entitlement has been independently inventoried or removed.

### B06: Propose Roles During External Onboarding

```mermaid
flowchart TD
  A[System owner creates manager-linked external case] --> B[Enter identity, Manager, purpose and expiry]
  B --> C[Select validated external-eligible roles for owned systems]
  C --> D{Role, owner scope and approval routing valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Queue invitation and proposed roles]
  F --> G[Create Guest and invitation]
  G --> H[Prepare manager and system-owner approval tasks]
  G --> I[External user accepts - B07]
  H --> J[Manager and system owners decide - B08 and B09]
  I --> K[Wait for acceptance and required approvals]
  J --> K
  K --> L[Assign approved role grants and read back]
```

A proposal can be submitted with the invitation or separately after invitation creation. Acceptance and approvals may occur in either order. The selected roles are resolved from the server catalog, not trusted as client-supplied group lists.

### B07: Accept External Invitation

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

### B08: Manager Onboarding Decision

```mermaid
flowchart TD
  A[Manager opens assigned onboarding task] --> B[Check assignment, independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection; do not grant proposed roles]
  D -->|Approve| F[Record decision and route to each affected system owner - B09]
```

### B09: System-Owner Onboarding Decision

```mermaid
flowchart TD
  A[Assigned System owner opens role task] --> B[Check system assignment, Manager independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection; do not grant proposed roles]
  D -->|Approve| F{All distinct affected system owners approved?}
  F -->|No| G[Wait for remaining decisions]
  F -->|Yes| H[Record approval and prepare fulfillment]
  H --> I{Invitation accepted?}
  I -->|No| J[Wait for acceptance - B07]
  I -->|Yes| K[Assign approved role grants and verify read-back]
  J --> K
```

Each distinct affected system requires one owner approval stage, even when multiple roles target that system. The proposing System owner may approve their own stage, but must differ from the Manager and the subject. Delegates cannot decide onboarding approval stages.

### B10: Bind Requester to Identity

```mermaid
flowchart TD
  A[IGA Administrator selects active requester actor] --> B[Select enabled Member or Guest of matching type]
  B --> C{Identity and existing bindings valid?}
  C -->|No| D[Reject binding and correct selection]
  C -->|Yes| E[Persist actor-to-directory identity binding]
  E --> F[Requester may submit an eligible role request - B11]
```

Binding does not grant a role. External requests additionally require an accepted, current manager-linked case for the bound Guest.

### B11: Request a Business Role

```mermaid
flowchart TD
  A[Internal or external user selects validated role] --> B[Enter justification and duration]
  B --> C{External requester?}
  C -->|Yes| D[Supply Manager and engagement expiry]
  C -->|No| E[Do not supply external-user Manager details]
  D --> F[Check bound identity and matching active manager-linked case]
  E --> G[Check bound enabled internal identity]
  F --> H[Check eligibility, policy, duration, existing access and SoD]
  G --> H
  H -->|Invalid| I[Reject request with error]
  H -->|Valid| J[Persist request, mapping and policy versions]
  J --> K[Route to system owner - B12]
```

For external users, the Manager must match the onboarding case and the engagement end cannot outlast case expiry. Assignment expiry is bounded by the requested duration and applicable external dates. Governance SoD checks compare the requested role with the prototype's persisted requests and assignments; they do not represent a complete external access inventory.

### B12: System-Owner Self-Service Decision

```mermaid
flowchart TD
  A[System owner opens request for owned system] --> B[Recheck ownership, independence, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to eligible explicit system delegate]
  F --> B
  D -->|Approve| G[Record first-stage approval and route to IGA Administrator - B13]
```

### B13: Independent Decision and Fulfillment

```mermaid
flowchart TD
  A[Assigned IGA Administrator opens owner-approved request] --> B[Recheck independence, owner, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Approve| G[Create fulfillment operation]
  G --> H[Worker writes mapped group and app-role grant reasons]
  H --> I{Read-back confirms grants?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Retain operation for reconciliation or retry - B16]
```

### B14: Attest or Revoke Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment).

### B15: Review Campaign and Findings

Shared process flow: [AS01: Plan Campaign, Assess Assignments and Investigate Findings](assessor.md#as01-plan-campaign-assess-assignments-and-investigate-findings).

### B16: Monitor and Retry Failed Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

### B17: View Scoped Role Work

```mermaid
flowchart TD
  A[Actor opens catalog or worklist] --> B[API resolves tenant and active actor]
  B --> C[Load role- and ownership-scoped snapshot]
  C --> D[Show available entries, requests, decisions or assignments]
  D --> E[Refresh after actions or background processing]
  E --> B
```

## 5. Automatic Onboarding-Case Expiry

```mermaid
flowchart TD
  A[Background worker checks non-active onboarding cases] --> B{Case expired?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue case expiry]
  D --> E[Remove case grant reasons and disable Guest]
  E --> F[Governance worker handles affected assignment revocations - AR04]
```

The scheduled onboarding-case expiry check skips cases already in the `active` phase; their case grant reasons and Guest are not automatically removed at the case expiry date. For other cases, the worker uses UTC calendar dates and considers a case expired only once its recorded expiry date is earlier than the current UTC date; processing is asynchronous. An authorized System owner can submit the onboarding `expire` command through the API or cancel the case. Cancellation or explicit expiry removes case grant reasons and disables the Guest, while governance-assignment revocations follow [AR04](access_review.md#ar04-process-automatic-assignment-expiry). These processes do not model direct, inherited or out-of-band access at a real provider.

## 6. Controls and Limitations

- The backend checks the tenant and active actor, owner scope, approver independence, eligibility and current approval policy. Governance commands use an idempotency key and snapshot version; stale writes are rejected.
- Catalog definitions, system ownership and onboarding approval routing are distinct. A business role cannot be used to assign a governance persona or infer system ownership.
- External onboarding uses **Manager then each affected system's owner** approval; the proposing owner may approve their own stage, while the Manager remains independent. Self-service role requests use **system owner then IGA Administrator**. The first path also requires invitation acceptance.
- Policy and system ownership are stored separately from governance transactions; concurrent external changes are not atomically serialized with governance commands. Retirement guards are scoped to the governance records described above.
- Provisioning, read-back and mutable local receipts are not real-provider enforcement or immutable evidence. Production role discovery, policy administration and complete effective-access visibility are not established by this prototype.

## 7. References

- [Current system architecture](current_system_architecture.md), [external user process](external_user.md), and [internal user process](internal_user.md)
- [Access review process](access_review.md)
- [Backend runbook](backend/README.md)
- [Governance service](backend/src/governance.ts), [system registry](backend/src/systems.ts), and [onboarding catalog](backend/src/onboarding.ts)
- [Onboarding validation](backend/src/workflows/validation.ts), [approval fulfillment](backend/src/workflows/approval-orchestration.ts), and [role model](ui/src/logic/onboarding.ts)
