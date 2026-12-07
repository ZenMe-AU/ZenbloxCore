# zbig Identity Governance and Administration Blueprint

Status: proposed architecture | updated 20 November 2026

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

This document defines the target architecture and implementation plan for the planned zbig application. Integrations, controls, and guarantees below are requirements or design proposals, not deployed capabilities. Product and security owners must approve deployment-specific choices during solution design.

## 1. Executive Summary & Business Context

zbig is an enterprise identity governance and administration (IGA) platform that balances Day-1 productivity with least privilege, risk reduction, and continuous compliance. It governs who should have access, under what conditions, and for how long. It connects authoritative identity sources to a catalog of governed access and orchestrates approvals, provisioning, review, and removal across enterprise systems.

Business outcomes:

- Reduce orphaned accounts and overprivileged access through authoritative lifecycle events, reconciliation, and timely deprovisioning.
- Progress from validated detective separation of duties (SoD) monitoring to preventive enforcement, with documented, time-limited exceptions and explicit risk ownership.
- Improve audit readiness for SOC 2, ISO 27001, HIPAA, and FISMA by collecting attributable decisions and evidence. Adoption alone does not establish compliance or certification.
- Govern employees, contractors, vendors, and External Users, including Manager association, expiration, and periodic review.
- Govern non-human identities (NHIs), including service accounts, API keys, cloud service principals, and AI agents, with accountable technical ownership and certification.
- Reduce fulfillment time through role-based baseline access, self-service requests, and accountable approvals.

### Identity security ecosystem

| Layer | Primary question and ownership | zbig relationship |
| --- | --- | --- |
| IAM | Who are you? Authentication, federation, SSO, MFA, and session policy. | Delegates authentication and consumes verified identity and assurance claims from an identity provider (IdP). |
| IGA | Should this identity have this access? Lifecycle, entitlement policy, approvals, and certification. | Core zbig responsibility. |
| PAM | How are privileged credentials and sessions protected? Vaulting, rotation, and session isolation. | Integrates with an external PAM provider; zbig does not implement a vault. |
| PIM | When and for how long may privilege be activated? JIT activation and step-up. | Governs requests and calls a capable external PIM provider; the provider enforces expiry. |
| ITDR | Is identity activity suspicious? Threat signals and response. | Exchanges authorized signals and audit events with external detection and response systems. |

### Scope and trust boundaries

The React SPA is an untrusted presentation client. An authenticated backend API and asynchronous workers own authorization, policy decisions, secrets, workflow state, and connector access. Azure Table Storage is the primary store for operational state; a separate immutable evidence store is required for audit retention. External IAM, HR, PIM/PAM, target systems, and ITDR remain independent trust domains. No card state or browser-side check grants authority.

## 2. Detailed Functional & System Requirements

### Identity lifecycle management

- Ingest authoritative HR events from Workday through an approved API or event feed, and identity records from SCIM 2.0 readers. Validate signatures or source authentication, schema, source authority, tenant mapping, event ordering, and duplicate event IDs. Workday integration is not assumed to be SCIM.
- Correlate source records using stable, tenant-scoped identifiers. Resolve ambiguous matches through a restricted manual exception queue; never merge accounts solely by mutable email address.
- Joiners receive policy-selected baseline packages effective on the approved start date. Movers recompute desired access, request required approvals, and remove no-longer-authorized grants with configurable overlap and exception controls. Leavers disable or revoke access according to policy, including sessions and privileged access where provider APIs permit.
- Automatic birthright assignment is permitted only for an explicitly pre-approved, versioned low-risk policy with resource-owner approval, current eligibility/SoD evaluation, effective dates, and audit evidence. All other grants require the applicable request approvals below. HR authority establishes lifecycle facts, not permission to bypass access policy.
- Track desired and observed state separately. Reconcile missed events, drift, failed operations, and orphaned accounts; provide retry, dead-letter, ownership, and escalation paths.
- Require an accountable Manager, reason, expiry, and renewal decision for External User/vendor access. The Manager is the sponsor for this access. Trigger reminders and revoke access on expiry or Manager association termination.

### Non-human identities and machine governance

- Extend discovery, lifecycle, entitlement, SoD, and certification services to service accounts, cloud service principals, AI agents, and their API keys or other credentials. Model a workload identity separately from its credentials; an API key must be linked to an accountable workload or modeled as a governed NHI when no parent is available. Store credential metadata and vault references only, never credential values.
- Require a named, active technical owner for every managed NHI, plus purpose, environment, application, risk, and review/expiry policy. Discovered ownerless NHIs enter an exception queue; block new grants until ownership is accepted. Reassign ownership when the owner leaves or changes responsibilities; escalate unresolved ownership without blindly disabling critical workloads.
- Govern creation, access changes, credential rotation, dormancy investigation, and retirement through connector/PAM integrations. Prefer managed workload identities or short-lived federation over static keys; inventory credential expiry and rotation outcomes. Human MFA is not a machine authentication mechanism: authorize the human operator separately and validate workload credentials and scope at execution.
- Run dedicated NHI certifications with technical owners and independent resource owners reviewing privileged machine access, ownership, business purpose, last use, credential age/expiry, and rotation evidence. Detect dormant service credentials using documented observation windows and telemetry coverage; missing telemetry means unknown, not unused. Investigate dependencies before removal and verify credential or entitlement revocation at the provider.

### Identity discovery, reconciliation, and role mining baseline

Before role modeling or production automation, run a read-only Identity Discovery Phase across HRMS, Active Directory, SaaS applications, and machine/cloud inventories. Establish source authority per attribute, correlate stable IDs, and snapshot accounts, entitlements, ownership, and telemetry coverage. Automatically flag suspected orphaned accounts, mismatched job titles, unassigned managers, ambiguous correlations, and ownerless NHIs. Route findings to accountable owners; distinguish valid non-employee identities and legitimate title variations from defects. Require business validation before merging, deleting, or changing access.

Role mining uses reconciled, observed entitlement assignments and actual usage patterns, with documented peer cohorts, observation windows, data coverage, and candidate-role confidence. Organizational charts and job titles provide context, not ground truth. Exclude or explicitly label exceptions and anomalous access so existing overprivilege is not normalized. Resource owners and SoD Analysts validate candidate roles, simulate impact, and approve a versioned least-privilege model before activation. Re-mine periodically and monitor drift. Discovery exit requires approved inventory coverage, disposition of critical correlation/ownership findings, and documented treatment of remaining gaps by the governance committee.

### Entitlement and access package management

