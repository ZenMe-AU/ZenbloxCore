# zbig System Architecture and Process Document

## 1. Purpose and Scope

This document describes the architecture and business processes of the **current local zbig prototype**, based on the implementation and local runbook. It covers external and internal users, governance personas, business roles, systems and system roles, and the interactions between them. The diagrams describe the simulation, not a production deployment.

The [blueprint](initial_blueprint.md) and [business context](initial_businesscontext.md) describe initial proposed capabilities. Mock sign-in and actor selection are not production authentication. Imports and lifecycle endpoints are available for fixtures; import controls are hidden in the current UI. The Assessor is available through the fixture API but not the UI actor selector.

## 2. Business Context

zbig is an identity governance prototype for creating simulated identities, requesting and reviewing access, recording approval decisions, and exercising assignment and revocation workflows. People interact with a React portal; a local API and workers enforce the simulation's rules and store state in Azurite Table Storage. A mock directory represents users, groups, enterprise applications, app roles, and invitations.

```mermaid
flowchart LR
  subgraph people[People and governance personas]
    ext[External user]
    int[Internal user]
    owner[System owner]
    manager[Manager]
    resource[Resource owner or delegate]
    ciso[CISO delegate]
    admin[Administrator]
    assessor[Assessor - API fixture]
    operator[IGA operator]
  end
  subgraph local[Local zbig prototype]
    ui[React portal]
    api[API and workflow services]
    worker[Background workers]
    directory[Mock Entra directory]
    store[(Azurite Table Storage)]
  end
  ext -->|Accept invitation and request access| ui
  int -->|Request access| ui
  owner -->|Onboard, review and manage assigned systems| ui
  manager -->|Decide onboarding approvals| ui
  resource -->|Decide assigned approvals| ui
  ciso -->|Independent decisions and catalog validation| ui
  admin -->|Configure tenant, systems and actors| ui
  operator -->|Monitor and retry operations| ui
  assessor -->|Campaign and finding commands| api
  ui -->|Local HTTP and session cookie| api
  api -->|Queue and process work| worker
  api -->|Read and write simulated identities| directory
  worker -->|Provision and read back mock grants| directory
  api --> store
  worker --> store
  directory --> store
```

### Identity and Role Vocabulary

| Concept | Meaning in the current system |
| --- | --- |
| External user | A sponsored person represented by a mock Guest. Onboarding requires an external email, sponsor, purpose and expiry. Acceptance is simulated; no home identity provider or email delivery is contacted. |
| Internal user | A person represented by a separate mock Member, created from a synthetic HR/Entra record with baseline groups. Creating a Member does not automatically convert, link or retire a Guest. |
| Governance persona | An actor's simulated authority in zbig, such as System owner, Manager or CISO delegate. It is not a requestable business role. A person may be represented by different actors/personas. |
| Business role | A requestable catalog entry representing a bundle of group aliases and optionally application-role values for one governed system. It has eligibility, status, duration and mapping version. |
| System | A tenant-local mock enterprise application with a service-principal ID, one accountable System owner and optional explicitly assigned delegates. It is not the same as a business role. |
| System role | In this document, an application role defined on a system's mock service principal and referenced by its role value in a business-role mapping. It is distinct from a governance persona and from a group. |
| Grant reason | A case or assignment that justifies a mock group or application-role membership. Multiple reasons can support the same effective membership; removing one reason must preserve the others. |

```mermaid
flowchart TD
  human[External or internal person] --> actor[Simulated actor and governance persona]
  human --> identity[Mock Guest or Member identity]
  actor -->|Submits or approves| request[Onboarding or governance request]
  request -->|Selects| business[Validated business role / catalog entry]
  business -->|Belongs to| system[One governed system]
  system -->|Has one accountable owner| owner[System owner actor]
  system -->|May have explicit| delegates[Resource-owner delegates]
  system -->|Identified by| sp[Mock service principal]
  sp -->|Defines| appRole[Mock application role / system role]
  business -->|Maps to zero or more| appRole
  business -->|Maps to groups and/or roles| group[Mock directory group]
  request -->|After required approvals| reason[Grant reason]
  reason -->|Supports membership| identity
  reason -->|References| group
  reason -->|References| appRole
```

