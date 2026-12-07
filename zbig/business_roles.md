# Business Roles Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document defines target business-role catalog configuration, assignment during identity creation, and additional role grants by System Owners. It includes actions by the people who configure, assign, review and support those processes.

A **business role** exists only when its catalog definition and mappings are valid for one governed system. An invalid or incomplete draft is not a business role and cannot be selected. A business role maps to directory groups and optionally application roles on that system's service principal. It is not a zbig governance persona, system ownership or an individual system application role. Manual internal-user baseline groups are separate from the business-role catalog.

## 2. Business Context Diagram

```mermaid
flowchart LR
  igaAdmin[IGA Administrator]
  internal[Internal user]
  external[External user]
  owner[System owner]
  manager[Manager]
  assessor[Assessor]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    catalog[Business-role catalog and policy]
    registry[System registry]
    worker[Background worker]
    directory[Entra directory]
    store[(Azure Table Storage and immutable evidence store)]
  end
  igaAdmin -->|Configure systems, create and remove roles, and retry operations| portal
  internal -->|View assigned access and status| portal
  external -->|Accept invitation and view assigned access| portal
  owner -->|Create Members, grant business roles and approve system roles| portal
  manager -->|Start external invitation and approve initial business roles| portal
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
  manager[External onboarding Manager] -->|Approves initial roles| case[Onboarding case]
  owner[System Owner] -->|Assigns initial or additional role| assignment[Business-role assignment]
  case --> assignment
  assignment -->|References| role[Business-role catalog entry]
  role -->|Belongs to one| system[Governed system]
  system -->|Has one accountable| owner[System owner]
  system -->|May have explicit| delegates[System delegates]
  system -->|Identified by| principal[service principal]
  principal -->|Defines| appRole[system application role]
  role -->|Maps to groups and optional app roles| group[directory group]
  role -->|May map to| appRole
  assignment -->|Applies to| identity
  assignment -->|Grants| group
  assignment -->|May grant| appRole
```

An existing role has an ID, name, system, mappings, eligibility, duration policy and mapping version. Invalid or incomplete definitions do not appear in the catalog as roles. Catalog policy must decide whether mappings require a group, permit application roles alone, or support both. Onboarding owner approval is resolved from the selected system's active owner assignment; per-role owner or delegate routing is not part of this target process. Grant reasons are tracked per onboarding case or governance assignment, so removing one reason must not remove another valid reason for the same grant.

### Seeded Examples

| Business role | Governed system | groups | Initial state |
| --- | --- | --- | --- |
| Finance analyst | Finance Suite | `grp-finance-read`, `grp-finance-reporting` | Exists |
| Payroll administrator | Payroll System | `grp-payroll-admin` | Exists |

These are illustrative examples of roles that exist and are valid. Finance analyst and Payroll administrator are modeled as mutually incompatible for the planned SoD policy. The examples include group mappings; application-role mappings may be added when approved by the catalog design.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4. Automatic assignment expiry is described in section 5.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig administration and governance | **B01-B05, B16:** Configure systems, actors, role definitions and onboarding Manager eligibility; create or remove catalog roles; monitor and retry eligible operations (shared flow AR03). |
| Manager, including a System Owner acting as inviter | zbig onboarding | **B06:** Start an external-user case, select business roles and approve them at submission. |
| External user | zbig onboarding | **B07:** Accept the invitation required for onboarding role fulfillment. |
| System Owner | zbig governance | **B11:** Grant an additional business role for an owned system to an existing internal or external user (shared flow BR01). |
| Internal user or External user | zbig governance | **B12:** Request an additional business role for themselves (shared flow BUR01). |
| System Owner or explicitly assigned Delegate | zbig governance approvals | **B13:** Approve or reject the additional business-role request for an owned system; this is the only approval stage. |
| System owner | zbig governance | **B14:** Attest or revoke a business-role assignment for an owned system (shared flow AR01). |
| Assessor | zbig governance | **B15:** Plan and assess a campaign, then investigate flagged assignments (shared flow AS01). |
| Internal user or External user | zbig portal and API | **B17:** View their scoped requests, assignments and status (shared flow US01). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated catalog, snapshot, configuration and command requests; the API checks the tenant and actor. |
| zbig governance configuration | System registry and approval policy | Resolves the selected active system and its owner; the onboarding Manager route is tenant-level policy. |
| zbig API and workflows | Azure Table Storage and immutable evidence store | Persist catalog entries, policies, cases, requests, decisions, assignments, operations and attributable evidence. |
| zbig onboarding workflow | Microsoft Entra connector | Applies approved onboarding case grant reasons after invitation acceptance and verifies provider outcomes. |
| zbig governance workflow | Provider connectors | Writes or removes group and application-role grant reasons and verifies provider outcomes. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued onboarding and governance operations, expiry, retry and reconciliation state. |