- Model each governed system as a tenant-local catalog record for an Entra enterprise application, identified by its tenant-local service-principal object ID. Keep systems distinct from app registrations, access packages, business roles, groups, and individual entitlements. Assign exactly one accountable System owner and optional explicit delegates per system; a person may own multiple systems. Scope owner worklists and actions to those assignments, and never infer ownership from a role bundle or its display name.
- Maintain a versioned catalog of applications, owners, roles, groups, site permissions, target mappings, risk classifications, and access packages. Entitlements must be discoverable only by authorized users.
- Require owner-approved business names and descriptions for technical permissions: for example, map `db_owner_v2` to "Administer the finance database, including schema changes and permission management." Retain the raw permission ID and mapping version for traceability. Unmapped permissions are visibly flagged and routed for catalog curation, not presented as understood business access.
- Self-service requests identify a subject, package, justification, duration, and context. Evaluate RBAC and ABAC rules, eligibility, conflicts, risk, and existing grants on the server.
- For general access-package requests, default approval is two sequential independent stages: the subject's manager (the technical owner for an NHI) and the application/package owner. Resolve approvers from authoritative data, prevent self-approval, support delegated approvers and escalation, and record decisions and policy versions. If these roles resolve to one person, route the second stage to an authorized independent delegate. Missing approvers, expiry, denial, or unavailable policy fail closed. Break-glass exceptions require separate authorization, justification, expiry, and audit. The defined user-submitted additional business-role request is a specific one-stage workflow: the requested role's System Owner or an explicitly assigned independent Delegate decides; the Manager and IGA Administrator are not approvers. External-user onboarding and internal-user creation use their separately defined approval flows.
- External-user invitations use a distinct process-specific approval flow: the inviting Manager automatically provides manager approval and approves selected business roles at submission. Each affected System Owner independently decides only system-access roles for their system; the Manager cannot provide both approvals. If the inviter/Manager is also an affected System Owner, only an explicitly assigned, authorized Delegate for that system may provide the independent owner-side approval. The Delegate must differ from the inviter/Manager and External User. If no eligible Delegate is available, only that system's roles remain pending. System roles are granted only for systems whose owner-side approver approves them, and only after invitation acceptance.
- Evaluate SoD at discovery/reconciliation, request, approval, and immediately before fulfillment against current grants, pending approved requests, and policy. Each versioned rule declares detective or preventive mode: detective matches create findings and alerts without themselves blocking an otherwise authorized request; preventive matches block unless a valid scoped exception applies. Serialize conflicting decisions per subject or use an equivalent reservation/control so concurrent requests cannot bypass preventive SoD. Unavailable or stale mandatory policy evaluation blocks provisioning regardless of rule mode.
- Provision through connector adapters, initially SCIM 2.0 where supported; support SaaS, on-premises AD, and database targets through separately secured connector implementations. Model partial fulfillment explicitly; reconcile or compensate rather than claiming success prematurely.
- Maintain grant provenance: distinguish each assignment reason (birthright, package, approved request, role, or external/manual assignment) from the effective target entitlement. Removing one reason must not remove access still legitimately authorized by another. A certification decision must state whether it revokes an assignment or the effective entitlement; the latter requires authorized remediation of every contributing path. Connector capability declarations cover supported read/write operations, SCIM PATCH/filter/pagination behavior, throttling, effective-access evidence, and revocation limits; SCIM alone does not guarantee visibility of inherited permissions or active sessions.

### Privileged access governance

- Govern eligible PIM roles and requests with owner approval, eligibility and SoD checks, maximum duration, and reason. Require fresh step-up MFA from the IdP, verified by the backend against the required assurance and authentication time.
- Request time-bounded activation from the PIM provider. The provider must enforce expiration independently of zbig availability; zbig monitors, reconciles, and escalates overdue active assignments. Session termination and credential rotation depend on the target/PAM provider's capabilities and must not be assumed.
- Record requester, approver, role, assurance, provider operation ID, activation, expiry, and deactivation outcomes. Privileged logs must not contain credentials or tokens.

### Access reviews and compliance

- Schedule recurring certification campaigns by tenant, application, package, risk, and identity population. Snapshot the campaign population and policy version; assign manager or resource-owner reviewers, delegates, deadlines, reminders, and escalations.
- Present business-readable entitlements, effective/inherited access paths, risk, last-use evidence, observation window, source/freshness/coverage, and explainable peer-outlier signals directly in reviewer cards. Show "User has not accessed this resource in 180 days" only when telemetry covers that interval; otherwise show unknown or partial coverage. Recommendations are advisory, subject to quality monitoring and human review; no automatic revocation follows an anomaly alone.
- Target a maximum of 50 decisions per reviewer per campaign, enforced during assignment planning across all batches. Split scope among authorized reviewers or schedule smaller campaigns rather than bypassing the target with multiple batches; any deviation requires documented Certification Manager approval. Track aggregate concurrent workload across campaigns to avoid fatigue. Support event-driven micro-certifications for movers, high-risk changes, ownership loss, and new outlier findings.
- Record keep/revoke decisions, reasons, timestamps, reviewer identity, and fulfillment outcomes. Every revoke durably creates an idempotent SCIM/connector deprovisioning operation. A successful write response or accepted job is not sufficient: read back effective access or obtain authoritative provider evidence after propagation. Persist a verified deprovisioning confirmation linked to the decision, grant, operation, and immutable audit evidence. If access persists through another group, role, or inheritance path, remediate that path or escalate without claiming success.
- Separate decision status from fulfillment status: `revoke-decided -> removal-pending -> verification-pending -> verified-revoked`. Failures remain open with retry, reconciliation, deadlines, and escalation; unsupported automation creates an accountable manual remediation operation with independent evidence verification. An accepted risk/exception is labeled unresolved or excepted, never verified-revoked. Enforce a configurable default for overdue reviews.
- Target at least 95% on-time decision completion: decisions validly recorded by the original deadline divided by the locked campaign population due, with controlled exclusions and scope changes audited. Track verification completion, revocation latency/backlog, overdue workload, and NHI coverage separately so fast decisions do not conceal failed removal. Preserve original deadlines when extensions are granted.
- Log and alert on possible rubber-stamping, including 100% approvals in under 2 minutes for a configured minimum meaningful population (initial default: 10 decisions). Measure server-observed elapsed decision time and approval ratio per reviewer/campaign, exclude documented test activity, and retain rule versions. Route alerts to Certification Managers for investigation, sampling, or independent re-review; a velocity alert is not proof of misconduct and does not silently invalidate decisions.
- Export authorized evidence with provenance and retention metadata. Immutable audit evidence and operational Table records have different roles and must be reconciled.

### Cross-cutting requirements

- Support tenant isolation at every API, job, query, cache, storage key, and connector boundary. Deny by default; authorize each object and action using tenant-scoped RBAC plus relevant ABAC attributes.
- Make commands idempotent and asynchronous operations observable via durable operation IDs, state, correlation IDs, retries with backoff, dead-letter handling, and operator remediation. Treat target APIs as at-least-once and potentially unavailable.
- Define and approve service-level objectives, recovery point/time objectives, capacity limits, retention periods, and regulatory data residency before production. Exercise backups, restore, incident response, and disaster recovery.

## 3. Frontend UI/UX Architecture Blueprint

### Composition root and code layout

Use React 19, TypeScript, Vite 7, and MUI 7 as a modular monolith SPA. The dashboard contains independently expandable task cards instead of traditional page routing or a mandatory wizard. A card is a focused operational surface, not an authorization boundary. Multiple cards may be open simultaneously.

```text
ui/src/
  App.tsx                    composition root and dependency wiring
  cards/<Feature>/           feature hook, card view, feature tests
  components/                card shell, status, navigation, shared controls
  api/                       typed backend client and request/response models
  logic/                     prerequisite, progress, persistence, pipeline logic
  config/                    card registry and workflow definitions
  auth/                      OIDC session and authentication integration
  theme.ts                   typed MUI light/dark design tokens
backend/                     backend API, workers, policy and connector adapters
```