An entry maps to at least one group or app role. The current administrator configuration schema requires at least one group; the underlying model and validation also recognize app roles. Business roles do not confer system ownership or zbig governance personas. System owner and resource-owner assignments are separate configuration: onboarding uses per-role resource approval policy, while self-service first-stage ownership uses the system registry.

### Seeded Examples

| Business role | Governed system | Mock group mappings | Initial catalog state |
| --- | --- | --- | --- |
| Finance analyst | Finance Suite | `grp-finance-read`, `grp-finance-reporting` | Validated |
| Payroll administrator | Payroll System | `grp-payroll-admin` | Validated |
| Vendor collaboration workspace | Vendor Workspace | `grp-vendor-workspace` | Draft |

These are synthetic fixtures, not a complete enterprise role model. Finance analyst and Payroll administrator are configured as mutually incompatible for governance request checks. App-role mappings can be configured against roles on the corresponding mock service principal; none are listed in the seeded role definitions.

## 3. Application and Deployment Architecture

```mermaid
flowchart TB
  browser[Browser: React / TypeScript / Vite]
  subgraph backend[Local Node.js backend]
    routes[Express routes and local request middleware]
    auth[Session, actor and tenant authorization]
    onboard[Onboarding and approval workflows]
    gov[Governance, catalog and system registry]
    lifecycle[Lifecycle event processing]
    worker[API background workflow loop]
    provider[Separate mock provider worker]
    repo[Repositories and Table adapter]
    mock[Mock Graph / Entra implementation]
  end
  table[(Azurite Table service)]
  browser -->|HTTP via Vite proxy; HttpOnly session cookie| routes
  routes --> auth
  routes --> onboard
  routes --> gov
  routes --> lifecycle
  worker --> onboard
  worker --> gov
  worker --> lifecycle
  onboard --> mock
  gov --> mock
  provider --> mock
  mock --> repo
  onboard --> repo
  gov --> repo
  lifecycle --> repo
  auth --> repo
  repo --> table
```

The local API binds to loopback; the runbook starts Azurite, the API and a separate provider worker. The API also runs a background loop for case operations, lifecycle events, mock directory processing and governance allocations. The UI is a presentation client: checks in the UI do not grant backend authority. Existing flat backend modules and imports from UI logic are legacy exceptions to the newer layer boundaries; they are not evidence of a complete layered migration.

### Principal State

| State | Purpose |
| --- | --- |
| Sessions and actors | Tenant, selected fixture persona and person, session setup, actor status and identity binding. |
| Systems and approval policy | Mock enterprise applications, service principals, ownership/delegates, actors and approval routing. |
| Onboarding cases, operations and outbox | Case state, selected roles, approvals, queued commands, operation status and workflow events. |
| Governance resources | Catalog entries, requests, assignments, campaigns, findings, provider operations, command receipts and control version. |
| Mock directory and HR records | Synthetic Guests and Members, invitations, groups, application roles, membership edges and imported records. |
| Lifecycle events and audit records | Fixture event processing and mutable local operational/audit records, not an immutable evidence store. |

### Interface and Execution Notes

- The portal reads `/api/v1/session`, `/api/v1/onboarding`, `/api/v1/systems` and `/api/v1/governance`; it submits commands through the corresponding API endpoints. Administrative, import, mock Graph and lifecycle routes are separate surfaces.
- Onboarding commands return an operation ID and are processed asynchronously. Governance commands require an idempotency key and the last snapshot's version; an ETag-backed tenant control detects competing changes. Provider work records pending, running, unknown, failed and verified outcomes.
- The mock provider writes group and application-role grant reasons, then performs read-back. Unknown outcomes are reconciled before retry; simulated fault modes include throttling, delays, partial writes and failed read-back. This does not establish equivalent behavior or effective-access visibility in real Microsoft Graph.
- The system uses tenant-scoped actor checks and ownership checks in the simulation. The actor selector is not a real identity proof, and local mutable records are not tamper-proof audit evidence.

