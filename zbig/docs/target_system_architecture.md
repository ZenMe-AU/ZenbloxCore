# zbig Target System Architecture and Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

The process flows below are requirements for the planned product. Runtime deployment, identity-provider, data-source, and evidence designs remain to be confirmed.

## 2. Business Context

zbig is a planned identity governance application for managing human identities and their linked accounts, granting and reviewing access, recording approval decisions, and managing assignment and revocation workflows. The proposed architecture uses a React portal, an authenticated backend API, asynchronous workers, provider connectors, Azure Table Storage for operational state, and a separate immutable evidence store. Microsoft Entra ID and other governed systems remain authoritative for their respective directory accounts and entitlements.

```mermaid
flowchart LR
  subgraph people[People and governance personas]
    ext[External user]
    int[Internal user]
    manager[Manager (internal identity)]
    owner[System owner]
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
  ext -->|Accept invitation, request manager change and view assigned access| ui
  int -->|Request manager change and view assigned access and status| ui
  manager -->|Approve proposed manager changes and provide required review attestation| ui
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
| External user | A human identity linked to an External User account. The external user authenticates through their home identity provider; invitation delivery and notification providers require deployment design. |
| Manager relationship | A human identity may have a `managerIdentityId`. When onboarding creates a new subject identity, it initially links to the authenticated submitting internal user's identity; this does not gate onboarding. Existing identity relationships are not implicitly replaced. A self-requested change requires approval by the proposed, active, same-tenant internal Manager (M03). Manager attestation is required only when specified by an access review and must come from the current Manager (M05/AR02). |
| Grant reason | A case or assignment that justifies a group or application-role membership. Multiple reasons can support the same effective membership; removing one reason must preserve the others. |

```mermaid
flowchart TD
  human[Real human] --> identity[Human identity]
  identity -->|May link to| member[Member account]
  identity -->|May also link to| externalUser[External User account]
  identity -->|May hold| persona[Governance personas]
  owner[System Owner] -->|Approves system access roles| case
  case --> assignment
  system -->|Has one or more owners| owner[System owner identities]
  system -->|Identified by| sp[service principal]
  sp -->|Defines| appRole[application role / system role]
  assignment -->|Associated with human| identity
  assignment -->|Targets| member
  assignment -->|or| externalUser
  assignment -->|Grants| group
  assignment -->|May grant| appRole
```

### Seeded Examples

| System role | Governed system | Mapped groups | Status |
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
  repo --> evidence
  worker --> evidence
```

This is the proposed initial runtime direction, subject to deployment and security approval. The API and workers own authorization, policy evaluation, durable workflow state, connector access, and evidence recording. The portal is an untrusted presentation client; user-interface checks do not grant authority. Hosting, runtime versions, storage products, worker topology, and network boundaries remain deployment-design decisions.

### Principal State