`App.tsx` instantiates hooks in a stable order, supplies shared tenant and workflow context, registers cards, resolves prerequisite and jump metadata, and composes the dashboard. Extract pure registry/dependency functions from the root as complexity grows; do not dynamically call React hooks from configuration loops. Backend modules own policy and durable workflow state.

Feature modules include `Discovery`, `NhiOwnership`, `NhiCertification`, `AccessReview`, `CampaignHealth`, `RoleMining`, and `SodException`. Reviewer cards show business descriptions and contextual usage beside decisions, workload counts, and pending verification separately from decision completion. NHI cards expose accountable owners, credential metadata, and dependency-aware remediation without revealing secrets. Exception cards require justification, compensating controls, independent approval, and expiry. Configuration supplies rollout-specific dependencies: role-model activation depends on accepted discovery, and preventive-rule activation depends on approved validation; browser settings cannot change backend control modes.

Backend modules comprise inventory/correlation, NHI governance, usage normalization, candidate-role mining, campaign assignment/health, deprovisioning verification, and versioned policy/exception services. They share typed APIs and durable jobs within the modular backend, not an assumed microservice fleet. Telemetry and mining run asynchronously and expose coverage and provenance, while enforcement and exception expiry use authoritative server state rather than stale analytical projections.

### Operational dashboard and ZenInstaller fidelity

Preserve the reference's shared card shell, feature-owned hooks, central prerequisite locks, independent expansion, focus-moving prerequisite links, plan inspection, and typed theme. Do not copy its browser-side provider administration or token persistence: zbig routes governed operations through its backend. The reference document is an architectural description, not verified source-code parity or an existing reusable component library.

Adapt setup tasks to a continuously operating product: provide role-scoped dashboard views for employees, reviewers, resource owners, and operators without introducing a route-per-feature or compulsory wizard. Use a bounded set of task cards with searchable, server-paginated worklists and detail panels inside expanded regions; never render one dashboard card per enterprise identity or review item. Include filtering, sorting, empty/error/loading states, action history, pending-work counts, and recoverable operation feedback. Keep tenant/context selection and visible workload navigation consistent across views.

System-owner views list only enterprise applications assigned to the authenticated owner, with explicitly assigned delegates shown separately. Requests, access reviews, and remediation worklists are scoped through catalog mappings to those systems; unmapped grants remain unresolved and are not actionable by inference. The backend rechecks ownership on every command.

Bind each card's operational state to a tenant, subject/campaign/operation, and workflow version. `cardId` identifies the feature, not a forever-completed business task. A new campaign, changed context, expired result, or invalidated plan triggers authoritative reload and recomputation. Show setup/workflow progress only for a finite selected scope; use pending/overdue/verified counts for recurring work, not a misleading platform-wide completion percentage. Closing a card, refreshing, or signing out never cancels a durable job; tenant changes abort stale browser requests and prevent old results appearing in the new context. Lazy-load expensive content and fetch details on expansion, while retaining lightweight prerequisite summaries.

### Backend runtime and API execution contract

The initial implementation target is TypeScript on a currently supported Node.js runtime in Azure Functions, with Durable Functions orchestrations for long-lived approvals/timers and asynchronous connector execution. Select hosting and runtime versions supported by the chosen Azure region at implementation time. Use activity functions for network/storage side effects; keep orchestrators deterministic, persist correlation IDs, version in-flight orchestrations, and make activities idempotent. Runtime/task-hub persistence is infrastructure state, not a substitute for the authoritative governance entities in Table Storage. Never put secrets or unnecessary PII into orchestration history.

Governance state machines define transitions, preconditions, authorized actors, cancellation semantics, retry/timeout behavior, and terminal/unknown outcomes. The API validates versioned request schemas and returns an operation ID and status location for accepted asynchronous commands; expose tenant-authorized status, bounded polling, pagination/continuation tokens, and structured errors. Use a tenant/actor/action-scoped idempotency key plus request-body hash, rejecting reuse with different input. Approval links authenticate the current approver and recheck delegation, version, expiry, and independence; a URL alone never approves access. Notifications and escalation jobs are durable and deduplicated.

Use Table outbox dispatch to start/resume orchestration after authoritative intent is committed, and reconcile missing or duplicate dispatch. Runtime retries do not grant exactly-once execution. For on-premises AD/database access, use a narrowly scoped outbound-connected worker/agent with authenticated transport and monitored health rather than exposing directory/database endpoints publicly. Before production, approve deployment/network topology, queue/task-hub failure recovery, concrete service objectives, and capacity-tested partition/coordination designs.

### Card contract and prerequisite engine

```ts
type CardStatus =
  | 'idle' | 'loading' | 'complete' | 'warning'
  | 'error' | 'skipped' | 'unavailable';

interface CardHook {
  cardId: string;
  done: boolean;
  status: CardStatus;
  summary?: string;
  prerequisiteCardIds: readonly string[];
}
```

Feature hooks extend this contract with typed actions and feature data. IDs are stable and unique. `done` means the backend-confirmed task outcome satisfies downstream requirements, not simply that a user opened or submitted a card. Status and completion are distinct: a skipped card satisfies a prerequisite only if the workflow explicitly permits that skip. Unavailable and error states do not imply completion.

The root validates unknown IDs, duplicate IDs, and cycles as configuration errors. For each card it resolves prerequisites against the registry, computes unmet prerequisites and accessible labels/jump targets, and locks execution when any are unmet. A locked card shows its unmet dependencies; selecting one expands it and moves keyboard focus to its heading or primary control. Unavailable cards expose configuration feedback. The backend independently revalidates prerequisites, tenant, policy, and authorization on every command.

Progress is derived from the explicit set of applicable, progress-counted tasks: completed satisfying tasks divided by applicable tasks. Exclude optional tasks only when configured as excluded, and remove legitimately skipped/not-applicable tasks from the denominator according to policy. Loading, unavailable, warning, and error states are not silently counted as complete. Show counts and a meaningful empty-state when the denominator is zero. Progress is advisory, never evidence of authorization.

### Data-driven workflow pipeline

Define workflow stages as typed data with stable ID, label, applicability, prerequisites, required permission, plan and deployment actions, and optionality. For configuration and bulk deployment workflows, the lifecycle is:

1. Resolve prerequisites and check effective server-side permissions.
2. Dispatch an idempotent plan operation; poll or subscribe to its durable status.
3. Inspect the proposed changes, affected resources, risks, and policy/SoD results.
4. Bind approval and deployment to the plan ID, input hash, policy version, actor, tenant, and expiration. Reject stale or changed plans and require a new plan and approvals.
5. Dispatch deployment, display per-target outcomes and retry/compensation state, and reconcile actual state.
6. Where a backend-controlled remote terminal is genuinely needed, provide scoped, short-lived, read-only feedback by default with redaction, audit, access controls, and disconnect/reconnect handling. Never expose a general-purpose shell or secrets to the browser.

Simple access-request and lifecycle cards use the same typed operation and status patterns without requiring a terminal or infrastructure deployment workflow. All privileged decisions and execution remain server-side.

### State restoration and persistence

