# Internal User Process Document

## 1. Purpose and Scope

This document defines target internal-user processes, including business-role assignment during Member creation, Manager-approved user requests for additional roles, and separate System Owner grants. It includes the people who create, approve, administer or support those processes as well as the internal user's own actions.

An internal user is represented by a Member. A business role is a catalog entry belonging to a governed system and mapped to directory groups and optionally that system's application roles. It is not a zbig governance persona or system ownership. Baseline groups and initial business roles are assigned during Member creation. After creation, the user may request an additional role for themselves through their Manager; a System Owner may also grant a role for an owned system through a separate process.

The authoritative employee source, authentication provider, directory connector, and lifecycle-event contract are deployment-design decisions. A Member is created independently of any external Guest: there is no automatic conversion, linking, or retirement of a Guest.

## 2. Business Context Diagram

```mermaid
flowchart LR
  internal[Internal user]
  owner[System owner]
   manager[Manager]
  manager[Manager]
  igaAdmin[IGA Administrator]
  assessor[Assessor - API only]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    source[Authoritative employee source]
    directory[Microsoft Entra and provider connectors]
    state[(Azure Table Storage and immutable evidence store)]
  end
  internal -->|View assigned access and status| portal
  internal -->|Request additional role for self| portal
  owner -->|Create Member and grant business roles| portal
   manager -->|Approve user's role request| portal
  manager -->|Approve user's role request| portal
  igaAdmin -->|Bind internal actors and retry eligible operations| portal
  owner -->|Submit data imports and lifecycle events| api
  assessor -->|Campaign and finding commands| api
  portal -->|Session, snapshots and commands| api
  api -->|Read source records| source
  api -->|Queue and process work| worker
  api -->|Create and read identities| directory
  worker -->|Provision and verify changes| directory
  source --> state
  api --> state
  worker --> state
  directory --> state
```

### Business Role and System Relationship

```mermaid
flowchart LR
  person[Internal user] --> member[Member]
  person --> actor[Internal User actor]
  member -->|Receives configured baseline| baseline[baseline groups]
    owner -->|Grants| role[Validated business role]
   role -->|Belongs to| system[Governed system]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  role -->|Maps to| groups[groups]
  role -->|May map to| appRoles[system application roles]
  member -->|Receives approved grant reasons| groups
  member -->|Receives approved grant reasons| appRoles
```

Business roles are selected during Member creation by the System Owner. After creation, users may request additional roles through their Manager, or a System Owner may separately grant a validated role for a system they own. Assigning a business role does not grant a governance persona.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automatic assignment expiry is described separately in section 5.

| User | System | Description |
| --- | --- | --- |
| System owner | zbig import API | **I01:** Import employee records for internal-user creation. |
| System owner | zbig onboarding and directory | **I02:** Create an internal Member from a current record and assign baseline groups and initial business roles. |
| Internal user | zbig governance | **I04:** Request an additional validated business role for themselves; approval is from their Manager only (shared flow BUR01). |
| Requester's Manager | zbig governance approvals | **I05:** Approve or reject the request (shared flow BUR02); this is the only approval stage. |
| System owner | zbig governance | **I07:** Attest or revoke an internal-user assignment for an owned system (shared flow AR01). |
| IGA Administrator | zbig administration and governance | **I03, I08:** Bind the Internal User actor to its Member and monitor or retry eligible failed operations (shared flow AR03). |
| Internal user | zbig portal | **I09:** View scoped identity, request, assignment and status information (shared flow US01). |
| System owner | zbig lifecycle API | **I10:** Submit hire, change, leave or rehire events, inspect status and retry failed events. |
| Assessor, API only | zbig governance | **I11:** Review campaign assignments, including internal-user access, and investigate flagged findings (shared flow AS01). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API checks tenant and actor scope. |
| Import client | zbig import and lifecycle API | Submits authenticated source records or lifecycle events under a defined source contract. |
| zbig API | Azure Table Storage and immutable evidence store | Persists actors, cases, catalog entries, requests, assignments, operations and attributable evidence. |
| zbig onboarding workflow | Microsoft Entra and provider connectors | Creates a Member from the selected record, applies baseline groups and initial business roles, and verifies provider outcomes. |
| zbig governance workflow | Provider connectors | Writes or removes mapped group and application-role grant reasons and verifies provider outcomes. |
| zbig lifecycle worker | Provider connectors | Processes authorized events through cloud or hybrid provisioning, or disables a matching user and removes supported memberships for a leaver. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued operations, lifecycle events, expiry and resulting state. |

Source authentication, provider permissions, connector coverage, and evidence retention must be defined during deployment design.

## 4. Process Flows

### I01: Import Employee Records

```mermaid
flowchart TD
  A[System owner submits data import through API] --> B[Provide CSV or SCIM-shaped records]
  B --> C[Validate size, fields, manager references, duplicates and source versions]
  C -->|Invalid| D[Reject import and correct data]
  C -->|Valid| E[Persist records for the tenant]
  E --> F[Records become available for internal-user creation - I02]
```

The source-record schema, batch limits, authentication, versioning, duplicate handling, and exception process must be specified before implementation. Source-record ingestion must remain distinct from identity creation and provisioning commands.

