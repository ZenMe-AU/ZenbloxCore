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
    manager["Manager (internal identity)"]
    owner[System owner]
    igaAdmin[IGA Administrator]
  end
  subgraph planned[Planned zbig application]
    ui[React portal]
    api[API and workflow services]
    worker[Background workers]
    entraConnector[Microsoft Entra connector]
    store[(Azure Table Storage)]
    evidence[(Immutable evidence store)]
  end
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID invitation portal]
    graphApi[Microsoft Graph API]
  end
  ext -->|Accept invitation| entraPortal
  ext -->|Request manager change and view assigned access| ui
  int -->|Request manager change and view assigned access and status| ui
  manager -->|Approve proposed manager changes and provide required review attestation| ui
  igaAdmin -->|Configure, curate and monitor operations| ui
  ui -->|Authenticated API requests| api
  api -->|Queue and process work| worker
  api -->|Read and write identities| entraConnector
  worker -->|Provision and read back grants| entraConnector
  api --> store
  worker --> store
  entraConnector <-->|Microsoft Graph requests and responses| graphApi
  entraConnector --> store
  api --> evidence
  worker --> evidence
```

### Identity and Role Vocabulary

| Concept | Meaning in the target system |
| --- | --- |
| External user | A human identity linked to an External User account. Onboarding invitations are accepted in the Microsoft Entra ID portal; invitation delivery and notification providers require deployment design. |
| Manager relationship | A human identity may have a `managerIdentityId`. When onboarding creates a new subject identity, it initially links to the authenticated submitting internal user's identity; this does not gate onboarding. Existing identity relationships are not implicitly replaced. A self-requested change requires approval by the proposed, active, same-tenant internal Manager (M03). Manager attestation is required only when specified by an access review and must come from the current Manager (M05/AR02). |
| Grant reason | A case or assignment that justifies a group or application-role membership. Multiple reasons can support the same effective membership; removing one reason must preserve the others. |

```mermaid
flowchart TD
  human[Real human] --> identity[Human identity]
  identity -->|May link to| internalUser[Internal User account]
  identity -->|May also link to| externalUser[External User account]
  identity -->|May hold| persona[Governance personas]
  systemOwner[System Owner] -->|Approves system access roles| case
  case --> assignment
  system -->|Has one or more owners| ownerIdentity[System owner identities]
  system -->|Identified by| sp[service principal]
  sp -->|Defines| appRole[application role / system role]
  assignment -->|Associated with human| identity
  assignment -->|Targets| internalUser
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
  browser["Browser: React / TypeScript / Vite"]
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
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID portal]
    graphApi[Microsoft Graph API]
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
  entra <-->|Microsoft Graph requests and responses| graphApi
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
- Authentication, tenant isolation, ownership, approval independence (SoD), and policy checks must be enforced server-side. The identity provider, assurance requirements, and immutable evidence controls remain subject to security and deployment design.

## 4. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a corresponding process flow in section 5. A row can include related actions performed in the same process; a governance persona is an authority associated with a human identity, not a separate human.

| User | System | Description |
| --- | --- | --- |
| External user | Microsoft Entra ID invitation portal | **P06:** Accept an invitation and complete any required identity profile steps. |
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
| zbig internal-user workflow | Microsoft Entra and provider connectors | Creates and verifies the Internal User after all system-role decisions resolve, then invokes the [post-provisioning process](external_user_retirement.md) for identity association and any required External User retirement. |
| Durable workers | Workflow services and Azure Table Storage | Process queued onboarding, lifecycle and governance work; persist state and outcomes. |
| Provider connectors | Governed systems and evidence store | Process provider operations and record authoritative outcomes and evidence. |
| Governance allocation | directory | Adds or removes grant reasons and reads membership back before marking directory-backed operations verified. |
| Lifecycle event client | zbig lifecycle API | Sends authenticated lifecycle-event payloads under a defined source contract. |

No live zbig-to-Entra, zbig-to-AWS, zbig-to-ITDR or zbig-to-immutable-evidence-store connection should be inferred from these tables. External systems and real federation in the blueprint are future architecture, not current interfaces.

## 5. Process Flows

### P02: Administer Systems, Identities and Directory

```mermaid
flowchart TD
  subgraph zbig["zBig"]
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
  end
```