Use a versioned `localStorage` key scoped by tenant and signed-in subject, for example `zbig:ui:v1:<tenant>:<subject>`. Store only non-sensitive UI preferences such as expanded card IDs and display settings; optional cached card summaries must be non-sensitive, timestamped, and treated as stale. Never persist tokens, secrets, authorization decisions, sensitive identity attributes, or authoritative workflow state there. Recover from corrupt, unsupported, or unavailable storage; clear scoped state on logout and prevent account/tenant bleed.

URL query parameters contain only validated, non-sensitive setup context, such as a tenant alias or catalog context where disclosure is acceptable. They must not carry bearer tokens, PII, approval decisions, or secrets: URLs leak through history, logs, screenshots, and referrers. On initial load, authenticate first, validate the allowlisted parameters and tenant membership, then restore local preferences and fetch authoritative state. A user change during restoration wins over pending restore results. After initialization, synchronize permitted changes using `history.replaceState`; handle `popstate` for back/forward navigation without feedback loops. Unknown or invalid values are ignored and surfaced when actionable. Restored context never authorizes access.

### Design system and accessibility

Provide typed MUI light/dark theme tokens for semantic status, surfaces, typography, spacing, and focus, with contrast checked in both schemes. Use semantic `header`, `main`, and `footer` landmarks, a skip link, one page-level heading, named progress, and native buttons for card expansion. Associate each button with its region via `aria-expanded` and `aria-controls`; communicate status with text as well as color. Preserve visible keyboard focus, announce asynchronous outcomes without excessive live-region noise, restore focus after dialogs, and respect `prefers-reduced-motion`. Test keyboard-only, screen-reader, 200% zoom, mobile, and high-contrast behavior.

## 4. Business Context & Architectural Diagrams

### C4 system context

```mermaid
flowchart LR
  internalUser[Internal User account<br/>HR-confirmed employee]
  externalUser[External User or vendor]
  auditor[Auditor]
  zbig[zbig IGA<br/>Lifecycle, requests, approvals, and certifications]

  hr[HR sources<br/>Workday and SCIM]
  machine[Machine and usage sources]
  idp[Identity provider<br/>IAM, SSO, MFA, and federation]
  pim[PIM and PAM providers]
  saas[SaaS applications]
  ad[On-premises AD]
  db[Target databases]
  itdr[ITDR receivers]
  table[Azure Table Storage]
  evidence[Immutable evidence store]

  internalUser -->|HTTPS| zbig
  externalUser -->|HTTPS| zbig
  auditor -->|HTTPS| zbig
  hr -->|API or SCIM| zbig
  machine -->|Scoped provider APIs| zbig
  zbig -->|OIDC| idp
  zbig -->|Provider APIs| pim
  zbig -->|SCIM or API| saas
  zbig -->|Connector| ad
  zbig -->|Connector| db
  zbig -->|Table API| table
  zbig -->|HTTPS| evidence
  zbig -->|API or event stream| itdr
```

### Layered security ecosystem

```mermaid
flowchart TD
  user[User<br/>Internal User account, External User, reviewer, or administrator]

  subgraph zbig[zbig application]
    spa[Task card dashboard<br/>React and MUI]
    iga[IGA services<br/>API and workers]
    state[(Governance state<br/>Azure Table Storage)]
  end

  iam[IAM<br/>Authentication, federation, and MFA]
  pam[PAM<br/>Credential vault and session isolation]
  pim[PIM<br/>JIT role activation and expiry]
  itdr[ITDR<br/>Risk detection and response]

  user -->|HTTPS| spa
  spa -->|OIDC| iam
  spa -->|Authorized operations| iga
  iga -->|OIDC metadata and tokens| iam
  iga -->|Table API| state
  iga -->|Provider API| pam
  iga -->|Provider API| pim
  iga -->|API or event stream| itdr
  pim -->|Provider integration| pam
  itdr -->|Risk signals| iam
```

## 5. Interaction Models & Component Workflows

The sequences show intended happy paths plus important failure boundaries. Every backend call applies tenant-scoped authentication and authorization; asynchronous delivery is idempotent and reconciled.

### User interaction 1: automated onboarding / joiner

```mermaid
sequenceDiagram
  autonumber
  participant HR as HR source
  participant IGA as IGA lifecycle engine
  participant Policy as Package policy
  participant Table as Azure Table Storage
  participant SCIM as SCIM connector
  participant Target as Target application
  participant Audit as Immutable audit service
  HR->>IGA: Authenticated joiner event with event ID
  IGA->>IGA: Validate, deduplicate, correlate identity
  IGA->>Policy: Select baseline package and evaluate eligibility
  Policy-->>IGA: Versioned eligible package
  IGA->>Table: Persist identity and desired grant as pending
  IGA->>Audit: Append decision and provisioning intent
  IGA->>SCIM: Provision with stable operation ID
  SCIM->>Target: Create or update account and entitlements
  alt Target confirms
    Target-->>SCIM: Provisioning result
    SCIM-->>IGA: Confirmed target state
    IGA->>Table: Update observed grant with ETag
    IGA->>Audit: Append fulfillment outcome
  else Failure or timeout
    SCIM-->>IGA: Failed or unknown outcome
    IGA->>Table: Record retry or reconciliation state
    IGA->>Audit: Append failure outcome
  end
```

### User interaction 2: self-service request and task card execution

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Card as Request card hook
  participant API as IGA API and workflow
  participant Policy as Policy and SoD engine
  participant Approval as Two-stage approval
  participant Connector as Provisioning connector
  participant Target as Target application
  participant Audit as Immutable audit service
  User->>Card: Select package and submit justification
  Card->>API: Submit authenticated idempotent request
  API->>Policy: Check eligibility, authorization, and SoD
  alt Authorization denied, preventive conflict without exception, or policy unavailable
    Policy-->>API: Deny or indeterminate
    API->>Audit: Record blocked request
    API-->>Card: Show reason or remediation
  else Authorized with no blocking conflict
    Policy-->>API: Allow with policy version
    API->>Approval: Request manager approval
    Approval-->>API: Manager approves
    API->>Approval: Request independent owner approval
    Approval-->>API: Owner approves
    API->>Policy: Recheck current grants and reserve conflict scope
    alt Still permitted under current rule mode and valid exceptions
      API->>Connector: Fulfill approved request
      Connector->>Target: Apply entitlements
      Target-->>Connector: Confirm result
      Connector-->>API: Return target outcome
      API->>Audit: Record decisions and outcome
      API-->>Card: Return durable operation status
    else Conflict or stale approval
      API->>Audit: Record blocked fulfillment
      API-->>Card: Show conflict or request renewed approval
    end
  end
```

Denials, timeouts, missing approvers, and escalation at either approval stage terminate or pause the operation according to policy; they never fall through to fulfillment.

The policy engine records detective findings without treating them as preventive denials. Preventive exceptions must still be valid at fulfillment; neither an approval nor a stale exception snapshot overrides current enforcement.

### User interaction 3: JIT elevation via PIM

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Card as Privileged role card
  participant IdP as IAM and MFA provider
  participant API as IGA API and policy
  participant PIM as External PIM provider
  participant Timer as Provider expiration engine
  participant Audit as Immutable audit service
  User->>Card: Select eligible role and duration
  Card->>IdP: Request fresh step-up authentication
  IdP-->>Card: Return authenticated session or token
  Card->>API: Request activation with assurance evidence
  API->>API: Verify assurance, eligibility, approval, SoD, and duration
  API->>PIM: Activate role with explicit expiration
  PIM->>Timer: Schedule and enforce expiration
  PIM-->>API: Activation ID and expiry
  API->>Audit: Record activation
  API-->>Card: Show active role and expiry
  Timer->>PIM: Expire assignment at deadline
  PIM-->>API: Expiration event or reconciled status
  API->>Audit: Record deactivation outcome
```