### I02: Create Internal User

```mermaid
flowchart TD
  A[System Owner selects internal-user creation] --> B[Select record, location, account status and validated roles for owned systems]
  B --> C[Submit record ID, version and initial business roles]
  C --> D{Record, manager, version, roles and uniqueness valid?}
  D -->|No| E[Reject or refresh selection]
  D -->|Yes| F[Queue creation operation]
  F --> G[Create separate Member]
  G --> H[Apply configured baseline groups and selected business roles]
  H --> I{Read-back succeeds?}
  I -->|Yes| J[Record creation outcome and show directory status]
  I -->|No| K[Record failure and resolve operation]
```

The selected account status can be disabled. Business roles are selected and granted during Member creation; only a System Owner can grant further roles after creation. The System Owner may select only validated roles for systems they own. Creation verifies baseline group and business-role grants. It does not automatically convert, link or retire an external Guest.

### I03: Bind Internal Actor to Member

```mermaid
flowchart TD
  A[IGA Administrator opens actor and directory administration] --> B[Select active Internal User actor and enabled Member]
  B --> C{Identity type and binding valid?}
  C -->|No| D[Reject binding and correct selection]
  C -->|Yes| E[Persist actor-to-directory identity binding]
  E --> F[Internal user can request an additional role - I04]
```

The same identity cannot be bound to another actor, and an actor already bound to another identity cannot be rebound through this action. Binding itself does not grant a business role.

### I04: Request Additional Business Role

Shared flow: [BUR01: Request Additional Business Role](additional_business_role_request_use_case.md#bur01-request-additional-business-role). The internal user requests a role for themselves; only their Manager approves. A System Owner grant for an owned system is a separate path.

### I05: Manager Decision

Shared flow: [BUR02: Approve or Reject the Request](additional_business_role_request_use_case.md#bur02-approve-or-reject-the-request). No System Owner or IGA Administrator approval follows.

### I07: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same group or application role are preserved. Assignments without a provider-supported identity mapping remain unverified.

### I08: Monitor and Retry Failed Governance Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

### I09: View Personal Status

Shared flow: [US01: View Personal Status](user_self_service.md#us01-view-personal-status), which applies to internal and external users.

### I10: Submit and Process Lifecycle Events

```mermaid
flowchart TD
  A[System owner submits lifecycle event through API] --> B[Validate source, event ID, employee data and version]
  B --> C{Accepted as new event?}
  C -->|Duplicate| D[Return duplicate acknowledgement and event ID]
  C -->|Conflict or invalid| E[Reject event]
  C -->|Accepted| F[Persist event for background processing]
  F --> G{Leave event or inactive employment?}
  G -->|No| H[Submit cloud or hybrid provisioning]
  H --> I[Check provider result and identity read-back]
  I -->|Still pending| P[Wait for provider processing]
  P --> I
  G -->|Yes| J[Find identity by source ID]
  J --> K[Remove memberships and disable matching user]
  K --> L[Verify account and membership state]
  I -->|Finished or failed| M{Processing successful?}
  L --> M
  M -->|Yes| N[Record completed event]
  M -->|No| O[Record failure; system owner can inspect and retry]
  O --> F
```

If no matching user exists, the leaver event must be routed according to an approved exception policy; ambiguous matches must fail closed. Hybrid provisioning and Cloud Sync requirements depend on the selected deployment. The leaver path must declare which app-role, inherited, or external access paths it can verify and how unresolved grants are escalated.

### I11: Review Campaign and Findings

Shared process flow: [AS01: Plan Campaign, Assess Assignments and Investigate Findings](assessor.md#as01-plan-campaign-assess-assignments-and-investigate-findings). Campaigns include internal-user assignments but are not an internal-user-only process.

## 5. Automatic Assignment Expiry

Shared process flow: [AR04: Process Automatic Assignment Expiry](access_review.md#ar04-process-automatic-assignment-expiry). The expiry service follows approved duration, time-zone, and grace-period policy and exposes overdue work. Baseline group membership and self-service assignment reasons are distinct. Connector coverage must disclose direct, inherited, or out-of-band access paths and verification limits.

## 6. Controls and Limitations

- The backend must check tenant and authenticated-actor scope, owner scope, approver independence, eligibility and current approval policy. Governance commands must use idempotency keys and snapshot versions; stale writes are rejected.
- Initial business roles are assigned during Member creation. After creation, internal users may request additional roles through their Manager; a System Owner may separately initiate a grant for an owned system.
- Manager approval is the only approval for a user-submitted business-role request. The separate System Owner grant process is owner-initiated and applies to systems they own.
- The HR source and baseline-access policy must be authoritative, approved, versioned and auditable before automatic assignment is enabled.
- Provider failures, delayed work and unknown outcomes must remain visible rather than being treated as verified. Evidence must be immutable and attributable.
- Policy and system-ownership changes must be checked at command execution so concurrent changes cannot silently invalidate authorization.

## 7. References

- [Target system architecture](target_system_architecture.md) and [external user process](external_user.md)
- [Access review process](access_review.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), [request use case](additional_business_role_request_use_case.md), and [user self-service process](user_self_service.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](entraImplementation.md)