Connector scope, provider permissions, read-back guarantees, and evidence retention must be decided for each governed system.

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

### B02: Configure a Candidate Role Definition

```mermaid
flowchart TD
  A[IGA Administrator opens governance configuration] --> B[Create or select a candidate definition]
  B --> C[Choose system, groups, optional app roles, eligibility and durations]
  C --> D[Resolve System owner from the system registry]
  D --> E{Input, system and concurrency valid?}
  E -->|No| F[Reject candidate; correct or reload]
  E -->|Yes| G[Save candidate definition for validation]
  G --> H[Update mapping version when group or app-role mappings change]
  H --> I[Submit candidate for validation - B04]
```

Candidate definitions are not business roles and cannot be selected or assigned. The catalog design must define supported group and application-role mappings and how definitions are checked against provider resources. System ownership, catalog state, and the tenant-level Manager route require coordinated versioning. The SoD policy model and its administration workflow remain design decisions.

### B03: Configure Onboarding Manager Route

```mermaid
flowchart TD
  A[IGA Administrator opens approval configuration] --> B[Select active Manager]
  B --> C{Manager and policy version valid?}
  C -->|No| D[Reject and correct or reload]
  C -->|Yes| E[Persist external-onboarding manager route and policy version]
  E --> F[Future onboarding role proposals use current routing]
```

This setting identifies the responsible Manager for external onboarding. The Manager is the inviter and approves selected initial business roles at submission; it does not create a separate Manager task. A later user request resolves the requested role's System Owner and any explicitly assigned Delegate for approval. The separate System Owner grant is initiated by the owner.

### B04: Validate Candidate and Create Business Role

```mermaid
flowchart TD
  A[IGA Administrator selects candidate definition] --> B[Check active system and System owner]
  B --> C[Check active system owner, group and app-role mappings]
  C --> D[Check requester eligibility and duration settings]
  D --> E{All checks pass?}
  E -->|No| F[Reject candidate; no business role is created]
  E -->|Yes| G[Create business role in the catalog]
  G --> H[Role is available to eligible request paths]
```

Availability is still subject to current actor, policy, system and other workflow checks. The Manager selects and approves initial business roles during external onboarding and Manager-submitted internal-user requests. For an internal-user request, the Manager must be authorized and independent of the subject; self-approval is rejected. Affected System Owners independently decide system access roles for their systems; Member creation waits until all such decisions resolve. A System Owner can grant additional business roles only for systems they own.

### B05: Remove Business Role from Catalog

```mermaid
flowchart TD
  A[IGA Administrator selects existing business role] --> B[Check active governance assignments and pending governance requests]
  B --> C{Any blocking access or requests?}
  C -->|Yes| D[Reject removal; resolve them first]
  C -->|No| E[Remove role from current catalog]
  E --> F[Role is unavailable for new requests; retain historical assignment references]
```

Removal must check active assignments and pending requests within its declared scope. It does not remove existing entitlements or provide a complete inventory unless all relevant providers and grant paths are covered.

### B06: Submit Manager-Approved Business Roles During External Onboarding

```mermaid
flowchart TD
  A[Manager starts manager-linked external case] --> B[Enter identity, purpose and expiry]
  B --> C[Select existing business roles and separately select system access roles]
  C --> D{Case, roles and Manager eligibility valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Manager approves business roles at submission]
  F --> G[Issue invitation and route each system's roles to its owner or explicitly assigned Delegate for same-person conflict]
  G --> H[Owners decide independently - see system_roles.md S11]
  G --> I[External user accepts - B07]
  I --> J[Acceptance creates Guest and links actor]
  J --> K[Apply Manager-approved business roles]
  J --> L{Owner decision available for each system?}
  H --> L
  L -->|Approved| M[Apply that system's roles]
  L -->|Pending| N[Keep that system's roles pending]
  L -->|Rejected| O[Do not grant that system's roles]
  K --> P[Verify and show independent grant outcomes]
  M --> P
  N --> P
  O --> P
```