If the provider cannot guarantee expiry, activation is unavailable. Reconciliation alerts on missed events or overdue access; it does not replace provider-side expiry.

### Component interaction: access recertification campaign

```mermaid
sequenceDiagram
  autonumber
  participant Scheduler as Campaign scheduler
  participant Campaign as Review workflow
  participant Signals as Usage and outlier signal service
  actor Reviewer
  participant Connector as Deprovisioning connector
  participant Target as Target application
  participant Table as Azure Table Storage
  participant Audit as Immutable audit service
  Scheduler->>Campaign: Trigger campaign with policy version
  Campaign->>Table: Snapshot human and NHI grants and assign bounded workload
  Campaign->>Signals: Fetch usage coverage and peer-outlier signals
  Signals-->>Campaign: Advisory signals with provenance and freshness
  Campaign->>Reviewer: Present business descriptions and contextual evidence
  Reviewer->>Campaign: Keep or revoke with rationale
  Campaign->>Table: Persist decision using ETag
  Campaign->>Audit: Append reviewer decision
  Campaign->>Campaign: Update health metrics and evaluate velocity alerts
  alt Revoke
    Campaign->>Connector: Request idempotent deprovisioning
    Connector->>Target: Remove access
    alt Removal accepted
      Target-->>Connector: Acknowledge removal operation
      Connector->>Target: Read back effective access after propagation
      Target-->>Connector: Return authoritative observed access
      alt Access absent
        Connector-->>Campaign: Return verification evidence
        Campaign->>Table: Persist verified confirmation and observed grant state
        Campaign->>Audit: Append verified deprovisioning confirmation
      else Access persists or verification unknown
        Connector-->>Campaign: Return incomplete verification
        Campaign->>Table: Keep open and schedule remediation or verification
        Campaign->>Audit: Append unresolved verification outcome
      end
    else Failure or timeout
      Connector-->>Campaign: Failed or unknown outcome
      Campaign->>Table: Track retry and reconciliation
      Campaign->>Audit: Append failure outcome
    end
  else Keep
    Campaign->>Table: Mark review complete
    Campaign->>Audit: Append retention outcome
  end
```

## 6. Azure Table Storage Data Architecture

### Service selection and key conventions

Use Azure Storage Table service or Azure Cosmos DB for Table behind `@azure/data-tables`; select the service during infrastructure design based on throughput, latency, consistency, cost, data residency, backup, and feature requirements. The two services do not have identical operational guarantees. This document assumes Azure Storage Table's same-table, same-partition entity group transactions and does not assume cross-table or cross-partition transactions, arbitrary secondary indexes, or cross-service atomicity.

All externally supplied IDs are mapped to stable, opaque internal IDs. In the patterns below, `UserId`, `AppId`, and `CatalogId` are globally unique, tenant-scoped internal IDs, not raw source IDs; persist `TenantId` on every entity and enforce tenant authorization before every read/write. Include tenant context in all secondary index and queue keys. Validate/encode components for Table key restrictions, delimiters, and length; never concatenate untrusted raw IDs. Fixed-width numeric timestamps sort lexicographically. Avoid putting PII in keys.

| Table | PartitionKey | RowKey | Selected properties and access path |
| --- | --- | --- | --- |
| `Identities` | `TenantId` | `UserId` | Source IDs, lifecycle state, manager reference, timestamps, schema version. Point-read identity; tenant scan for controlled reconciliation. Large tenants may require a versioned sharding strategy. |
| `Systems` | `TenantId` | `SystemId` | Tenant-local enterprise-application service-principal ID, display name, status, one accountable owner ID, explicit delegate IDs, source and mapping version. Query a tenant's systems or a dedicated owner-to-system index; enforce owner assignments server-side. |
| `AccessPackages` | `AppId` or `CatalogId` | `PackageId` | TenantId, owner, version, status, risk, entitlement references, policy reference. Query a known application or catalog partition. |
| `EntitlementGrants` | `UserId` | `GrantId_AppId` | TenantId, package/version, desired and observed state, target reference, effective and expiry times. Point-read or list grants for a known user. |
| `PIMRequests` | `UserId` | `RequestTimestamp_RoleId` | TenantId, request ID, role, approval, assurance, provider activation ID, expiry, state. Timestamp is fixed-width UTC ticks; add a unique request suffix to `RoleId` when collisions are possible. Query a user's time range. |
| `AuditLogs` | `YYYYMM_TenantId` | `Ticks_LogId` | TenantId, event type, actor and subject references, outcome, correlation ID, immutable evidence URI/hash. Fixed-width UTC ticks plus unique log ID support monthly time ranges. This is a query projection, not the immutable audit authority. |

### Governance entity extensions and access paths

Preserve the core key patterns above. `UserId` is the legacy key name for a governed subject ID and may reference a human or NHI; APIs expose subject type explicitly. Extend `Identities` with `IdentityType`, `TechnicalOwnerId`, purpose, environment, lifecycle status, source authority, and discovery state. Require a technical owner for managed NHIs; discovered ownerless records remain visibly unresolved. Add catalog mapping/version references to package entitlements and grants. All additional tables carry `TenantId`, schema version, timestamps, and ETags; all key components follow the same opaque-ID encoding conventions.

| Table | PartitionKey | RowKey | Purpose and query path |
| --- | --- | --- | --- |
| `NhiCredentials` | `TenantId_SubjectId` | `CredentialId` | Credential type, provider/vault reference, last observed use, coverage, rotation/expiry, and dormant finding. List metadata for one NHI; never store the key or secret value. |
| `DiscoveryFindings` | `TenantId_RunId` | `FindingType_FindingId` | Orphan, title mismatch, missing manager/owner, confidence, source references, resolution owner, disposition, evidence. List findings for a discovery run. |
| `EntitlementCatalog` | `TenantId_AppId` | `EntitlementId_Version` | Raw permission reference, business name/description, risk, curator, approved mapping version. Point-read exact mapping used in a decision. |
| `UsageSummaries` | `TenantId_SubjectId` | `ResourceId_WindowId` | Last use, observation interval, source, freshness, coverage, peer signal/model version, and provenance. Query a subject's bounded summaries; derived evidence, not enforcement state. |
| `RoleCandidates` | `TenantId_MiningRunId` | `CandidateId` | Snapshot references, cohort, observed assignment/usage evidence, confidence, SoD simulation, owner decision, and activated role version. Store large memberships in bounded child rows or protected artifact references. |
| `Campaigns` | `TenantId` | `CampaignId` | Locked population reference/count, original deadlines, scope changes, assignment policy, exclusions, decision/verification metrics and projection watermark. |
| `ReviewItems` | `TenantId_CampaignId_ShardId` | `ReviewItemId` | Stable authoritative item key, subject/grant reference, current reviewer and assignment version, mapping/evidence versions, decision/reason/server time, original due date, and separate fulfillment state. Deterministic immutable shard assignment bounds campaign partitions; reviewer inbox is a projection. |
| `DeprovisioningConfirmations` | `TenantId_OperationId` | `VerificationTicks_ConfirmationId` | Review decision/grant, target, connector, attempt, verification method, observed effective access, verification time, and evidence URI/hash. Only successful absence verification produces a verified confirmation. |
| `CampaignHealth` | `TenantId_CampaignId` | `MetricOrAlertId` | Versioned completion/velocity rules, reviewer references, numerator/denominator, server times, alert disposition, and event watermark. Rebuildable projection, not the decision authority. |
| `SodRules` | `TenantId_RuleId` | `Version` | Toxic combinations, scope, detective/preventive mode, test evidence, approval, effective time, and current-version reference under conditional update. |
| `SodExceptions` | `TenantId_SubjectId` | `ExceptionId` | Rule/version, entitlement scope, justification, compensating controls and evidence, independent approvers, status, effective/expiry dates, review schedule, and predecessor ID for re-approval. |