| State | Purpose |
| --- | --- |
| Identity and authorization | Tenant-scoped identities, verified sessions, governance personas and ownership, manager relationships and versions, and pending manager-change requests. |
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
| External user | zbig onboarding | **P06:** Accept an invitation and provide the requested profile details. |
| System owner | zbig onboarding approvals | **P07:** Independently approve or reject system access roles for an owned system. |
| Assigned System Owner independent from the submitting user and subject | zbig internal-user approvals | **P08:** Independently approve or reject system access roles for owned systems. |
| System owner | zbig governance | **P12:** Attest or revoke an assignment for an owned system (shared flow AR01). |
| Internal user; External user | zbig portal and API | **P15:** View their scoped identity, requests, assignments and status (shared flow US01). |
| System owner | zbig lifecycle API | **P16:** Submit lifecycle events, inspect event outcomes and retry failed events. |
| Internal or external identity; proposed Manager | zbig identity governance | **P17:** Request a manager relationship change and route it to the proposed Manager for approval (shared process M03). |
| Manager (current active internal identity matching `managerIdentityId`) | zbig access review | **P18:** Provide a separate manager attestation when required by the review (shared process M05/AR02). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| Browser portal | zbig API | Authenticated requests for snapshots, configuration and commands; the API determines tenant and identity scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists tenant-scoped governance, onboarding, directory, policy, operation and attributable evidence records. |
| zbig API | Microsoft Entra and other providers | Uses capability-scoped connectors to provision, reconcile and verify approved changes. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Creates and verifies the Member after all system-role decisions resolve, then invokes the [post-provisioning process](external_user_retirement.md) for identity association and any required External User retirement. |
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
  A[Internal user starts case] --> B[Enter external identity and purpose]
  B --> C{Server validates case, scope and roles?}
  C -->|No| D[Reject or correct case]
  C -->|Yes| E{Invitation operation succeeds?}
  E -->|No| F[Record failure; correct or retry]
  E -->|Yes| G[Issue invitation and route system roles to assigned owners for independent decisions - P07]
  G --> H[Each assigned owner decides independently]
  G --> I[External user accepts - P06]
  I --> J[Create External User and link identity]
  J --> K[Apply each approved system's roles independently]
  H --> K
  K --> L[Show case and access state]
  L -->|Explicit cancellation| M[Remove case grant reasons and disable External User]
```

### P06: Accept External Invitation

```mermaid
flowchart TD
  A[External identity opens invitation] --> B[Enter required profile information]
  B --> C{Invitation and case valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create External User]
  E --> F[Link External User identity]
  F --> G{System Owner decision for each system?}
  G -->|Approved| H[Apply and verify that system's roles]
  G -->|Pending| I[Keep that system's roles pending]
  G -->|Rejected| J[Do not grant that system's roles]
  H --> K[Show scoped access and operation status]
  I --> K
  J --> K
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

Approver eligibility, independence, policy and case state are checked server-side. A selection spanning systems creates one decision per distinct system, and each assigned System Owner can approve or reject only that system's roles. The owner-side approver must differ from the submitting internal user and the external-user subject. Any assigned owner who is also the submitter or subject is ineligible for that case; another assigned owner independent from both must decide. If no independent owner is assigned, that system's roles remain pending.

### P08: Request and Create Internal User

```mermaid
flowchart TD
  A[Internal user starts the request] --> B{Existing External User for this person?}
  B -->|Yes| C[Select External User from search; copy all available person details]
  B -->|No| D[Enter name, surname, telephone number and external email]
  C --> E{Requester, identity, roles and uniqueness valid?}
  D --> E
  E -->|No| F[Reject or correct request]
  E -->|Yes| G[Route system access roles to each System Owner]
  G --> H[Assigned System Owners decide independently]
  H --> I{All system-role decisions resolved?}
  I -->|No| J[Keep request pending; do not create Member]
  J --> H
  I -->|Yes| K[Create Member with baseline groups and approved roles; omit rejected system roles]
  K --> L{Member creation and Entra read-back verified?}
  L -->|No| M[Record failure; leave selected External User unchanged]
  L -->|Yes| N[Continue in the post-provisioning process]
```

The Member account links to the request's human identity after verification. When an External User was selected, the External User and Member link to the same identity; they remain separate directory accounts. See the [post-provisioning process](external_user_retirement.md) for identity-association and any required cleanup outcomes before P08 is complete.

### P12: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid grant reasons are preserved; the system does not model direct, inherited or out-of-band access.

### P14: Retry Failed Operation

Operation outcomes and retry eligibility are surfaced through the administration worklist. Failed or unknown outcomes remain visible until reconciled or resolved.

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

### P17: Maintain Manager Identity Association

Shared process: [M03: Maintain Manager Identity Association](manager.md#m03-maintain-manager-identity-association). The relationship is not an onboarding prerequisite; onboarding initializes it when creating a new subject identity. Existing identities are not implicitly reassigned, and a requested change takes effect only after the proposed Manager approves.

### P18: Attest in a Required Access Review

Shared process: [M05: Attest in a Required Access Review](manager.md#m05-attest-in-a-required-access-review) and [AR02: Manager Attests a Managed Person's Assignment](access_review.md#ar02-manager-attests-a-managed-persons-assignment). The current Manager provides this separate attestation only when the review requires it; it does not replace the System Owner's decision.

## 6. Target Requirements and Open Decisions

- **Authentication and authorization:** integrate an approved identity provider and enforce tenant-scoped RBAC/ABAC, ownership, approval independence, and policy checks on every backend command. Identity assurance, MFA requirements, break-glass access, and independent-approval rules require security approval.
- **Provisioning:** use capability-scoped provider adapters and durable, idempotent operations. Reconcile unknown outcomes before retry and require authoritative read-back or provider evidence before reporting verification. Direct, inherited, and out-of-band access coverage depends on each connector and must be disclosed.
- **External lifecycle:** provision an External User after the required acceptance and approval conditions; independently process decisions for each affected system. Define invitation delivery, cancellation, notification, and recovery semantics with the identity-provider design.
- **Reviews and evidence:** distinguish decisions from fulfillment and verification. Store immutable, attributable evidence separately from operational state, with approved retention and export controls. Define assignment scope and effective-access coverage for each connector.
- **Scale and recovery:** approve capacity limits, SLOs, RPO/RTO, retention, backup/restore, disaster recovery, and failure handling before production deployment.

## 7. Planning References

- [System and role process](system_roles.md)
- [Access review process](access_review.md): owner attestation, manager attestation, user status and assignment revocation flows.
- [External user process](external_user.md): business identity distinctions and intended process.
