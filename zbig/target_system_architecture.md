# zbig Target System Architecture and Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This document describes the proposed architecture and target business processes for the planned zbig application. It covers external and internal users, governance personas, business roles, systems and system roles, and the interactions between them. Technology choices and integrations remain subject to the decisions and approvals in the [blueprint](initial_blueprint.md) and [business context](initial_businesscontext.md).

The [blueprint](initial_blueprint.md) and [business context](initial_businesscontext.md) define the target capabilities. The process flows below are requirements for the planned product; detailed deployment, identity-provider, data-source, and evidence designs remain to be confirmed.

## 2. Business Context

zbig is a planned identity governance application for managing human identities and their linked accounts, granting and reviewing access, recording approval decisions, and managing assignment and revocation workflows. The proposed architecture uses a React portal, an authenticated backend API, asynchronous workers, provider connectors, Azure Table Storage for operational state, and a separate immutable evidence store. Microsoft Entra ID and other governed systems remain authoritative for their respective directory accounts and entitlements.

```mermaid
flowchart LR
  subgraph people[People and governance personas]
    ext[External user]
    int[Internal user]
    owner[System owner]
    manager[Internal user recorded as manager on the identity]
    igaAdmin[IGA Administrator]
  end
  subgraph planned[Planned zbig application]
    ui[React portal]
    api[API and workflow services]
    worker[Background workers]
    directory[Entra directory]
    store[(Azure Table Storage)]
    evidence[(Immutable evidence store)]
  end
  ext -->|Accept invitation and view assigned access| ui
  int -->|View assigned access and status| ui
  owner -->|Create Members, grant business roles, decide system roles and review access| ui
  manager -->|Start onboarding for managed people and approve business roles| ui
  igaAdmin -->|Configure, curate and retry eligible operations| ui
  ui -->|Authenticated API requests| api
  api -->|Queue and process work| worker
  api -->|Read and write identities| directory
  worker -->|Provision and read back grants| directory
  api --> store
  worker --> store
  directory --> store
  api --> evidence
  worker --> evidence
```

### Identity and Role Vocabulary

| Concept | Meaning in the target system |
| --- | --- |
| Identity | A tenant-scoped record representing one real human. It may link to that person's internal Member account, external Guest account, or both. Governance personas belong to the human identity; they are not separate people or requestable business roles. |
| External user | A human identity linked to a Guest account and to an internal manager through `managerIdentityId`. Onboarding requires an external email, a valid manager relationship and purpose. The external user authenticates through their home identity provider; invitation delivery and notification providers require deployment design. |
| Internal user | A human identity linked to a Member account. The internal user whose identity matches the subject's `managerIdentityId` may submit the request and approve initial business roles. If an existing Guest is selected, the new Member links to the same identity; the Guest is then disabled, stripped of all permissions, and verified to have zero effective access. |
| Governance persona | An identity's governance authority in zbig, such as System Owner or IGA Administrator. One human identity may hold multiple personas. Manager is a relationship, not a persona or requestable business role. |
| Business role | A valid catalog entry for one governed system, distinct from a system role. Initial roles are assigned during onboarding to the selected Member or Guest account linked to the human identity; later additions may be requested by the user for themselves and approved by a System Owner independent from the requester, or directly granted by an assigned System Owner. Business-role and system-role approval remain separate decisions. |
| System | A tenant-local enterprise application with a service-principal ID and one or more assigned System Owners. It is not the same as a business role. |
| System role | In this document, an application role defined on a system's service principal and referenced by its role value in a business-role mapping. It is distinct from a governance persona and from a group. |
| Grant reason | A case or assignment that justifies a group or application-role membership. Multiple reasons can support the same effective membership; removing one reason must preserve the others. |

```mermaid
flowchart TD
  human[Real human] --> identity[Human identity]
  identity -->|May link to| member[Member account]
  identity -->|May also link to| guest[Guest account]
  identity -->|May hold| persona[Governance personas]
  manager[Internal user recorded in managerIdentityId] -->|Approves initial business roles| case[Onboarding request]
  owner[System Owner] -->|Approves system access roles| case
  owner -->|Grants additional business roles| assignment[Business-role assignment]
  case --> assignment
  assignment -->|References| business[Valid business role / catalog entry]
  business -->|Belongs to| system[One governed system]
  system -->|Has one or more owners| owner[System owner identities]
  system -->|Identified by| sp[service principal]
  sp -->|Defines| appRole[application role / system role]
  business -->|Maps to zero or more| appRole
  business -->|Maps to groups and/or roles| group[directory group]
  assignment -->|Associated with human| identity
  assignment -->|Targets| member
  assignment -->|or| guest
  assignment -->|Grants| group
  assignment -->|May grant| appRole
```