The inviter/Manager approval covers business roles only; no System Owner approval is required for those roles. System access roles are approved independently by their accountable System Owners. If the inviter/Manager is also an affected System Owner, an explicitly assigned Delegate for that system may provide the independent owner-side approval; the Delegate must differ from the inviter/Manager and External User. If no eligible Delegate is available, only that system's roles remain pending. A rejection for one system does not block approved roles for another. Both grant categories wait for invitation acceptance. The selected business roles are resolved from the server catalog, not trusted as client-supplied group lists.

### B07: Accept External Invitation

```mermaid
flowchart TD
  A[External actor opens invitation] --> B[Enter required profile details]
  B --> C{Invitation and manager-linked case valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link External User actor]
  F --> G[Apply Manager-approved business roles]
  F --> H[Apply system roles already approved by their owners]
  G --> I[Show remaining system-role decisions as independently pending]
  H --> I
```

Internal actors are automatically associated with their verified Members during [internal-user onboarding](internal_user.md#i02-request-and-create-internal-user). External actors link to their Guest when the invitation is accepted; external requests also require a current manager-linked case. Association does not grant a role.

### B11: Grant an Additional Business Role

Shared flow: [BR01: Grant Additional Business Role to an Existing User](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). Only the System Owner assigned to the role's system can initiate the grant.

### B12: Request an Additional Business Role

Shared flow: [BUR01: Request Additional Business Role](additional_business_role_request_use_case.md#bur01-request-additional-business-role). An eligible internal or external user requests a role for themselves; the requested role's System Owner or an explicitly assigned Delegate approves through BUR02. A direct System Owner grant is a separate B11 path.

### B13: System Owner Decision

Shared flow: [BUR02: Approve or Reject the Request](additional_business_role_request_use_case.md#bur02-approve-or-reject-the-request). The requester cannot approve their own request; no Manager or IGA Administrator approval follows.

### B14: Attest or Revoke Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment).

### B15: Review Campaign and Findings

Shared process flow: [AS01: Plan Campaign, Assess Assignments and Investigate Findings](assessor.md#as01-plan-campaign-assess-assignments-and-investigate-findings).

### B16: Monitor and Retry Failed Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

### B17: View Scoped Role Work

Shared user status flow: [US01: View Personal Status](user_self_service.md#us01-view-personal-status). Catalog and approver worklists remain scoped to their governance personas.

## 5. Automatic Onboarding-Case Expiry

```mermaid
flowchart TD
  A[Expiry service checks cases with an approved end date] --> B{Expiry reached?}
  B -->|No| C[Continue monitoring]
  B -->|Yes| D[Queue case expiry]
  D --> E[Remove case grant reasons and disable Guest]
  E --> F[Governance worker handles affected assignment revocations - AR04]
```

The expiry service must process accepted cases when their approved engagement expiry arrives; case state alone must not suppress access removal. Cancellation and expiry remove case grant reasons and disable the Guest, while governance-assignment revocations follow [AR04](access_review.md#ar04-process-automatic-assignment-expiry) as a separate operation. Define time-zone, grace-period, renewal, notification, and terminal-state semantics during product design. Connector coverage must disclose direct, inherited, or out-of-band access paths.

## 6. Controls and Limitations

- The backend checks the tenant and active actor, owner scope, approver independence, eligibility and current approval policy. Governance commands use an idempotency key and snapshot version; stale writes are rejected.
- Catalog definitions, system ownership and onboarding approval routing are distinct. A business role cannot be used to assign a governance persona or infer system ownership.
- Initial external and internal business roles are approved by the responsible Manager at submission. For internal-user requests, the Manager must differ from the subject; each affected System Owner independently decides system access roles, and Member creation waits until all decisions resolve. After creation, users may request additional roles for approval by the requested role's System Owner or an explicitly assigned Delegate, and the System Owner may separately grant roles for owned systems.
- A user-submitted additional-role request has one System Owner or assigned Delegate approval stage; the requester cannot approve their own request. The direct System Owner grant is a separate path. Initial business-role approval remains separate from system-role approval. The catalog must state whether a business role may bundle groups and application roles.
- Policy and system ownership are stored separately from governance transactions; concurrent external changes are not atomically serialized with governance commands. Retirement guards are scoped to the governance records described above.
- Provider provisioning, authoritative read-back, policy administration, and immutable evidence are required product capabilities. Effective-access visibility must be described according to each connector's coverage.

## 7. References

- [Target system architecture](target_system_architecture.md), [external user process](external_user.md), and [internal user process](internal_user.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), [request use case](additional_business_role_request_use_case.md), [user self-service process](user_self_service.md), and [systems and system roles process](system_roles.md)
- [Access review process](access_review.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](proposed_entra_implementation.md)