### P04: Validate or Retire Catalog Entry

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[IGA Administrator selects catalog entry] --> B{Decision}
  B -->|Validate draft| C[Check active system, owner, approvers, mappings and eligibility]
  B -->|Retire| D[Check no active assignments or pending requests]
  C --> E{Checks pass?}
  D --> E
  E -->|No| F[Reject change; resolve prerequisites]
  E -->|Yes| G[Persist validated or retired status]
  end
```

### P05: Create External Onboarding Case

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Internal user starts case] --> B[Enter external identity and purpose]
  B --> C{Server validates case, scope and roles?}
  C -->|No| D[Reject or correct case]
  C -->|Yes| G[Initiate invitation]
  G --> E{Invitation operation succeeds?}
  E -->|No| F[Record failure; correct or retry]
  E -->|Yes| AA[Route system roles to assigned owners for independent decisions - P07]
  AA --> H[Each assigned owner decides independently]
  J[Create or link the human identity to the External User account]
  J --> K{Invitation accepted and this system approved?}
  H --> K
  K -->|No| Y[Keep pending roles pending; do not grant rejected roles]
  K -->|Yes| R[Request this system's approved roles]
  V{Provider read-back verified?}
  V -->|Yes| L[Show case and verified access state]
  V -->|No or unknown| N[Show unresolved access outcome]
  L -->|Explicit cancellation| M[Remove case grant reasons and request account disablement and access removal]
  N -->|Explicit cancellation| M
  O[Record cancellation outcomes; reconcile failures or unknowns]
  end
  subgraph entra["Microsoft Entra ID"]
  I[External user accepts invitation - P06]
  Z[Attempt to disable External User and provide read-back]
  end
  subgraph target["Governed systems, including Entra ID when applicable"]
  T[Apply supported approved roles and provide read-back]
  U[Remove applicable access and provide read-back]
  end
  E -->|Yes| I --> J
  R --> T --> V
  M --> U --> Z --> O
```

### P06: Accept External Invitation

```mermaid
flowchart TD
  subgraph entra["Microsoft Entra ID"]
  A[External user opens invitation] --> B[Complete invitation and profile steps]
  B --> C{Entra ID accepts invitation?}
  C -->|Yes| E[Entra ID confirms acceptance]
  end
  subgraph zbig["zBig"]
  D[Keep case pending and handle provider outcome]
  F[Receive confirmation and create or link the human identity to the External User account]
  F --> G{System Owner decision for each system?}
  G -->|Approved| H[Request fulfillment of that system's roles]
  G -->|Pending| I[Keep that system's roles pending]
  G -->|Rejected| J[Do not grant that system's roles]
  I --> K
  J --> K
  V{Provider read-back verified?}
  V -->|Yes| W[Record verified fulfillment]
  V -->|No or unknown| X[Keep outcome open for reconciliation]
  W --> K
  X --> K
  K[Show scoped access and operation status]
  end
  subgraph target["Governed system, including Entra ID when applicable"]
  T[Apply supported access changes and provide read-back]
  end
  C -->|No| D
  E --> F
  H --> T --> V
```