An entry must map to at least one governed entitlement. Whether role-only mappings are permitted and how per-role ownership is represented remain catalog design decisions. Business roles do not confer system ownership or zbig governance personas. Onboarding owner approval is resolved from the assigned System Owners in the system registry. When the managing internal user is also an assigned System Owner, another assigned System Owner who is independent of the managing user and subject must decide. If no independent owner is assigned, that system's roles remain pending.

### Seeded Examples

| Business role | Governed system | group mappings | Initial catalog state |
| --- | --- | --- | --- |
| Finance analyst | Finance Suite | `grp-finance-read`, `grp-finance-reporting` | Validated |
| Payroll administrator | Payroll System | `grp-payroll-admin` | Validated |
| Vendor collaboration workspace | Vendor Workspace | `grp-vendor-workspace` | Draft |

These are illustrative examples, not a complete enterprise role model. Finance analyst and Payroll administrator are configured as mutually incompatible for governance request checks. App-role mappings can be configured against roles on the corresponding service principal; none are listed in the seeded role definitions.

## 3. Application and Deployment Architecture

```mermaid
flowchart TB
  browser[Browser: React / TypeScript / Vite]
  subgraph backend[Planned Azure Functions backend]
    routes[Authenticated API and request validation]
    auth[Identity, tenant and authorization policies]
    onboard[Onboarding and approval workflows]
    gov[Governance, catalog and system registry]
    lifecycle[Lifecycle event processing]
    worker[Durable Functions orchestrations and activities]
    provider[Provider connector adapters]
    repo[Repositories and persistence adapters]
    entra[Microsoft Entra connector]
  end
  table[(Azure Table Storage)]
  evidence[(Immutable evidence store)]
  browser -->|Authenticated API requests| routes
  routes --> auth
  routes --> onboard
  routes --> gov
  routes --> lifecycle
  worker --> onboard
  worker --> gov
  worker --> lifecycle
  onboard --> entra
  gov --> entra
  provider --> entra
  entra --> repo
  onboard --> repo
  gov --> repo
  lifecycle --> repo
  auth --> repo
  repo --> table
  api --> evidence
  worker --> evidence
```

This is the proposed initial runtime direction, subject to deployment and security approval. The API and workers own authorization, policy evaluation, durable workflow state, connector access, and evidence recording. The portal is an untrusted presentation client; user-interface checks do not grant authority. Hosting, runtime versions, storage products, worker topology, and network boundaries remain deployment-design decisions.

### Principal State

| State | Purpose |
| --- | --- |
| Identity and authorization | Tenant-scoped identities, verified sessions, governance personas, ownership and manager relationships. |
| Systems and approval policy | Enterprise applications, service principals, assigned owners, identities and approval routing. |
| Onboarding cases, operations and outbox | Case state, selected roles, approvals, queued commands, operation status and workflow events. |
| Source and directory records | Correlated identity records, invitations, groups, application roles, membership edges and authoritative-source references. |
| Lifecycle and evidence records | Durable event processing, operational outcomes and immutable, attributable evidence with approved retention. |

### Interface and Execution Notes

- APIs must expose tenant-authorized, versioned commands and snapshots with structured errors, idempotency, durable operation IDs, and bounded status retrieval.
- Onboarding, lifecycle, review and governance operations must be asynchronous where provider latency requires it, and expose pending, unknown, failed, reconciled and verified outcomes.
- Connectors must declare supported reads and writes, effective-access evidence, throttling behavior, and revocation limits. Unknown outcomes must be reconciled before retries; a successful write response alone is not verification.
- Authentication, tenant isolation, ownership, approval independence, and policy checks must be enforced server-side. The identity provider, assurance requirements, and immutable evidence controls remain subject to security and deployment design.