## 4. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a corresponding process flow in section 5. A row can include related actions performed in the same process; a simulated actor is not necessarily a separate human.

| User | System | Description |
| --- | --- | --- |
| Local user / Administrator | zbig portal and API | **P01:** Sign in to the local demo, initialize a simulated tenant and Administrator, or reset the active demo tenant. |
| Administrator | zbig system registry and directory | **P02:** Create or update mock systems and managed actors, assign owners/delegates, bind actors to mock identities, and administer directory users. |
| Administrator | zbig governance configuration | **P03:** Configure business-role entries, mappings, eligibility, durations and approval routing. |
| CISO delegate | zbig catalog | **P04:** Validate a draft business role or retire an eligible entry. |
| System owner | zbig onboarding | **P05:** Create a sponsored external-user case, choose eligible roles, and cancel a case when required. |
| External user | zbig onboarding | **P06:** Accept a mock invitation and provide the requested profile details. |
| Manager; Resource owner or delegate | zbig onboarding approvals | **P07:** Approve or reject assigned external-user onboarding tasks. |
| System owner | zbig onboarding and mock directory | **P08:** Create an internal Member independently from a synthetic source record and verify baseline access. |
| External user; Internal user | zbig governance | **P09:** Request a validated business role for the bound mock identity, providing justification and applicable sponsorship details. |
| System owner; assigned Resource owner or delegate | zbig governance | **P10:** Decide a first-stage access request or refer it to an eligible system delegate. |
| CISO delegate | zbig governance | **P11:** Make or refer the independent second-stage decision on a self-service request. |
| System owner | zbig governance | **P12:** Attest or revoke an assignment for an owned system. |
| Assessor, fixture API only | zbig governance | **P13:** Plan a review campaign, certify or flag assignments, and investigate findings. |
| IGA operator | zbig governance | **P14:** Monitor governance operations and retry an eligible failed operation. |
| Applicable simulated actor | zbig portal and API | **P15:** View scoped cases, assignments, worklists, status and available directory or audit views. |
| System owner | zbig import and lifecycle API | **P16:** Submit synthetic CSV/SCIM records or lifecycle events, inspect events and retry failed events. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| Browser portal | zbig API | Local HTTP requests for sessions, snapshots, configuration and commands; the API determines actor and tenant scope. |
| zbig API | Azurite Table Storage | Reads and persists session, governance, onboarding, directory, policy and operational records through repositories. |
| zbig API | Mock Entra / Graph | Creates and reads synthetic identities, invitations, groups, app roles and memberships; mock Graph-shaped routes are local. |
| API background loop | Workflow services and Azurite | Processes queued onboarding operations, lifecycle events, expiry and governance allocation work; persists state and outcomes. |
| Mock provider worker | Mock directory and Azurite | Processes simulated provider provisioning and synchronization work against shared local state. |
| Governance allocation | Mock directory | Adds or removes grant reasons and reads mock membership back before marking directory-backed operations verified. |
| Fixture import client | Import/lifecycle API | Sends synthetic CSV or SCIM-shaped data or lifecycle event payloads; this is not an authenticated live HR feed. |

No live zbig-to-Entra, zbig-to-AWS, zbig-to-ITDR or zbig-to-immutable-evidence-store connection should be inferred from these tables. External systems and real federation in the blueprint are future architecture, not current interfaces.

## 5. Process Flows

### P01: Demo Session and Reset

```mermaid
flowchart TD
  A[Open portal] --> B[Submit local demo credentials]
  B --> C{Valid fixture credentials?}
  C -->|No| D[Reject sign-in]
  C -->|Yes| E[Create or restore local session]
  E --> F[Initialize simulated tenant and Administrator if needed]
  F --> G[Select simulated actor and use portal]
  G --> H{Administrator confirms reset?}
  H -->|No| G
  H -->|Yes| I[Delete active demo tenant records and invalidate other sessions]
  I --> J[Return current browser to mock sign-in]
```

Reset is local demo-data deletion, not an Azurite account reset or a production recovery procedure.

### P02: Administer Systems, Actors and Directory

