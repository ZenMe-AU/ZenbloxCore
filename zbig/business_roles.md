# Business Roles Process Document

## 1. Purpose and Scope

This document describes business-role processes in the **current local zbig prototype**: configuring systems and role definitions, validating and retiring catalog entries, requesting roles, approvals, assignment, review, revocation and expiry. It includes actions by the people who configure, request, approve and support those processes.

A **business role** is a requestable catalog entry for one governed system. It maps to mock directory groups and optionally application roles on that system's mock service principal. It is not a zbig governance persona, system ownership or an individual system application role. Manual internal-user baseline groups are separate from the business-role catalog.

**Simulation boundary:** the actor selector and mock sign-in are not production authentication. Systems, users, groups, application roles, invitations, writes and read-back are synthetic and stored locally in Azurite. There is no live Microsoft Entra ID or Microsoft Graph connector or immutable evidence store in these flows.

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
    catalog[Business-role catalog and policy]
    registry[System registry]
    worker[Background worker]
    directory[Mock Entra directory]
    store[(Azurite Table Storage)]
  end
  admin -->|Configure systems, roles and routing| portal
  internal -->|Request business access| portal
  external -->|Accept invitation and request access| portal
  owner -->|Propose onboarding roles and decide access| portal
  manager -->|Decide onboarding approval| portal
  resource -->|Decide assigned approvals| portal
  ciso -->|Validate roles and decide independent approvals| portal
  operator -->|Monitor and retry operations| portal
  assessor -->|Campaign and finding commands| api
  portal -->|Sessions, snapshots and commands| api
  api --> catalog
  api --> registry
  api -->|Queue and process work| worker
  api --> directory
  worker -->|Write and verify mock grants| directory
  catalog --> store
  registry --> store
  api --> store
  worker --> store
  directory --> store
```

### Business Role, System and Identity Relationship

```mermaid
flowchart TD
  person[Internal or external user] --> actor[Simulated actor and governance persona]
  person --> identity[Mock Member or Guest]
  actor -->|Requests or approves| request[Onboarding proposal or self-service request]
  request -->|Selects| role[Business-role catalog entry]
  role -->|Belongs to one| system[Governed system]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  system -->|Identified by| principal[Mock service principal]
  principal -->|Defines| appRole[Mock system application role]
  role -->|Maps to groups and optional app roles| group[Mock directory group]
  role -->|May map to| appRole
  request -->|After applicable approvals| reason[Case or assignment grant reason]
  reason --> identity
  reason --> group
  reason --> appRole