`EntitlementGrants` represents assignment reasons with provenance and policy/request references; maintain a separate effective-access projection per subject/target entitlement with contributing grant IDs and observed target state. That projection supports reviews but cannot independently authorize grants or removals. Reviewer reassignment updates the stable review item conditionally, invalidates the previous assignment version, and refreshes inbox projections; stale reviewer decisions are rejected. Workload allocation changes across partitions use a durable reservation/recovery workflow, not an assumed cross-partition transaction.

### Durable command and fulfillment records

| Table | PartitionKey | RowKey | Purpose and query path |
| --- | --- | --- | --- |
| `GovernanceOperations` | `TenantId_SubjectId` | `operation_OperationId`, `approval_OperationId_StageId`, `reservation_ReservationId`, or `outbox_EventId` | Co-locate operation state, independent approval decisions, subject-level conflict reservations, and dispatch/audit intents where atomic updates are required. Store request hash, policy epoch, actor, deadlines, target state, and correlation IDs. Query one subject's bounded operation range. |
| `SourceAccounts` | `TenantId_ConnectorId` | `SourceAccountId` | Source-native immutable account reference, correlated subject, discovery checkpoint/version, attributes/provenance, and observed account status. Store source key mappings without assuming one account per subject or source. |

`GovernanceOperations` owns a command's transition and durable intent; `EntitlementGrants`, campaign inboxes, health metrics, and audit query rows may be independently updated projections. Make each authority explicit per state machine. A same-partition operation/outbox transaction does not atomically update a grant in another table. Hold an authoritative subject-level reservation through fulfillment and reconciliation of unknown connector outcomes; use fencing/version checks and reject stale workers before dispatch. Targets that cannot honor fencing still require serialized dispatch and outcome reconciliation before conflicting work proceeds. Administrative policy/exception changes must enter this coordination protocol. Test and fault-test this control before enabling concurrent preventive fulfillment; if it cannot meet throughput/correctness goals, approve a stronger coordination implementation before rollout.

Create tenant-scoped owner-to-system, owner-to-NHI, reviewer-inbox, discovery-finding-owner, current-catalog-version, campaign-population, and exception-expiry indexes for their bounded query paths; they are eventually consistent projections with reconciliation. Large evidence/telemetry/mining payloads belong in protected object storage referenced by the operational entities. Use ETags for decisions, ownership transfers, rule promotion, and exception approval. Enforce the 50-decision assignment target through an authoritative reviewer/campaign allocation record with conditional updates or same-partition transactions, not the health projection. Record approved deviations there.

Exception expiry is checked against trusted server time on every relevant decision; an expiry-index worker additionally triggers remediation and re-review. Preventive checks use current authoritative rule/exception state and the existing subject-level concurrency boundary, not a lagging index. Cross-table version checks alone are not atomic: coordinate rule/exception changes with in-flight fulfillment through the same authoritative policy gate or a strongly coordinated service and define which changes invalidate queued operations. Health aggregates deduplicate decision events, preserve original scope/deadline history, and are reconcilable to review items. Confirmation writes and grant/review projections use durable events and reconciliation; do not assume cross-table atomicity.

Use UTC ticks in a documented epoch and fixed width consistently; `LogId` is unique even for same-tick events. Table query intervals use inclusive lower and exclusive upper RowKey bounds and fan out over each relevant monthly partition. Do not rely on clock time alone for causal ordering. Delimiter-based range bounds must use the exact encoding rules and be tested for boundary cases.

Table Storage indexes only `PartitionKey` and `RowKey`. Efficient application-to-grants, campaign-to-items, approval inbox, external source-to-identity, expiry scheduling, and audit correlation queries need dedicated, tenant-scoped materialized lookup tables with their own partition/row keys, or a separately approved query service. Define their ownership, update/replay process, consistency lag, reconciliation, and deletion rules. For example, an expiry index can use `TenantId_YYYYMMDD` as partition and `ExpiryTicks_UserId_GrantId` as row key; a worker queries bounded due-time ranges and rechecks the authoritative grant before acting. Avoid unbounded scans on request paths. Source-to-identity mappings must detect conflicts and be rebuilt from authoritative state.

Plan for partition hotspots, service-specific throttling and limits, payload/entity size limits, pagination, and retry with jitter. Avoid sensitive data in keys and minimize properties. Version entities and maintain backward-compatible readers and migration/rollback plans. Service limits and key constraints must be verified against current Azure documentation for the chosen service.

### Data access, concurrency, and consistency

- Backend-only repositories use `@azure/data-tables` and managed identity via `@azure/identity`, with least-privilege data-plane RBAC where the selected service supports it. Browsers never receive account keys, connection strings, or direct storage write access. For Cosmos DB for Table, validate supported authentication and RBAC capabilities before service selection; use a securely managed alternative if necessary.
- On read-modify-write, retain the returned `ETag` and send a conditional update/delete with `If-Match`. On HTTP 412, reload, reauthorize, re-evaluate invariants, and retry only if safe; do not use wildcard ETags for governed state transitions. Use create-if-absent and stable idempotency keys to deduplicate commands.
- Entity group transactions are limited to operations within one table and one partition, subject to service limits. SoD reservation and conflicting pending requests must be co-located in a suitable subject partition or enforced by an equivalent strongly coordinated service. ETags on individual grants alone cannot prevent write skew across multiple rows.
- Persist a durable operation and outbox record atomically with the authoritative change when they share the same transaction boundary; otherwise design explicit recovery and reconciliation. Workers deliver at least once with idempotent event IDs, leases, bounded retries, and dead-letter escalation. Secondary projections and external connectors are eventually consistent; track intent, observed outcome, and compensating actions. There is no distributed transaction across Table Storage, external targets, and immutable audit storage.
- Audit evidence is an independent append-only pipeline to Azure Blob Storage with immutable WORM retention and restricted writers/readers; configure and lock a tested time-based retention policy or legal hold as required. Store canonical structured JSON, schema version, correlation/operation IDs, event ID, event time and ingestion time, actor, tenant, action, resource, decision, policy version, and outcome. Hash-chain batches or sign manifests and protect signing keys in a managed key service; periodically verify hashes and reconcile outbox/event counts with evidence and Table projections. Alert on missing or delayed evidence. Tamper evidence does not make an unprotected Table immutable.
- Gate privileged fulfillment on a durably recorded audit intent; if the immutable sink is temporarily unavailable, a bounded, protected durable outbox may buffer delivery under an approved policy. If durable intent cannot be recorded, fail closed. Monitor backlog and establish a maximum permitted delay and incident procedure.