```mermaid
flowchart TD
  A[Administrator opens administration] --> B[Load systems, actors and directory]
  B --> C{Action}
  C -->|Create or update system| D[Specify system, active owner and explicit delegates]
  C -->|Manage actor| E[Create or update permitted persona and active status]
  C -->|Bind identity| F[Bind eligible actor to mock directory user]
  C -->|Edit directory user| G[Update mock profile or account status]
  D --> H[Validate assignments and concurrency]
  E --> H
  F --> H
  G --> H
  H -->|Valid| I[Persist changes and applicable local audit]
  H -->|Invalid or stale| J[Reject and reload or correct]
```

### P03: Configure Business Roles and Routing

```mermaid
flowchart TD
  A[Administrator opens governance configuration] --> B[Create or edit entry and approval policy]
  B --> C[Select system, groups, optional app roles, eligibility and durations]
  C --> D[Configure resource approvers and routing]
  D --> E{Input and concurrency valid?}
  E -->|No| F[Reject; correct or reload]
  E -->|Yes| G[Persist draft configuration and versioned mappings]
  G --> H[Send entry for CISO validation - P04]
```

### P04: Validate or Retire Catalog Entry

```mermaid
flowchart TD
  A[CISO delegate selects catalog entry] --> B{Decision}
  B -->|Validate draft| C[Check active system, owner, approvers, mappings and eligibility]
  B -->|Retire| D[Check no active assignments or pending requests]
  C --> E{Checks pass?}
  D --> E
  E -->|No| F[Reject change; resolve prerequisites]
  E -->|Yes| G[Persist validated or retired status]
```

### P05: Sponsor External Onboarding

```mermaid
flowchart TD
  A[System owner creates case] --> B[Enter external identity, sponsor, purpose and expiry]
  B --> C[Select eligible validated business roles]
  C --> D{Server validates case, scope and roles?}
  D -->|No| E[Reject or correct case]
  D -->|Yes| F[Queue invitation operation]
  F --> G[Create mock Guest and invitation]
  G --> H[Create approval tasks - P07]
  G --> I[External user accepts - P06]
  H --> J[Wait for acceptance and required approvals]
  I --> J
  J --> K[Assign approved mock grants and verify read-back]
  K --> L[Show case and access state]
  F -->|Failure| M[Record failure; correct or retry]
  L -->|Cancellation or explicit expiry command| N[Remove case grant reasons and disable mock Guest]
```

Acceptance and approval may occur in either order. The scheduled worker processes expired onboarding cases asynchronously only while they are not in the `active` phase; active cases are skipped. An authorized System owner can submit the `expire` onboarding command through the API, or cancel the case, to remove its grant reasons and disable the mock Guest. Governance assignment expiry is processed separately. None of these paths represents a live external-provider guarantee.

### P06: Accept External Invitation

```mermaid
flowchart TD
  A[External actor opens assigned case] --> B[Enter required profile information]
  B --> C{Invitation and sponsorship valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Queue acceptance and redeem mock invitation]
  E --> F{Approvals already complete?}
  F -->|No| G[Wait for P07]
  F -->|Yes| H[Assign approved mock grants and read back]
  G --> H
  H --> I[Show resulting access or pending failure]
```

### P07: Decide External Onboarding Approvals

```mermaid
flowchart TD
  A[Manager receives assigned task] --> B{Manager decision}
  B -->|Reject| C[Record rejection; do not grant roles]
  B -->|Approve| D[Route to independent resource owners or delegates]
  D --> E{All required decisions approve?}
  E -->|No, rejected| C
  E -->|Pending| F[Keep request open]
  E -->|Yes| G[Record approval; wait for invitation acceptance]
  G --> H[Queue fulfillment and verify mock grants]
```

Approver eligibility, independence, policy and case state are checked server-side. A selection spanning systems may require more than one resource-owner decision.

### P08: Create Internal User

```mermaid
flowchart TD
  A[System owner selects internal-user creation] --> B[Select synthetic source record and account settings]
  B --> C[Submit record ID and version]
  C --> D{Source record still valid and current?}
  D -->|No| E[Reject and refresh]
  D -->|Yes| F[Create separate mock Member]
  F --> G[Apply configured baseline groups and verify]
  G --> H[Show identity and operation outcome]
```