```

An entry has an ID, name, system, mappings, eligibility, default and maximum duration, mapping version and status. The administrator configuration API currently requires at least one group; its model also supports app roles. The onboarding resource-owner policy is separate from system ownership. Grant reasons are tracked per onboarding case or governance assignment, so removing one reason does not remove another valid reason for the same mock grant.

### Seeded Examples

| Business role | Governed system | Mock groups | Initial state |
| --- | --- | --- | --- |
| Finance analyst | Finance Suite | `grp-finance-read`, `grp-finance-reporting` | Validated |
| Payroll administrator | Payroll System | `grp-payroll-admin` | Validated |
| Vendor collaboration workspace | Vendor Workspace | `grp-vendor-workspace` | Draft |

These are synthetic fixtures. Finance analyst and Payroll administrator are mutually incompatible for governance self-service checks. Seeded definitions have no application-role mappings; administrators can configure mock app-role mappings.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automatic assignment expiry is described in section 5.

| User | System | Description |
| --- | --- | --- |
| Administrator | zbig system registry | **B01:** Configure a mock system, accountable owner and explicit delegates. |
| Administrator | zbig governance configuration | **B02:** Create or edit a draft business role, its mappings, eligibility, durations and resource approvers. |
| Administrator | zbig approval configuration | **B03:** Configure the manager route used by external onboarding approvals. |
| CISO delegate | zbig catalog | **B04:** Validate a draft business role for use. |
| CISO delegate | zbig catalog | **B05:** Retire an eligible catalog entry. |
| System owner | zbig onboarding | **B06:** Propose business roles for a sponsored external-user case. |
| External user | zbig onboarding | **B07:** Accept the mock invitation required for onboarding role fulfillment. |
| Manager | zbig onboarding approvals | **B08:** Approve or reject the first-stage onboarding proposal. |
| Resource owner or delegate | zbig onboarding approvals | **B09:** Approve or reject assigned second-stage onboarding role proposals. |
| Administrator | zbig administration and mock directory | **B10:** Bind an internal or external requester actor to a matching mock directory identity. |
| Internal user or External user | zbig governance | **B11:** Request a validated business role for the bound identity. |
| System owner or assigned system delegate | zbig governance | **B12:** Approve, reject or refer the first-stage self-service request. |
| CISO delegate | zbig governance | **B13:** Approve, reject or refer the independent second-stage self-service request. |
| System owner | zbig governance | **B14:** Attest or revoke a business-role assignment for an owned system. |
| Assessor, fixture API only | zbig governance | **B15:** Plan and assess a campaign, then investigate flagged assignments. |
| IGA operator | zbig governance | **B16:** Monitor and retry an eligible failed assignment or revocation operation. |
| Applicable simulated actor | zbig portal and API | **B17:** View the actor's scoped catalog, role requests, approvals, assignments or operation status. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, catalog, snapshot, configuration and command requests; the API checks the tenant and simulated actor. |
| zbig governance configuration | System registry and approval policy | Resolves the active mock system, owner, resource approvers and routing used by catalog configuration and approvals. |
| zbig API and workflows | Azurite Table Storage | Persist catalog entries, policies, cases, requests, decisions, assignments, operations and mutable local audit records. |
| zbig onboarding workflow | Mock Entra directory | Applies approved onboarding case grant reasons after invitation acceptance and verifies the mock grants. |
| zbig governance workflow | Mock Entra directory | Writes or removes group and application-role grant reasons and reads back directory-backed assignments. |
| zbig background worker | Workflow services and Azurite | Processes queued onboarding and governance operations, expiry, retry and reconciliation state. |
| Mock Entra directory | Azurite Table Storage | Stores synthetic users, groups, service principals, application roles and membership edges. |

These are local components, not live connectors to cataloged applications or Microsoft Graph.

## 4. Process Flows

### B01: Configure System Ownership

```mermaid
flowchart TD
  A[Administrator opens system administration] --> B[Create or update mock system]
  B --> C[Select one active System owner and optional explicit delegates]
  C --> D{Assignments and concurrency valid?}
  D -->|No| E[Reject and correct or reload]
  D -->|Yes| F[Persist system, service principal, ownership and delegates]
  F --> G[System can be selected in role configuration - B02]
```

System ownership does not follow from a business-role name or assignment. Resource-owner approval routing is configured separately.

### B02: Configure Draft Business Role

```mermaid
flowchart TD
  A[Administrator opens governance configuration] --> B[Create entry or select existing draft]
  B --> C[Choose system, groups, optional app roles, eligibility and durations]
  C --> D[Select distinct active resource owner and delegate]
  D --> E{Input, system and concurrency valid?}
  E -->|No| F[Reject and correct or reload]
  E -->|Yes| G[Persist draft, resource policy and mock mappings]
  G --> H[Update mapping version when group or app-role mappings change]
  H --> I[Make draft available for CISO validation - B04]
```

Only drafts can be edited. The configuration API requires at least one group, permits optional app roles, and seeds the corresponding mock directory definitions. Resource policy and catalog state are in separate tables, not one atomic cross-table transaction. Incompatibilities are represented in the model, but the configuration input does not offer a general SoD rule editor.

### B03: Configure Onboarding Manager Route

```mermaid
flowchart TD
  A[Administrator opens approval configuration] --> B[Select active Manager]
  B --> C{Manager and policy version valid?}
  C -->|No| D[Reject and correct or reload]
  C -->|Yes| E[Persist external-onboarding manager route and policy version]
  E --> F[Future onboarding role proposals use current routing]