## 4. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a corresponding process flow in section 5. A row can include related actions performed in the same process; a governance persona is an authority associated with a human identity, not a separate human.

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig portal, administration and governance | **P02-P04, P14:** Configure systems, identities, business roles and approval routing; create roles from valid definitions or remove roles from the catalog; monitor and retry eligible operations (shared flow AR03). |
| Internal user matching subject's managerIdentityId | zbig onboarding | **P05:** Start an external-user case, choose and approve business roles, and select system access roles. |
| External user | zbig onboarding | **P06:** Accept an invitation and provide the requested profile details. |
| System owner | zbig onboarding approvals | **P07:** Independently approve or reject system access roles for an owned system. |
| Internal user matching subject's managerIdentityId | zbig internal-user onboarding | **P08:** Start an internal-user request, supply or select identity details, and approve business roles at submission. |
| Assigned System Owner independent from the managing user and subject | zbig internal-user approvals | **P08:** Independently approve or reject system access roles for owned systems. |
| System owner | zbig governance | **P09:** Grant an additional business role for an owned system to an existing internal or external user (shared flow BR01). |
| Internal user; External user | zbig governance | **P10:** Request an additional existing business role for themselves (shared flow BUR01). |
| Assigned System Owner independent from the requester | zbig governance approvals | **P11:** Approve or reject a user-submitted additional-role request for an owned system (shared flow BUR02); this is the only approval stage. |
| System owner | zbig governance | **P12:** Attest or revoke an assignment for an owned system (shared flow AR01). |
| Internal user; External user | zbig portal and API | **P15:** View their scoped identity, requests, assignments and status (shared flow US01). |
| System owner | zbig lifecycle API | **P16:** Submit lifecycle events, inspect event outcomes and retry failed events. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| Browser portal | zbig API | Authenticated requests for snapshots, configuration and commands; the API determines tenant and identity scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists tenant-scoped governance, onboarding, directory, policy, operation and attributable evidence records. |
| zbig API | Microsoft Entra and other providers | Uses capability-scoped connectors to provision, reconcile and verify approved changes. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Creates and verifies the Member after all system-role decisions resolve, links it to the selected Guest's human identity, then disables the Guest, removes all permissions and verifies zero effective access. |
| Durable workers | Workflow services and Azure Table Storage | Process queued onboarding, lifecycle and governance work; persist state and outcomes. |
| Provider connectors | Governed systems and evidence store | Process provider operations and record authoritative outcomes and evidence. |
| Governance allocation | directory | Adds or removes grant reasons and reads membership back before marking directory-backed operations verified. |
| Lifecycle event client | zbig lifecycle API | Sends authenticated lifecycle-event payloads under a defined source contract. |

No live zbig-to-Entra, zbig-to-AWS, zbig-to-ITDR or zbig-to-immutable-evidence-store connection should be inferred from these tables. External systems and real federation in the blueprint are future architecture, not current interfaces.

## 5. Process Flows

### P02: Administer Systems, Identities and Directory

```mermaid
flowchart TD
  A[IGA Administrator opens administration] --> B[Load systems, identities and directory]
  B --> C{Action}
  C -->|Create or update system| D[Specify system and one or more assigned owners]
  C -->|Manage identity| E[Create or update permitted persona and active status]
  C -->|Edit directory user| G[Update profile or account status]
  D --> H[Validate assignments and concurrency]
  E --> H
  G --> H
  H -->|Valid| I[Persist changes and attributable evidence]
  H -->|Invalid or stale| J[Reject and reload or correct]
```

### P03: Configure Business Roles and Routing

```mermaid
flowchart TD
  A[IGA Administrator opens governance configuration] --> B[Create or edit entry and approval policy]
  B --> C[Select system, groups, optional app roles and eligibility]
  C --> D[Resolve onboarding owner from the system registry]
  D --> E{Input and concurrency valid?}
  E -->|No| F[Reject; correct or reload]
  E -->|Yes| G[Persist draft configuration and versioned mappings]
  G --> H[Send entry for IGA Administrator validation - P04]
```

### P04: Validate or Retire Catalog Entry

```mermaid
flowchart TD
  A[IGA Administrator selects catalog entry] --> B{Decision}
  B -->|Validate draft| C[Check active system, owner, approvers, mappings and eligibility]
  B -->|Retire| D[Check no active assignments or pending requests]
  C --> E{Checks pass?}
  D --> E
  E -->|No| F[Reject change; resolve prerequisites]
  E -->|Yes| G[Persist validated or retired status]
```

### P05: Create External Onboarding Case

```mermaid
flowchart TD
  A[Internal user recorded in managerIdentityId starts case] --> B[Enter external identity and purpose]
  B --> C[Select existing business roles and separate system access roles]
  C --> D{Server validates case, scope and roles?}
  D -->|No| E[Reject or correct case]
  D -->|Yes| F[Managing internal user approves business roles at submission]
  F --> G{Invitation operation succeeds?}
  G -->|No| N[Record failure; correct or retry]
  G -->|Yes| H[Issue invitation and route system roles to assigned owners for independent decisions - P07]
  H --> I[Each assigned owner decides independently]
  H --> J[External user accepts - P06]
  J --> K[Create Guest and link identity]
  K --> L[Apply managing user's approved business roles]
  K --> M[Apply each approved system's roles independently]
  I --> M
  L --> O[Show case and access state]
  M --> O
  O -->|Explicit cancellation| P[Remove case grant reasons and disable Guest]
```