This process does not automatically convert or link an existing external Guest.

### P09: Request Business Access

```mermaid
flowchart TD
  A[External or internal actor selects validated role] --> B[Enter justification and duration]
  B --> C[External actor supplies sponsor and engagement expiry]
  B --> D[Internal actor omits sponsorship]
  C --> E[Check bound active identity, case sponsorship and expiry]
  D --> E
  E --> F[Check eligibility, policy, duplicate access and SoD]
  F -->|Rejected| G[Return actionable error]
  F -->|Valid| H[Persist request, mapping and policy versions]
  H --> I[Route to system owner - P10]
```

External sponsorship must match the linked accepted onboarding case, and the requested engagement cannot exceed that case's expiry. Access expiry is bounded by the requested duration and, for external users, the engagement end.

### P10: System Owner First-Stage Decision

```mermaid
flowchart TD
  A[Owner opens assigned request] --> B[Recheck ownership, independence, mapping, policy, expiry and SoD]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejected request]
  D -->|Refer| F[Assign eligible explicit system delegate with reason]
  F --> B
  D -->|Approve| G[Record owner approval and route to CISO delegate - P11]
```

### P11: Independent Decision and Fulfillment

```mermaid
flowchart TD
  A[Assigned CISO delegate opens owner-approved request] --> B[Recheck independent actor, current owner, policy, mapping, expiry and SoD]
  B -->|Invalid| C[Reject command; resolve changed conditions]
  B -->|Valid| D{Decision}
  D -->|Reject| E[Record rejection]
  D -->|Refer| F[Route with reason to another eligible CISO delegate]
  F --> B
  D -->|Approve| G[Persist fulfillment operation]
  G --> H[Worker writes mock group and app-role grant reasons]
  H --> I{Read-back confirms grants?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Keep failure or unknown outcome for reconciliation and retry - P14]
```

### P12: Attest or Revoke an Assignment

```mermaid
flowchart TD
  A[System owner selects assignment] --> B[Check active assignment and owned system]
  B --> C{Action}
  C -->|Attest| D[Record attestation]
  C -->|Revoke| E[Create revocation operation]
  E --> F{Directory-backed assignment?}
  F -->|Yes| G[Remove this assignment's grant reasons and read back]
  G -->|Verified| H[Mark revoked and verified]
  G -->|Failed or unknown| I[Keep operation open for reconciliation or retry - P14]
  F -->|No, fixture-only| J[Record simulated revocation]
```

Other valid grant reasons are preserved; the mock does not model direct, inherited or out-of-band access.

### P13: Review Campaign and Findings

```mermaid
flowchart TD
  A[Assessor uses fixture API to plan campaign] --> B[Snapshot active assignments]
  B --> C{Outstanding reviewer workload within 50?}
  C -->|No| D[Reject campaign]
  C -->|Yes| E[Assessor reviews assigned items]
  E --> F{Decision}
  F -->|Certify| G[Record certified decision]
  F -->|Flag| H[Create open finding]
  H --> I{Investigate finding}
  I -->|Resolve| J[Record resolved finding]
  I -->|Revoke| K[Create revocation operation]
  K --> L[Process mock removal or simulated fixture outcome - P12]
```

### P14: Retry Failed Operation

```mermaid
flowchart TD
  A[IGA operator inspects operation] --> B{Failed and retryable?}
  B -->|No| C[Reject retry or continue monitoring]
  B -->|Yes| D[Recheck applicable assignment or request, policy and retry limit]
  D -->|Invalid| E[Reject retry; resolve prerequisites]
  D -->|Valid| F[Requeue operation]
  F --> G[Worker reconciles and retries mock provider work]
  G --> H{Verified?}
  H -->|Yes| I[Record verified outcome]
  H -->|No| J[Retain failed, pending or unknown outcome]
```

### P15: View Work and Status