```

This manager route is for external onboarding; self-service governance approvals use the system owner and CISO delegate instead.

### B04: Validate Draft Role

```mermaid
flowchart TD
  A[CISO delegate selects draft entry] --> B[Check active system and System owner]
  B --> C[Check resource approvers, mock group and app-role mappings]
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
  A[CISO delegate selects catalog entry] --> B{Already retired?}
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
  A[System owner creates sponsored external case] --> B[Enter identity, sponsor, purpose and expiry]
  B --> C[Select validated external-eligible roles for owned systems]
  C --> D{Role, owner scope and approval routing valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Queue invitation and proposed roles]
  F --> G[Create mock Guest and invitation]
  G --> H[Prepare manager and resource-owner approval tasks]
  G --> I[External user accepts - B07]
  H --> J[Manager and resource owners decide - B08 and B09]
  I --> K[Wait for acceptance and required approvals]
  J --> K
  K --> L[Assign approved mock role grants and read back]
```

A proposal can be submitted with the invitation or separately after invitation creation. Acceptance and approvals may occur in either order. The selected roles are resolved from the server catalog, not trusted as client-supplied group lists.

### B07: Accept External Invitation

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

### B08: Manager Onboarding Decision

```mermaid
flowchart TD
  A[Manager opens assigned onboarding task] --> B[Check assignment, independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection; do not grant proposed roles]
  D -->|Approve| F[Record decision and route to resource owners - B09]
```

### B09: Resource-Owner Onboarding Decision

```mermaid
flowchart TD
  A[Assigned resource owner or delegate opens role task] --> B[Check assignment, independence, policy and request state]
  B -->|Invalid or stale| C[Reject command]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection; do not grant proposed roles]
  D -->|Approve| F{All required resource owners approved?}
  F -->|No| G[Wait for remaining decisions]
  F -->|Yes| H[Record approval and prepare fulfillment]
  H --> I{Invitation accepted?}
  I -->|No| J[Wait for acceptance - B07]
  I -->|Yes| K[Assign approved mock role grants and verify read-back]
  J --> K
```

Role proposals spanning systems can require multiple independent resource-owner decisions.

### B10: Bind Requester to Mock Identity

```mermaid
flowchart TD
  A[Administrator selects active requester actor] --> B[Select enabled mock Member or Guest of matching type]
  B --> C{Identity and existing bindings valid?}
  C -->|No| D[Reject binding and correct selection]
  C -->|Yes| E[Persist actor-to-directory identity binding]
  E --> F[Requester may submit an eligible role request - B11]
```

Binding does not grant a role. External requests additionally require an accepted, current sponsored case for the bound Guest.

### B11: Request a Business Role

```mermaid
flowchart TD
  A[Internal or external user selects validated role] --> B[Enter justification and duration]
  B --> C{External requester?}
  C -->|Yes| D[Supply sponsor and engagement expiry]
  C -->|No| E[Do not supply sponsorship]
  D --> F[Check bound identity and matching active sponsored case]
  E --> G[Check bound enabled internal identity]
  F --> H[Check eligibility, policy, duration, existing access and SoD]
  G --> H
  H -->|Invalid| I[Reject request with error]
  H -->|Valid| J[Persist request, mapping and policy versions]
  J --> K[Route to system owner - B12]
```

For external users, the sponsor must match the onboarding case and engagement end cannot outlast case expiry. Assignment expiry is bounded by the requested duration and applicable external dates. Governance SoD checks compare the requested role with the prototype's persisted requests and assignments; they do not represent a complete external access inventory.

### B12: System-Owner Self-Service Decision

```mermaid
flowchart TD
  A[System owner opens request for owned system] --> B[Recheck ownership, independence, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to eligible explicit system delegate]
  F --> B
  D -->|Approve| G[Record first-stage approval and route to CISO delegate - B13]