The internal user whose identity is recorded in the subject's `managerIdentityId` approves business roles at submission; no separate Manager task is created. A business-role-only invitation needs no owner stage. System-role decisions are independent per system: one owner's rejection does not block grants for another system. An assigned System Owner who is also the managing user or subject cannot approve that system's request; another assigned System Owner independent from both must decide. If none is assigned, only that system's roles remain pending. Case-grant removal and governance-assignment revocation are separate operations, and provider verification is limited to declared connector coverage.

### P06: Accept External Invitation

```mermaid
flowchart TD
  A[External identity opens invitation] --> B[Enter required profile information]
  B --> C{Invitation and identity manager relationship valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link External User identity]
  F --> G[Apply managing user's approved business roles]
  F --> H{System Owner decision for each system?}
  H -->|Approved| I[Apply and verify that system's roles]
  H -->|Pending| J[Keep that system's roles pending]
  H -->|Rejected| K[Do not grant that system's roles]
  G --> L[Show scoped access and operation status]
  I --> L
  J --> L
  K --> L
```

### P07: Decide External Onboarding Approvals

```mermaid
flowchart TD
  A[Assigned System Owner receives the system request] --> B[Recheck assignment, independence, policy and case]
  B --> C{Valid?}
  C -->|No| D[Reject stale or invalid decision]
  C -->|Yes| E{Decision for this system}
  E -->|Reject| F[Reject only this system's roles]
  E -->|Approve| G[Approve only this system's roles]
  F --> H[Other systems continue independently]
  G --> I{Invitation accepted?}
  I -->|No| J[Wait for acceptance - P06]
  I -->|Yes| K[Fulfill and verify this system's roles]
  J --> K
```

Approver eligibility, independence, policy and case state are checked server-side. A selection spanning systems creates one decision per distinct system, and each assigned System Owner can approve or reject only that system's roles. The owner-side approver must differ from the managing internal user and the external-user subject. Any assigned owner who is also the managing user or subject is ineligible for that case; another assigned owner independent from both must decide. If no independent owner is assigned, that system's roles remain pending.

### P08: Request and Create Internal User

```mermaid
flowchart TD
  A[Internal user whose identity matches managerIdentityId starts the request] --> B{Existing External User for this person?}
  B -->|Yes| C[Select Guest from search; copy all available person details]
  B -->|No| D[Enter name, surname, telephone number and external email]
  C --> E[Select location, account status, business roles and system access roles]
  D --> E
  E --> F{Identity valid, manager relationship matches and requester differs from subject, roles and uniqueness valid?}
  F -->|No| G[Reject or correct request]
  F -->|Yes| H[Managing internal user approves business roles at submission]
  H --> I[Route system access roles to each System Owner]
  I --> J[Assigned System Owners decide independently]
  J --> K{All system-role decisions resolved?}
  K -->|No| L[Keep request pending; do not create Member]
  L --> J
  K -->|Yes| M[Create Member with baseline groups and approved roles; omit rejected system roles]
  M --> N{Member creation and Entra read-back verified?}
  N -->|No| O[Record failure; leave selected Guest unchanged]
  N -->|Yes| U[Link Member to the request's human identity]
  U --> V{Identity link valid and unique?}
  V -->|Yes| P{Was an existing Guest selected?}
  V -->|No or unknown| W[Keep identity link unresolved for reconciliation]
  W --> P
  P -->|No| Q[Record identity and cleanup outcomes]
  P -->|Yes| R[Disable Guest, revoke sessions, remove every permission, and read back]
  R --> S{Guest disabled with zero effective permissions?}
  S -->|Yes| Q
  S -->|No or unknown| T[Keep cleanup visible for reconciliation or retry]
  T --> Q
  Q --> X{Identity link and required Guest cleanup verified?}
  X -->|Yes| Y[Record completed request]
  X -->|No| Z[Keep request open for association reconciliation]
```