```mermaid
flowchart TD
  A[Actor opens portal or worklist] --> B[API resolves tenant, actor and persona]
  B --> C[Load role- and ownership-scoped snapshot]
  C --> D[Display available cases, requests, assignments and operations]
  D --> E[Refresh after actions or background processing]
  E --> B
```

Directory and audit visibility depend on authorization. The owner governance audit view contains the actor's own command receipts, not a complete tenant audit.

### P16: Import Fixtures and Process Lifecycle Events

```mermaid
flowchart TD
  A[System owner submits fixture import or event] --> B{Input type}
  B -->|CSV or SCIM import| C[Validate size, records, source versions and references]
  C -->|Invalid| D[Reject input]
  C -->|Valid| E[Persist synthetic records or create mock users]
  B -->|Lifecycle event| F[Validate and accept or deduplicate event]
  F --> G{Event indicates active employment?}
  G -->|Yes| K[Provision mock identity and verify source version and enabled state]
  G -->|Leave or inactive| L[Remove mock memberships, disable identity and verify]
  K --> H{Processing outcome}
  L --> H
  H -->|Success| I[Record event outcome]
  H -->|Failed| J[System owner inspects and may retry]
  J --> G
```

The import endpoints have distinct contracts; the HR-record import accepts 1-50 records up to 32 KB and is not a live HR integration. The lifecycle worker also supports a simulated hybrid provisioning and Cloud Sync path, outside the current UI conversion flow. These fixture event paths are not a complete production joiner-mover-leaver service.

## 6. Controls, Limitations and Production Gaps

| Area | Current behavior | Important limitation |
| --- | --- | --- |
| Authentication | Local demo credentials, HttpOnly fixture session and simulated actor selection. | No real Entra/OIDC authentication, federation or MFA. |
| Authorization | Backend checks tenant, active actor/persona, system ownership, approver independence and applicable policy. | Fixture identities are selectable; this is not production identity assurance. Policy and system ownership are in separate tables from governance transactions, so concurrent external updates are not atomically serialized with commands. |
| Catalog and SoD | Validated entries, explicit system and mock group/app-role mappings, seeded incompatibilities and repeated request/approval/retry checks. | Not a complete enterprise SoD engine or a live entitlement inventory. |
| Provisioning | Durable local operations, grant reasons, mock read-back, failure scenarios and bounded retries. | No real Graph or target-system provisioning; no direct, inherited or out-of-band access model. A fixture-only revocation is simulated, not provider-verified. |
| External expiry | Validates sponsorship; scheduled case expiry applies only before the case reaches `active`. An authorized System owner can explicitly expire or cancel an active case. | Active cases are not automatically cleaned up at their expiry date; this does not establish real-time enforcement at an external identity provider. |
| Audit and evidence | Mutable Table records and command receipts record local activity. | No immutable evidence store; owner audit is scoped and incomplete. |
| Review and lifecycle | Fixture campaigns, findings, lifecycle events and synthetic imports are implemented. | Assessor is not exposed in the UI; production campaigns, real source authentication and comprehensive lifecycle integrations remain target work. |
| Scale and recovery | Optimistic concurrency and bounded local transactions support simulation. | Governance fails closed at 1,000 rows per tenant, including retained receipts; reset has transaction limits and onboarding/governance reset is not atomic. Production objectives, retention and recovery are not established. |

## 7. Source References

- [Local backend runbook](backend/README.md): startup, simulation, verification and operational limitations.
- [Business context](initial_businesscontext.md) and [target blueprint](initial_blueprint.md): intended wider architecture and external services.
- [External user use case](initial_onboarding_use_case.md): business identity distinctions and intended process.
- [API composition and worker loop](backend/src/server.ts), [onboarding routes](backend/src/api/onboarding.ts), and [lifecycle routes](backend/src/api/lifecycle.ts).
- [Onboarding catalog](backend/src/onboarding.ts), [case transitions](backend/src/workflows/transition.ts), [system registry](backend/src/systems.ts), and [governance service](backend/src/governance.ts).
- [Persona definitions](backend/src/domain/personas.ts) and [business role model](ui/src/logic/onboarding.ts).