# Internal User Process Document

## 1. Purpose and Scope

This document describes internal-user processes in the **current local zbig prototype**: synthetic source records, mock Member creation, actor binding, business-access requests, approvals, reviews, and fixture lifecycle events. It includes the people who initiate, approve, administer or support these processes as well as the internal user's own actions.

An internal user is represented by a mock Member. A business role is a catalog entry belonging to a governed system and mapped to mock directory groups and optionally that system's application roles. It is not a zbig governance persona or system ownership. Baseline groups assigned during manual internal-user creation are separate from subsequently requested business roles.

**Simulation boundary:** the local actor selector and mock sign-in are not real authentication. The employee records, directory, provider operations and lifecycle events are synthetic; they do not establish an authenticated HR feed or a live Microsoft Entra ID or Microsoft Graph integration. A Member is created independently of any external Guest: there is no automatic conversion, linking or retirement of a Guest.

## 2. Business Context Diagram

```mermaid
flowchart LR
  internal[Internal user]
  owner[System owner]
  delegate[Assigned system delegate]
  ciso[CISO delegate]
  admin[Administrator]
  operator[IGA operator]
  assessor[Assessor - fixture API only]
  subgraph zbig[Local zbig prototype]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    source[Synthetic employee records]
    directory[Mock Entra directory]
    state[(Azurite Table Storage)]
  end
  internal -->|Request access and view status| portal
  owner -->|Create Member and manage scoped access| portal
  delegate -->|Decide referred requests| portal
  ciso -->|Independent access decision| portal
  admin -->|Bind actor to mock Member| portal
  operator -->|Monitor and retry operations| portal
  owner -->|Submit fixture imports and lifecycle events| api
  assessor -->|Campaign and finding commands| api
  portal -->|Session, snapshots and commands| api
  api -->|Read source records| source
  api -->|Queue and process work| worker
  api -->|Create and read simulated identities| directory
  worker -->|Provision and verify mock changes| directory
  source --> state
  api --> state
  worker --> state
  directory --> state
```

### Business Role and System Relationship

```mermaid
flowchart LR
  person[Internal user] --> member[Mock Member]
  person --> actor[Internal User simulated actor]
  member -->|Receives configured baseline| baseline[Mock baseline groups]
  actor -->|Requests| role[Validated business role]
  role -->|Belongs to| system[Governed system]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  role -->|Maps to| groups[Mock groups]
  role -->|May map to| appRoles[Mock system application roles]
  member -->|Receives approved grant reasons| groups
  member -->|Receives approved grant reasons| appRoles
```

Additional access is requested against a validated role for which internal users are eligible. Assigning a business role does not grant a governance persona. System owners and delegates are separately configured.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automatic assignment expiry is described separately in section 5.

| User | System | Description |
| --- | --- | --- |
| System owner | zbig import API | **I01:** Import synthetic employee records for internal-user creation. |
| System owner | zbig onboarding and mock directory | **I02:** Create a mock internal Member from a current synthetic record with configured baseline groups. |
| Administrator | zbig administration and mock directory | **I03:** Bind an active Internal User actor to a matching active mock Member. |
| Internal user | zbig governance | **I04:** Request a validated business role, with justification and duration. |
| System owner or assigned system delegate | zbig governance | **I05:** Approve, reject or refer the first-stage self-service request. |
| CISO delegate | zbig governance | **I06:** Approve, reject or refer the independent second-stage self-service request. |
| System owner | zbig governance | **I07:** Attest or revoke an internal-user assignment for an owned system. |
| IGA operator | zbig governance | **I08:** Monitor and retry an eligible failed assignment or revocation operation. |
| Internal user | zbig portal | **I09:** View the user's scoped onboarding and access-request status. |
| System owner | zbig lifecycle API | **I10:** Submit synthetic hire, change, leave or rehire events, inspect status and retry failed events. |
| Assessor, fixture API only | zbig governance | **I11:** Review campaign assignments, including internal-user access, and investigate flagged findings. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends local session, snapshot and command requests; the API checks the tenant and simulated actor. |
| Fixture import client | zbig import and lifecycle API | Submits synthetic CSV, SCIM-shaped records or lifecycle events; this is not a live authenticated HR integration. |
| zbig API | Azurite Table Storage | Persists synthetic records, actors, cases, catalog entries, requests, assignments, operations and mutable local audit records. |
| zbig onboarding workflow | Mock Entra directory | Creates a mock Member from the selected record, applies baseline groups and checks membership read-back. |
| zbig governance workflow | Mock Entra directory | Writes or removes mapped group and application-role grant reasons and reads back directory-backed assignments. |
| zbig lifecycle worker | Mock provider and directory | Processes fixture events through simulated cloud or hybrid provisioning, or disables a matching mock user and removes mock memberships for a leaver. |
| zbig background worker | Workflow services and Azurite | Processes queued operations, lifecycle events, expiry and resulting state. |
| Mock Entra directory | Azurite Table Storage | Stores synthetic users, groups, application roles and membership edges. |