## 7. Security, Privacy & Governance Standards

### Governance operating model

| Role | Accountable workflow and decision rights |
| --- | --- |
| Identity Governance Committee | Approves source authority, discovery readiness, rollout sequence, control risk appetite, detective-to-preventive promotion, and exception policy. Reviews campaign health, unresolved risk, ownership gaps, and material exception escalations. |
| Access Certification Managers | Plan scope/deadlines, enforce reviewer workload targets, assign independent reviewers/delegates, run micro-certifications, investigate velocity alerts, and escalate late decisions and unverified revocations. Cannot mark removal verified without evidence. |
| SoD Analysts | Curate toxic combinations, triage detective findings, validate false positives and role-mining candidates, simulate preventive impact, and assess exception justification and compensating controls. Rule authors do not independently approve their own promotion or exceptions. |
| Resource Owners | Approve business-readable catalog mappings, candidate roles, application access and recertification decisions; validate target-side removal and participate in scoped exception approval. |
| NHI Technical Owners | Accept ownership, document machine purpose/dependencies, review privileged access and credential dormancy, coordinate rotation/retirement, and transfer ownership. Independent resource-owner review remains required where policy demands it. |

Assign named people and authorized deputies to these roles per tenant, with documented escalation times and organizational separation of duties. Certification Managers route alerts and remediation to owners; unresolved material risks go to the committee. Committee approval does not grant blanket access or replace subject-level authorization.

### SoD progression and exception lifecycle

New SoD rules start in **detective mode**: evaluate discovered access and new activity, log toxic combinations, alert SoD Analysts, and create tracked remediation findings without a SoD-only hard block. Continue enforcing authentication, tenant isolation, eligibility, and any already validated preventive rules. Analysts run business-owner validation cycles, test positive/negative and concurrent cases, measure false positives and operational impact, and obtain committee approval before a versioned promotion to **preventive mode**. Thereafter request, approval, and fulfillment checks block conflicts without valid scoped exceptions. Audit mode changes and use explicit approved rollback; an unvalidated rule must not silently become preventive.

The formal exception workflow is `draft -> submitted -> assessed -> independently approved -> active -> expired/revoked/closed`, with rejection returning no authority. Every exception requires subject and entitlement/rule scope, explicit business justification, risk owner, documented compensating controls with evidence and responsible owners, independent resource-owner and authorized risk approval, an effective date, and a mandatory expiry no later than 12 calendar months after activation. Control failures, ownership changes, or material policy changes trigger re-evaluation and possible revocation. No requester or rule author may be the sole approver.

Send reminders and reassess controls before expiry. Re-approval requires a fresh assessment and new linked approval record, with each new term limited to 12 months; never extend by silently editing the old expiry. Expired/revoked exceptions cease authorizing conflicts immediately, even if a scheduler is delayed. For existing access, initiate tracked removal or remediation and verify the outcome; unresolved access remains a finding, not an implicitly extended exception. Detective findings may record documented risk acceptance through this workflow but do not require exceptions merely to avoid a block that detective rules do not impose. Break-glass controls may be stricter and shorter-lived; they cannot bypass this exception lifecycle or the maximum term.

### Authentication and authorization

- Use OAuth 2.0 authorization code with PKCE and OIDC for the SPA; validate issuer, audience, signature, expiry, tenant, and scopes/roles at the backend. Delegate SAML 2.0 federation to the IdP where required; do not treat SAML as an API authorization protocol. Define token lifetime, logout, session revocation, secure browser storage, and CSRF controls for any cookie-based session. No client secrets in the SPA.
- API authorization accepts an access token issued for the zbig API, never an ID token or browser-reported MFA flag. Step-up uses the IdP's supported authentication-context/claims challenge and server-verifiable assurance/freshness evidence; document provider-specific claim semantics and test replay and downgrade attempts. Requesting a role or completing an interactive login is not by itself proof of fresh MFA.
- Apply Zero Trust: explicitly authenticate and authorize every request and resource, use least privilege, and evaluate tenant, actor, subject, resource, action, device/risk, and time where relevant. Enforce RBAC and ABAC server-side, including deny-by-default and mode-aware SoD as defined above. Record policy versions and decision rationale; protect policy administration with independent approvals.
- Use managed identities for supported Azure service-to-service authentication; minimize privileges, use separate identities for API, worker, connector, and audit writer, and isolate administrative roles. Store unavoidable third-party connector secrets in Azure Key Vault with rotation and access monitoring. PIM/PAM and on-premises agents require narrowly scoped credentials and network paths.

### Encryption, privacy, and audit

- Enable Azure Storage Service Encryption at rest; evaluate customer-managed keys, key rotation, backup encryption, and regional requirements with the data owner. Require TLS 1.3 for client-facing and service-to-service connections where the chosen Azure services and clients support it. Verify and enforce the negotiated protocol at every hop; where a managed endpoint cannot enforce TLS 1.3, document the exception, approved compensating controls, and remediation before production. Do not assume a Storage account TLS minimum setting guarantees TLS 1.3.
- Minimize identity attributes, restrict sensitive HR and health-related data, define lawful purpose and retention, apply tenant isolation, and redact logs/telemetry. Establish deletion, legal hold, export, and data-subject workflows; immutable retention and deletion obligations need explicit legal review.
- Treat usage and reviewer-velocity telemetry as sensitive behavioral data: restrict access to authorized governance roles, document purpose and retention, expose provenance and limitations, and provide human investigation before adverse conclusions. NHI inventories and secret references are sensitive too; credential values never enter cards, analytics, Table entities, or audit logs.
- The immutable structured JSON pipeline in section 6 is the audit source of truth. Restrict access and retention changes, separate duties between administrators and auditors, alert on sink failures and tampering, and test evidence restoration and export.
- Protect the SPA and APIs with appropriate CSP, security headers, input validation, rate limits, secure dependency and secret scanning, connector egress restrictions, and vulnerability management. Define threat models and incident response for compromised identities and connectors.

### Standards and assurance