The initiating internal user must match the subject's `managerIdentityId`; self-approval is rejected. That user approves business roles at submission. Each affected assigned System Owner independently approves or rejects only system access roles for their system; approvers must be independent of the managing user and internal-user subject. If the managing user is an assigned System Owner, another assigned System Owner who is independent from both must decide; without one, the decision remains pending. A rejection affects only that system's roles. P08 waits until all system-role decisions resolve before Member creation; no invitation or acceptance step applies. The selected Guest remains unchanged if Member creation or read-back fails. After successful verification, link both accounts to the same human identity, disable the Guest, revoke supported sessions and tokens, remove its case and all direct, inherited, group-based and application-role permissions, and verify zero effective access. Do not preserve permissions based on another grant reason. Unsupported or unknown cleanup paths prevent completion and remain visible for reconciliation. Manual entry does not automatically match or retire a Guest by email. After creation, internal users may request additional roles under P10/P11 for approval by an assigned System Owner independent from the requester, or receive a separate System Owner grant through P09. Ordinary external onboarding remains a separate invitation flow.

The Member account links to the request's human identity after verification. When a Guest was selected, the Guest and Member link to the same identity; they remain separate directory accounts. The Guest cleanup and identity link must both be verified before P08 is complete.

### P09: Grant Additional Business Role

Shared flow: [BR01: Grant Additional Business Role to an Existing User](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). Only the System Owner assigned to the role's system can initiate the grant. External targets must be linked to an accepted, current onboarding case. System access roles are not business roles and follow P07 when selected during onboarding.

### P10: Request Additional Business Role

Shared flow: [BUR01: Request Additional Business Role](additional_business_role_request_use_case.md#bur01-request-additional-business-role). An internal or external user can request an existing business role for themselves. External requests require an accepted onboarding case.

### P11: System Owner Decision for Additional Business Role

Shared flow: [BUR02: Approve or Reject the Request](additional_business_role_request_use_case.md#bur02-approve-or-reject-the-request), implemented for the owner persona as SO07. The requester cannot approve their own request; no separate manager-relationship or IGA Administrator approval follows.

### P12: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid grant reasons are preserved; the system does not model direct, inherited or out-of-band access.

### P14: Retry Failed Operation

Shared process flow: [AR03: Monitor and Retry Failed Operation](access_review.md#ar03-monitor-and-retry-failed-operation).

### P15: View Work and Status

User status flow: [US01: View Personal Status](user_self_service.md#us01-view-personal-status). This flow is shared by internal and external users; governance worklists remain scoped to their assigned personas.

Directory and audit visibility depend on authorization. The owner governance audit view contains the identity's own command receipts, not a complete tenant audit.

### P16: Submit and Process Lifecycle Events

```mermaid
flowchart TD
  A[System owner submits lifecycle event] --> B[Validate and accept or deduplicate event]
  B --> C{Event indicates active employment?}
  C -->|Yes| D[Provision identity and verify source version and enabled state]
  C -->|Leave or inactive| E[Remove memberships, disable identity and verify]
  D --> F{Processing outcome}
  E --> F
  F -->|Success| G[Record event outcome]
  F -->|Failed| H[System owner inspects and may retry]
  H --> C
```

Lifecycle-event contracts must define authentication, schemas, payload limits, source authority, versioning, duplicate handling, and exception routing. Hybrid provisioning and Cloud Sync requirements depend on the deployment. These processes require approved joiner-mover-leaver policies, connector coverage, and recovery procedures before implementation.

## 6. Target Requirements and Open Decisions

- **Authentication and authorization:** integrate an approved identity provider and enforce tenant-scoped RBAC/ABAC, ownership, approval independence, and policy checks on every backend command. Identity assurance, MFA requirements, break-glass access, and independent-approval rules require security approval.
- **Catalog and SoD:** maintain versioned system, entitlement, business-role, and policy definitions. Separate business-role approval from system-role approval. Define detective and preventive SoD modes, exceptions, conflict serialization, and role-only mapping policy before implementation.
- **Provisioning:** use capability-scoped provider adapters and durable, idempotent operations. Reconcile unknown outcomes before retry and require authoritative read-back or provider evidence before reporting verification. Direct, inherited, and out-of-band access coverage depends on each connector and must be disclosed.
- **External lifecycle:** provision an External User after the required acceptance and approval conditions; independently process decisions for each affected system. Define invitation delivery, cancellation, notification, and recovery semantics with the identity-provider design.
- **Reviews and evidence:** distinguish decisions from fulfillment and verification. Store immutable, attributable evidence separately from operational state, with approved retention and export controls. Define assignment scope and effective-access coverage for each connector.
- **Scale and recovery:** approve capacity limits, SLOs, RPO/RTO, retention, backup/restore, disaster recovery, and failure handling before production deployment.

## 7. Planning References

- [Target blueprint](initial_blueprint.md) and [business context](initial_businesscontext.md)
- [Access review process](access_review.md): owner attestation, user status and assignment revocation flows.
- [External user use case](initial_onboarding_use_case.md): business identity distinctions and intended process.