These are local components. There is no live HR, Microsoft Graph, Entra ID or immutable evidence-store connection in this flow.

## 4. Process Flows

### I01: Import Synthetic Employee Records

```mermaid
flowchart TD
  A[System owner submits fixture import through API] --> B[Provide CSV or SCIM-shaped records]
  B --> C[Validate size, fields, manager references, duplicates and source versions]
  C -->|Invalid| D[Reject import and correct data]
  C -->|Valid| E[Persist synthetic records for the tenant]
  E --> F[Records become available for internal-user creation - I02]
```

The HR-record import accepts 1-50 records up to 32 KB. Import controls are hidden in the current UI. Separate bulk-user endpoints have different contracts and create mock users directly; they should not be confused with importing the source records used by I02.

### I02: Create Internal User

```mermaid
flowchart TD
  A[System owner selects internal-user creation] --> B[Select synthetic record, location and enabled or disabled account status]
  B --> C[Submit record ID and version]
  C --> D{Record, manager, version and uniqueness valid?}
  D -->|No| E[Reject or refresh selection]
  D -->|Yes| F[Queue creation operation]
  F --> G[Create separate mock Member]
  G --> H[Apply configured baseline groups]
  H --> I{Mock membership read-back succeeds?}
  I -->|Yes| J[Record creation outcome and show directory status]
  I -->|No| K[Record failure and resolve operation]
```

The selected account status can be disabled. An enabled Member is required before binding and requesting access. Creation verifies baseline group membership; it is not the self-service approval process and does not automatically grant a business role.

### I03: Bind Internal Actor to Mock Member

```mermaid
flowchart TD
  A[Administrator opens actor and directory administration] --> B[Select active Internal User actor and enabled mock Member]
  B --> C{Identity type and binding valid?}
  C -->|No| D[Reject binding and correct selection]
  C -->|Yes| E[Persist actor-to-directory identity binding]
  E --> F[Internal user can submit an eligible request - I04]
```

The same mock identity cannot be bound to another simulated actor, and an actor already bound to another identity cannot be rebound through this action. Binding itself does not grant a business role.

### I04: Request Business Access

```mermaid
flowchart TD
  A[Internal user selects validated business role] --> B[Enter justification and duration]
  B --> C[Check active actor and bound enabled mock Member]
  C --> D[Check eligibility, policy, duration, existing access and separation of duties]
  D -->|Invalid| E[Reject request with error]
  D -->|Valid| F[Persist request, role mapping and policy versions]
  F --> G[Route to system owner - I05]
```

Internal requests do not accept sponsor or engagement-expiry fields. The requested duration must not exceed the role's configured maximum; the resulting assignment has an expiry. Finance analyst and Payroll administrator are examples of incompatible seeded roles in governance checks.

### I05: System-Owner Self-Service Decision

```mermaid
flowchart TD
  A[System owner opens request for owned system] --> B[Recheck ownership, independence, policy, mapping, expiry and conflicts]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to eligible explicit system delegate]
  F --> B
  D -->|Approve| G[Record first-stage approval and route to CISO delegate - I06]
```

### I06: Independent Self-Service Decision and Fulfillment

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
  I -->|No or unknown| K[Retain operation for reconciliation or retry - I08]