### P07: Decide External Onboarding Approvals

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Assigned System Owner receives the system request] --> B[Recheck assignment, independence, policy and case]
  B --> C{Valid?}
  C -->|No| D[Reject stale or invalid decision]
  C -->|Yes| E{Decision for this system}
  E -->|Reject| F[Reject only this system's roles]
  E -->|Approve| G[Approve only this system's roles]
  F --> H[Other systems continue independently]
  G --> I{Invitation accepted?}
  I -->|No| J[Wait for acceptance - P06]
  I -->|Yes| K[Request fulfillment of this system's roles]
  J --> K
  V{Provider read-back verified?}
  V -->|Yes| W[Record verified fulfillment]
  V -->|No or unknown| X[Keep outcome open for reconciliation]
  end
  subgraph target["Governed system, including Entra ID when applicable"]
  T[Apply supported access changes and provide read-back]
  end
  K --> T --> V
```

Approver eligibility, independence, policy and case state are checked server-side. A selection spanning systems creates one decision per distinct system, and each assigned System Owner can approve or reject only that system's roles. The owner-side approver must differ from the submitting internal user and the external-user subject. Any assigned owner who is also the submitter or subject is ineligible for that case; another assigned owner independent from both must decide. If no independent owner is assigned, that system's roles remain pending.

### P08: Request and Create Internal User

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Internal user starts the request] --> B{Existing External User for this person?}
  B -->|Yes| C[Select External User from search; copy all available person details]
  B -->|No| D[Enter name, surname, telephone number and external email]
  C --> E{Requester, identity, roles and uniqueness valid?}
  D --> E
  E -->|No| F[Reject or correct request]
  E -->|Yes| G[Route system access roles to each System Owner]
  G --> H[Assigned System Owners decide independently]
  H --> I{All system-role decisions resolved?}
  I -->|No| J[Keep request pending; do not create Internal User]
  J --> I
  I -->|Yes| K[Request Internal User creation with baseline groups and approved roles; omit rejected roles]
  L{Internal User creation and Entra read-back verified?}
  L -->|No or unknown| M[Record failure or unresolved outcome; leave selected External User unchanged]
  L -->|Yes| R[Request any approved roles hosted in other governed systems]
  L -->|Yes| N[Continue in the post-provisioning process]
  S[Record provider outcomes; keep failed or unknown fulfillment visible]
  end
  subgraph entra["Microsoft Entra ID"]
  Q[Create Internal User and supported directory grants; provide authoritative read-back]
  end
  subgraph target["Other governed systems, when applicable"]
  T[Apply supported approved roles and provide read-back]
  end
  K --> Q --> L
  R -->|Other systems require fulfillment| T --> S
  R -->|No other systems require fulfillment| S
```

The Internal User account links to the request's human identity after verification. When an External User was selected, the External User and Internal User link to the same identity; they remain separate directory accounts. See the [post-provisioning process](external_user_retirement.md) for identity-association and any required cleanup outcomes before P08 is complete.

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
  subgraph zbig["zBig"]
  A[System owner submits lifecycle event] --> B[Validate and accept or deduplicate event]
  B --> C{Event indicates active employment?}
  C -->|Yes| D[Request provisioning and verify source version]
  C -->|Leave or inactive| E[Request membership removal and identity disablement]
  F{Processing outcome and read-back verified?}
  F -->|Success| G[Record event outcome]
  F -->|Failed or unknown| H[System owner reconciles unknown outcomes and retries when eligible]
  H --> C
  end
  subgraph target["Applicable directory and governed systems, including Entra ID"]
  P[Provision identity and provide enabled-state read-back]
  Q[Remove supported memberships, disable identity and provide read-back]
  end
  D --> P --> F
  E --> Q --> F
```

Lifecycle-event contracts must define authentication, schemas, payload limits, source authority, versioning, duplicate handling, and exception routing. Hybrid provisioning and Cloud Sync requirements depend on the deployment. These processes require approved joiner-mover-leaver policies, connector coverage, and recovery procedures before implementation.

### P17: Maintain Manager Identity Association

Shared process: [M03: Maintain Manager Identity Association](manager.md#m03-maintain-manager-identity-association). The relationship is not an onboarding prerequisite; onboarding initializes it when creating a new subject identity. Existing identities are not implicitly reassigned, and a requested change takes effect only after the proposed Manager approves.

### P18: Attest in a Required Access Review

Shared process: [M05: Attest in a Required Access Review](manager.md#m05-attest-in-a-required-access-review) and [AR02: Manager Attests a Managed Person's Assignment](access_review.md#ar02-manager-attests-a-managed-persons-assignment). The current Manager provides this separate attestation only when the review requires it; it does not replace the System Owner's decision.

## 6. Target Requirements and Open Decisions

- **Authentication and authorization:** integrate an approved identity provider and enforce tenant-scoped RBAC/ABAC, ownership, approval independence (SoD), and policy checks on every backend command. Identity assurance, MFA requirements, break-glass access, and independent-approval rules require security approval.
- **Provisioning:** use capability-scoped provider adapters and durable, idempotent operations. Reconcile unknown outcomes before retry and require authoritative read-back or provider evidence before reporting verification. Direct, inherited, and out-of-band access coverage depends on each connector and must be disclosed.
- **External lifecycle:** provision an External User after the required acceptance and approval conditions; independently process decisions for each affected system. Define invitation delivery, cancellation, notification, and recovery semantics with the identity-provider design.
- **Reviews and evidence:** distinguish decisions from fulfillment and verification. Store immutable, attributable evidence separately from operational state, with approved retention and export controls. Define assignment scope and effective-access coverage for each connector.
- **Scale and recovery:** approve capacity limits, SLOs, RPO/RTO, retention, backup/restore, disaster recovery, and failure handling before production deployment.

## 7. Planning References

- [System and role process](system_roles.md)
- [Access review process](access_review.md): owner attestation, manager attestation, user status and assignment revocation flows.
- [External user process](external_user.md): business identity distinctions and intended process.