```

### B13: Independent Decision and Fulfillment

```mermaid
flowchart TD
  A[Assigned CISO delegate opens owner-approved request] --> B[Recheck independence, owner, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to another eligible CISO delegate]
  F --> B
  D -->|Approve| G[Create fulfillment operation]
  G --> H[Worker writes mapped mock group and app-role grant reasons]
  H --> I{Read-back confirms grants?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Retain operation for reconciliation or retry - B16]
```

### B14: Attest or Revoke Assignment

```mermaid
flowchart TD
  A[System owner selects assignment] --> B[Check active assignment and owned system]
  B -->|Invalid| C[Reject command]
  B -->|Valid| D{Action}
  D -->|Attest| E[Record attestation]
  D -->|Revoke| F[Create revocation operation]
  F --> G{Directory-backed assignment?}
  G -->|Yes| H[Remove this assignment's mock grant reasons and read back]
  H -->|Verified| I[Mark revocation verified]
  H -->|Failed or unknown| J[Retain operation for reconciliation or retry - B16]
  G -->|No| K[Record simulated fixture outcome]
```

Other valid reasons for the same mock group or application role are preserved. Fixture-only outcomes are not provider verification.

### B15: Review Campaign and Findings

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

The Assessor is available via the fixture API, not the current UI actor selector. Campaigns snapshot active assignments generally, including fixture assignments that may not be tied to a catalog entry.

### B16: Monitor and Retry Failed Operation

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

### B17: View Scoped Role Work

```mermaid
flowchart TD
  A[Actor opens catalog or worklist] --> B[API resolves tenant and active simulated actor]
  B --> C[Load role- and ownership-scoped snapshot]
  C --> D[Show available entries, requests, decisions or assignments]
  D --> E[Refresh after actions or background processing]
  E --> B
```

## 5. Automatic Assignment Expiry

```mermaid
flowchart TD
  A[Background worker checks active directory-backed assignments] --> B{Assignment expired or external sponsorship ended?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue revocation unless an operation is already open]
  D --> E[Remove assignment grant reasons and read back]
  E -->|Verified| F[Record verified revocation]
  E -->|Failure or unknown| G[Keep operation open for reconciliation or retry]
```

Assignment expiry is processed asynchronously after the recorded date, not guaranteed at an exact time. The scheduled onboarding-case expiry check skips cases already in the `active` phase; their case grant reasons and Guest are not automatically removed at the case expiry date. An authorized System owner can submit the onboarding `expire` command through the API or cancel the case. Cancellation or explicit expiry removes case grant reasons and disables the mock Guest, while governance-assignment revocations are processed separately. These processes do not model direct, inherited or out-of-band access at a real provider.

## 6. Controls and Limitations

- The backend checks the tenant and active actor, owner scope, approver independence, eligibility and current approval policy. Governance commands use an idempotency key and snapshot version; stale writes are rejected.
- Catalog definitions, system ownership and onboarding approval routing are distinct. A business role cannot be used to assign a governance persona or infer system ownership.
- External onboarding uses **manager then resource owner** approval; self-service role requests use **system owner then CISO delegate**. The first path also requires mock invitation acceptance.
- Policy and system ownership are stored separately from governance transactions; concurrent external changes are not atomically serialized with governance commands. Retirement guards are scoped to the governance records described above.
- Mock provisioning, read-back and mutable local receipts are not real-provider enforcement or immutable evidence. Production role discovery, policy administration and complete effective-access visibility are not established by this prototype.

## 7. References

- [Current system architecture](current_system_architecture.md), [external user process](external_user.md), and [internal user process](internal_user.md)
- [Backend runbook](backend/README.md)
- [Governance service](backend/src/governance.ts), [system registry](backend/src/systems.ts), and [onboarding catalog](backend/src/onboarding.ts)
- [Onboarding validation](backend/src/workflows/validation.ts), [approval fulfillment](backend/src/workflows/approval-orchestration.ts), and [role model](ui/src/logic/onboarding.ts)