```

### I07: Attest or Revoke an Assignment

```mermaid
flowchart TD
  A[System owner selects internal-user assignment] --> B[Check active assignment and owned system]
  B -->|Invalid| C[Reject command]
  B -->|Valid| D{Action}
  D -->|Attest| E[Record attestation]
  D -->|Revoke| F[Create revocation operation]
  F --> G[Remove this assignment's mock grant reasons]
  G --> H{Read-back confirms removal?}
  H -->|Yes| I[Mark directory-backed revocation verified]
  H -->|No or unknown| J[Retain operation for reconciliation or retry - I08]
```

Other valid reasons for the same mock group or application role are preserved. Fixture-only assignments without a directory identity have a simulated outcome, not provider verification.

### I08: Monitor and Retry Failed Governance Operation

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

### I09: View Personal Status

```mermaid
flowchart TD
  A[Internal actor opens portal] --> B[API resolves tenant and active simulated actor]
  B --> C[Load scoped onboarding and governance snapshots]
  C --> D[Show available identity, requests, assignments and status]
  D --> E[Refresh after decisions or background processing]
  E --> B
```

### I10: Submit and Process Lifecycle Events

```mermaid
flowchart TD
  A[System owner submits synthetic lifecycle event through API] --> B[Validate source, event ID, employee data and version]
  B --> C{Accepted as new event?}
  C -->|Duplicate| D[Return duplicate acknowledgement and event ID]
  C -->|Conflict or invalid| E[Reject event]
  C -->|Accepted| F[Persist event for background processing]
  F --> G{Leave event or inactive employment?}
  G -->|No| H[Submit mock cloud or hybrid provisioning]
  H --> I[Check provider result and identity read-back]
  I -->|Still pending| P[Wait for provider processing]
  P --> I
  G -->|Yes| J[Find mock identity by source ID]
  J --> K[Remove mock memberships and disable matching user]
  K --> L[Verify mock account and membership state]
  I -->|Finished or failed| M{Processing successful?}
  L --> M
  M -->|Yes| N[Record completed event]
  M -->|No| O[Record failure; system owner can inspect and retry]
  O --> F
```

If no matching user exists, the leaver event completes without disabling one; ambiguous matches fail. Hybrid provisioning and Cloud Sync are simulated, and are not the current UI conversion flow. The leaver path verifies account disablement and mock group memberships; it does not demonstrate removal of every app-role, inherited or external access path, or reconciliation of all governance records.

### I11: Review Campaign and Findings

```mermaid
flowchart TD
  A[Assessor uses fixture API to plan campaign] --> B[Snapshot active assignments]
  B --> C{Outstanding reviewer workload within 50?}
  C -->|No| D[Reject campaign]
  C -->|Yes| E[Review assigned items including internal-user access]
  E --> F{Decision}
  F -->|Certify| G[Record certified decision]
  F -->|Flag| H[Create open finding]
  H --> I{Investigate finding}
  I -->|Resolve| J[Record resolved finding]
  I -->|Revoke| K[Create revocation operation]
  K --> L[Process directory-backed removal or simulated fixture outcome]
```

The Assessor is available via the fixture API, not the current UI actor selector. Campaigns snapshot active assignments generally; this is not an internal-user-only campaign implementation.

## 5. Automatic Assignment Expiry

```mermaid
flowchart TD
  A[Background worker checks active directory-backed assignments] --> B{Assignment expiry date passed?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue revocation unless an operation is already open]
  D --> E[Remove assignment grant reasons and read back]
  E -->|Verified| F[Record verified revocation]
  E -->|Failure or unknown| G[Keep operation open for reconciliation or retry]
```

Expiry is processed asynchronously after the recorded date, not guaranteed at an exact time. Baseline group membership and self-service assignment reasons are distinct. The mock does not model direct, inherited or out-of-band access, so read-back is not proof of effective access removal in a real provider.

## 6. Controls and Limitations

- The backend checks the active tenant and actor, owner scope, approver independence, eligibility and current approval policy. Governance commands also use an idempotency key and snapshot version; stale writes are rejected.
- Self-service requests require an active Internal User actor bound to an enabled mock internal identity. The request approval path is **system owner then CISO delegate**; the manager/resource-owner onboarding path belongs to sponsored external onboarding, not manual internal-user creation.
- Synthetic employee records and lifecycle events are not authoritative production HR data. The local fixture's baseline access does not prove that a production birthright policy has been approved.
- Simulated directory writes and read-back, operation receipts and audit records do not establish production identity assurance, real-provider enforcement or immutable evidence. Provider failures, delayed work and unknown outcomes remain visible rather than being treated as verified.
- Policy and system ownership are stored separately from governance transactions; concurrent external changes to those tables are not atomically serialized with governance commands.

## 7. References

- [Current system architecture](current_system_architecture.md) and [external user process](external_user.md)
- [Backend runbook](backend/README.md)
- [Onboarding validation](backend/src/workflows/validation.ts), [onboarding transitions](backend/src/workflows/transition.ts), and [mock directory](backend/src/entra.ts)
- [Governance service](backend/src/governance.ts), [system registry](backend/src/systems.ts), and [lifecycle processing](backend/src/workflows/lifecycle.ts)