- Align identity proofing, authentication, and federation choices to [NIST SP 800-63-4](https://csrc.nist.gov/pubs/sp/800/63/4/final) and applicable 800-63A/B/C-4 assurance requirements. Select and document IAL, AAL, and FAL based on risk; an MFA checkbox alone does not establish a particular assurance level.
- Use [NIST SP 800-18 Rev. 2](https://csrc.nist.gov/pubs/sp/800/18/r2/final) to develop system security, privacy, and cybersecurity supply chain risk management plans, including system boundary, control ownership, implementation, assessment, and ongoing authorization. Map controls to applicable organizational frameworks and evidence owners.
- SOC 2, ISO 27001, HIPAA, and FISMA applicability depends on the organization, scope, contracts, and assessment. Conduct independent control assessments; do not imply compliance or authorization from implementing this blueprint.

## 8. Phased Implementation & Rollout Roadmap

Each phase includes threat modeling, automated unit/integration tests, accessible UI checks, observability, documentation, and a security review. Deploy first to an isolated non-production tenant with synthetic identities, then pilot with limited real users and controlled rollback. Promote only after the listed exit gates and organizational approval.

### Pre-rollout gate: Identity Discovery Phase

Run the read-only discovery baseline from section 2 before role modeling, automatic access changes, or enforcement promotion. Reconcile HRMS, AD, SaaS, and NHI inventories; assign finding owners and validate source authority, technical ownership, title mismatches, and missing managers. The committee signs off coverage and residual risk. Repeat discovery/reconciliation during every wave. This readiness gate is not a fifth engineering phase and does not delay urgent external PAM/MFA/JIT incident containment.

### Four engineering phases

Engineering phases group technical dependencies, not an immutable order of business rollout. Deliver the minimum safe review and verified-revocation capability from phase 4 early when a selected rollout requires reviews first; similarly pull self-service or SoD slices forward only with their storage, authorization, approval, evidence, and connector prerequisites. Feature flags never relax foundational controls.

| Phase | Deliverables | Exit criteria |
| --- | --- | --- |
| **1. Task Card UI Foundation & Azure Storage** | Scaffold React/MUI shell, `CardHook`, dependency/progress logic, accessibility, scoped persistence, and URL restore. Build authenticated APIs, tenant authorization, Table schemas/ETags, operations/audit foundation, and read-only HRMS/AD/SCIM/cloud inventories. Add discovery findings, NHI owner assignment, catalog-description schema, and usage-coverage contracts; establish governance roles and CI/CD. | Card/accessibility, tenant isolation, and concurrency tests pass; discovery coverage and source authority are accepted; ownerless NHIs are flagged; immutable evidence is verified; infrastructure and threat model are approved. |
| **2. JML Lifecycle Automation & Entitlement Catalog** | Add Workday/event ingestion, human/NHI lifecycle cards, ownership transfer, External User/credential expiry, business-readable catalog, observed-access role candidates, self-service and independent approvals. Add mode-aware detective SoD findings, basic exception lifecycle, connector operations, and effective-access verification. | Duplicate/out-of-order events and connector failures recover; owner changes and dormant-credential investigations are tested; role candidates have owner/SoD validation; approvals, detective alerts, and verified removal work end to end; existing preventive rules remain enforced. |
| **3. PIM Elevation & Dynamic Authorization** | Add PIM cards, fresh step-up MFA, provider-enforced JIT expiry, PAM integration, expanded ABAC, validated preventive SoD promotion, and fully governed exception/re-approval controls. Extend privileged machine-access governance. | Provider expiry works during zbig outage; concurrent conflicts and stale/expired exceptions cannot bypass preventive controls; 12-month maximum and independent approvals are tested; committee approves rule validation and promotion evidence. |
| **4. Access Certification, Outlier Detection & ITDR Telemetry** | Complete recurring human/NHI certifications, bounded assignments and micro-certifications, usage/outlier cards, campaign health and velocity alerts, verified-revocation tracking, audit exports, and ITDR exchange. Minimum review slices may be delivered earlier per rollout strategy. | At least 95% on-time decisions targeted and measured on locked scope; 50-decision reviewer target or approved deviations verified; velocity alerts produce investigation tasks; all revoke decisions have tracked operations and successful cases have authoritative confirmations; failures stay open; telemetry limitations, retention, and recovery are tested. |

### Adaptive business rollout sequences

Select and document one sequence per tenant or business wave using organizational triggers and committee approval. These sequences prioritize capability adoption, not permission to bypass engineering prerequisites. "SoD" in a business sequence means its broader rule rollout: baseline authorization, any existing preventive controls, independent approvals, and audit remain mandatory throughout. New rules always pass through detective validation before preventive promotion.

| Strategy and organizational trigger | Tailored sequence | Execution safeguards |
| --- | --- | --- |
| **Default Sequence**: balanced modernization | Access Reviews -> Lifecycle Automation -> Granular Entitlements -> Self-Service -> SoD -> PIM | Start with discovered inventory and minimally curated business descriptions plus verified removals; deepen catalog granularity and mining later. Validate SoD in detective mode before hard blocking. |
| **Risk-Containment-First**: post-incident | PAM/MFA/JIT Containment -> Access Reviews -> Self-Service | Use existing external IAM/PAM/PIM controls for immediate containment while discovery proceeds. zbig JIT still requires validated provider expiry and authorization; emergency containment does not depend on a new platform build. |
| **Compliance-Deadline-First**: fixed audit date | Access Reviews + SoD Rules (Detective Mode) -> Lifecycle Automation | Prioritize attributable evidence, campaign health, known-gap disclosure, and verified revocations. Detective findings demonstrate monitoring, not preventive enforcement or a compliance guarantee. |
| **Operational-Relief-First**: IT fulfillment bottleneck | Lifecycle Automation + Self-Service Catalog -> Granular Governance | Automate only reconciled, low-risk packages with independent approvals and baseline policy; expand granularity and preventive rules after measured validation. |
| **Business-Momentum-First**: stakeholder alignment | Visible Access Reviews + Self-Service Request Portal -> Deep SoD Policy Controls | Deliver understandable cards, usage evidence, and accountable fulfillment early; use detective feedback to build consensus before promoting deeper preventive policy. |

For every wave, assign committee sponsor, Certification Manager, SoD Analyst, resource owners, and NHI technical owners; record scope, rule modes, exception inventory, metrics, and rollback criteria. Track decision completion and verified removal separately, investigate velocity alerts, and remediate unresolved discovery findings before expanding automation.

### First production-shaped vertical slice and verification gates

Before expanding the feature catalog, deliver one real test-tenant flow: discover a SaaS account and its mapped entitlement, assign an independent reviewer, render usage-aware evidence in an expandable card, record revoke, execute the connector operation, verify effective access removal, and retrieve immutable evidence. Refresh mid-operation and reopen the dashboard to prove work resumes from server state. This first delivery validates the ZenInstaller interaction model applied to IGA end to end; it is not a visual-only dashboard milestone.

Use Vitest for prerequisite/progress, policy, transition, and persistence functions; React Testing Library for shared card contracts; Playwright with axe for role-scoped browser flows and accessibility. Run repository/connector integration tests against Azurite where supported and an actual isolated Azure environment for managed identity, ETags/transactions, service-specific behavior, and immutable retention. Test the chosen SCIM provider's real capabilities; emulators cannot establish production equivalence.

Required regression scenarios include cross-tenant/object access denial, reviewer reassignment races, refresh/context changes, repeated commands/events, out-of-order HR events, overlapping grant reasons, parallel toxic requests, policy/exception expiry during fulfillment, connector timeout after a successful target write, worker restart/lease loss, audit outage, failed read-back, and provider-side PIM expiry during a zbig outage. Add capacity tests for realistic inventory, campaign size, pagination, partition hotspots, and polling load. Record measured results and owners for unresolved risks; a keyword checklist or syntactically valid diagram is not evidence that these behaviors work.

**Release gates:** exercise disaster recovery and immutable evidence restoration; verify accessibility and tenant isolation; measure provisioning and deprovisioning latency, failure backlog, review completion, and audit delivery lag against approved targets. Complete security/privacy plans, connector ownership, support runbooks, change control, and formal go-live approval. Use feature flags and reversible configuration; do not roll back by silently restoring revoked privileges.
