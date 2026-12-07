# Microsoft Entra ID Governance Implementation Specification

Status: proposed | 24 November 2026 | Audience: identity architects, security engineers, and implementers

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

This specification extends [the zbig blueprint](initial_blueprint.md). It describes a target design, not deployed functionality. The numbered citations in the request did not include source URLs; links below identify the actual Microsoft documentation used. Validate tenant, national cloud, SKU, API availability, service limits, and preview status before deployment. Examples use the global cloud and Microsoft Graph v1.0 unless noted.

## 1. Entra ID Architecture Overview & Topology

### Context and ownership

```mermaid
C4Context
    title zbig and Microsoft Entra ID Governance
    Person(user, "Internal User or External User", "Requests and uses access")
    Person(reviewer, "System Owner, Manager or resource owner", "Reviews and approves access")
    Person(operator, "IGA operator", "Configures and monitors governance")
    System_Boundary(zbig, "zbig IGA") {
        System(portal, "React portal", "Untrusted presentation client")
        System(api, "API and durable workers", "Authorization, policy, orchestration, reconciliation")
        SystemDb(state, "Azure Table Storage and immutable evidence store", "Operational state and immutable evidence")
    }
    System_Ext(entra, "Microsoft Entra ID Governance", "Inbound provisioning, lifecycle, entitlement, reviews and PIM")
    System_Ext(ad, "On-premises Active Directory", "Provisioning agent and designated OUs")
    System_Ext(resources, "Applications, groups and SharePoint", "Governed resources")
    System_Ext(logic, "Azure Logic Apps", "Authenticated custom extension")
    System_Ext(training, "Training system", "Completion status and evidence")
    System_Ext(analytics, "Azure Data Explorer", "Governance reporting")
    System_Ext(monitor, "Azure Monitor and Sentinel", "Security telemetry and retention")
    Rel(user, portal, "Requests access")
    Rel(reviewer, portal, "Approves and reviews")
    Rel(operator, portal, "Monitors operations")
    Rel(portal, api, "Authenticated tenant-scoped commands")
    Rel(api, entra, "Authorized identity data")
    Rel(api, state, "Persists decisions and evidence")
    Rel(api, entra, "Graph API commands and reconciliation")
    Rel(entra, ad, "Agent provisions hybrid identities")
    Rel(ad, entra, "Cloud Sync synchronizes identities")
    Rel(entra, resources, "Assignments and lifecycle actions")
    Rel(entra, logic, "Authenticated extension callout")
    Rel(logic, training, "Checks training completion")
    Rel(logic, entra, "Graph resume action")
    Rel(api, analytics, "Normalized, authorized snapshots")
    Rel(entra, monitor, "Diagnostic logs")
```

The TypeScript Azure Functions API and durable workers enforce tenant-scoped RBAC/ABAC, coordinate policy and approvals, issue Graph/ARM requests through capability-specific managed identities, and store intent, operation state and immutable evidence. Entra remains authoritative for directory objects, native assignments, reviews, and PIM enforcement. Analytics is a delayed read model.

Use separate managed identities for inbound upload, entitlement orchestration, review collection, analytics, and the Logic App. Grant least-privilege app permissions with administrator consent or supported catalog-scoped roles, not broad tenant roles by default. Restrict resource access, encrypt data, use private connectivity where supported, and record actor, tenant, policy version, operation, provider correlation ID and outcome without storing tokens or TAPs. Administer through privileged roles, approval, change control, and audited break-glass accounts.

### Lifecycle flow and boundaries

```mermaid
flowchart LR
    V[Source HR or identity record] --> B[Submit SCIM bulk upload]
    B --> P[Entra provisioning job]
    P -->|Cloud-only| E[Entra user]
    S[Provisioning agent and Cloud Sync] -->|Hybrid identity| E
    E --> L[Lifecycle workflows]
    L --> J[Joiner tasks]
    L --> M[Mover tasks]
    L --> X[Leaver tasks]
    J --> R[Reconcile and record evidence]
    M --> R
    X --> R
```

Configure the supported Lifecycle Workflows triggers and scopes for hire dates, leave dates and supported attribute-change events; an arbitrary status event is not itself a universal native trigger. Normalize status and dates into supported directory attributes and schedule workflows, or initiate a separately authorized on-demand/custom orchestration when native triggers cannot express the requirement. Test event delays, time zones, missing dates, rehires and duplicate changes. An emergency leaver path must meet the approved security SLA independently of scheduled workflow evaluation.

| Stage | Required behavior | Ownership and safeguards |
| --- | --- | --- |
| Joiner | Validate record, manager and start date; perform approved identity verification; send welcome email; create a short-lived, preferably one-use TAP and deliver to the manager through the supported task. | Identity verification tasks may be preview/beta and require separate enablement and risk approval. TAP requires an enabled policy, eligible user, populated manager and manager mail; its start follows hire date. Verify recipient and use an approved secure delivery process. Never log the TAP. Welcome email requires user mail. |
| Mover | Recalculate approved birthright and requested grants, notify manager, apply new grants and remove obsolete assignments after approved overlap. | Compare effective access and assignment provenance, recheck SoD, and verify removal; a changed title alone is not authorization. |
| Leaver | Disable sign-in at the authoritative directory, revoke refresh tokens, cancel requests, remove package assignments, supported group memberships and app grants, then delete after the approved retention/hold period. | For synchronized users configure and verify the supported on-premises task or disable AD at source; cloud-only changes may be overwritten. Native group tasks exclude dynamic, mail-enabled and role-assignable groups. Enumerate app grants and unsupported groups with authorized connectors; escalate residual access. Revocation does not guarantee immediate termination of all access tokens or third-party sessions. Legal holds, privileged account restrictions, and rehire checks gate deletion. |

Configure `continueOnError` per task: blocking dependencies must not silently proceed, while independently required containment actions should still run and report failures. Track desired versus observed state and reconcile provider outcomes. Lifecycle package-assignment tasks may bypass configured approval unless the tenant enables enforcement for admin direct assignments; validate the setting before use. Source: [Lifecycle task catalog](https://learn.microsoft.com/en-us/entra/id-governance/lifecycle-workflow-tasks).

### Prerequisites and rollout

- Confirm eligible per-user licensing: inbound provisioning requires Entra ID P1/P2 or Governance; Lifecycle Workflows, automatic assignment and request custom extensions require Entra ID Governance or Entra Suite; individual access-review and PIM capabilities have their own licensing rules. Validate Microsoft licensing terms for affected users, guests, and administrators.
- Register enterprise provisioning apps and connector identities per tenant/source; approve directory attribute authority, retention, privacy, and cloud/region support. Obtain admin consent and limit AD service-account rights to approved OUs and attributes.
- Deploy in order: read-only discovery and correlation; pilot cloud provisioning; hybrid test OU; lifecycle and access packages in a nonproduction tenant; reviews and SoD simulation; PIM/Conditional Access report-only pilot; staged production rollout. Hold production automation until owners approve mapping, policy, evidence, recovery and negative-path tests.
- Establish SLOs for upload-to-provision, leaver disable, entitlement reconciliation, review completion and log delivery. Alert on stale feeds, provisioning quarantine, sync/agent outages, failed extensions, failed revocation, expired reviews, and ingestion lag. Exercise rollback, recovery, and break-glass procedures.

## 2. API-Driven Inbound Provisioning & Payload Specifications

### Input contract and matching

Implement backend adapters for authenticated APIs, encrypted flat-file/CSV drops and read-only parameterized SQL extracts. For each source record normalize `tenantId`, source, immutable employee ID, source event ID/version, effective timestamp, names, manager ID, employment status, department, title, hire/leave dates and source freshness. Define schema versions, column encoding, SQL watermarks and delete/tombstone semantics. Reject untrusted sources, malformed records, duplicate IDs and stale or out-of-order versions to a restricted exception queue; encrypt and restrict staging files and database credentials.

Map a stable, tenant/source-scoped ID to SCIM `externalId` and Enterprise User `employeeNumber`, then map the configured matching source to Entra `employeeId` for cloud identities or an approved AD attribute for hybrid identities. Preflight uniqueness in source and target; stop ambiguous matches and never match by mutable email alone. Configure priority and target mapping explicitly in the provisioning app and test create, update, rehire, duplicate and manager resolution. `manager.value` is the manager's source `externalId`, not a manager UPN.

| Mapping | Example | Requirement |
| --- | --- | --- |
| Direct | Enterprise `employeeNumber` to `employeeId`; department to `department` | Configure a unique matching precedence and authority. |
| Constant | Approved employee type or target-specific domain value | Use only where correct for every in-scope record. |
| Expression | Derive approved UPN or AD account-disabled value from validated inputs | Use supported Entra mapping expression syntax; check collision, null behavior, lifecycle dates and authority before enabling. |
| Custom extension | `urn:contoso:employee:HireDate` to supported hire-date attribute | Extend the provisioning source schema and mappings; verify type and format in the tenant. |

Provisioning does not automatically infer these mappings from the payload. Send a complete record for both full and delta batches. With the optional clear-attribute feature, null, empty, or omitted mapped attributes can clear target data; leave it disabled until omission semantics and destructive changes are tested.

### Provisioning setup and upload

1. Create the gallery app **API-driven inbound user provisioning to Microsoft Entra ID** for cloud-only, or **API-driven inbound user provisioning to on-premises Active Directory** for hybrid. Set provisioning to Automatic, configure mandatory notification email, source scope, mappings and matching, then start the job in listen mode. Record the service principal object ID, job ID and provisioning endpoint displayed by Entra. Restarting a job can purge pending payloads; reconcile first.
2. For hybrid, install and register the Microsoft Entra provisioning agent on supported Windows Server, configure its AD domain, least-privilege AD permissions and default target OU, test connectivity, and monitor redundant agent health. Configure separate Entra Connect Cloud Sync for the same in-scope OUs and necessary attributes; verify source anchor, matching, filtering and lifecycle date propagation. AD provisioning and Cloud Sync are distinct stages, not one atomic write. Avoid concurrent cloud-only creation of the same employee.
3. Give the upload managed identity `SynchronizationData-User.Upload.OwnedBy` and required ownership where feasible; otherwise use `SynchronizationData-User.Upload` with admin consent. Grant a separate collector `ProvisioningLog.Read.All` as required. Confirm permission/ownership in the target tenant. Upload only to the selected source's configured job.

The requested `/scim/v2/bulk` describes a SCIM-style bulk payload, not the Microsoft Graph endpoint. Use the actual job-specific endpoint copied from Entra, represented by:

```http
POST https://graph.microsoft.com/v1.0/servicePrincipals/{servicePrincipalId}/synchronization/jobs/{jobId}/bulkUpload
Authorization: Bearer <access-token>
Content-Type: application/scim+json
```

Illustrative payload. The custom namespace and all mappings must be configured first; production records must contain every attribute required by the configured source schema and mappings.

```json
{
  "schemas": ["urn:ietf:params:scim:api:messages:2.0:BulkRequest"],
  "Operations": [
    {
      "method": "POST",
      "bulkId": "HR-10042",
      "path": "/Users",
      "data": {
        "schemas": [
          "urn:ietf:params:scim:schemas:core:2.0:User",
          "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User",
          "urn:contoso:employee"
        ],
        "externalId": "HR-10042",
        "userName": "programmer@example.com",
        "name": {"givenName": "Programmer", "familyName": "Example"},
        "displayName": "Example Programmer",
        "title": "Senior",
        "active": true,
        "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User": {
          "employeeNumber": "HR-10042",
          "department": "Marketing",
          "manager": {"value": "HR-10001"}
        },
        "urn:contoso:employee": {
          "HireDate": "2026-12-01T09:00:00Z"
        }
      }
    }
  ],
  "failOnErrors": null
}
```

Each operation is `POST /Users` even when the matching record already exists; the provisioning job determines create/update/enable/disable from mappings. Maximum 50 operations per request. A `202 Accepted` with a `Location` header means queued, not provisioned; poll the linked provisioning logs, correlate individual records and verify target state and subsequent Cloud Sync. `bulkId` is a batch correlation value, not a documented idempotency key. Persist batch/body hash, source version, Graph request IDs and record outcomes; on timeout mark outcome unknown and reconcile before replay. Serialize updates per tenant/source identity to avoid older retries overwriting newer records. Retry only transient errors with jitter and `Retry-After`, dead-letter permanent failures, and alert on stuck records. Current Microsoft pages describe inconsistent short-window limits; conservatively pace below 40 calls per five seconds and obey live throttling and current tenant daily quotas.

Sources: [inbound concepts and limits](https://learn.microsoft.com/en-us/entra/identity/app-provisioning/inbound-provisioning-api-concepts), [configure provisioning](https://learn.microsoft.com/en-us/entra/identity/app-provisioning/inbound-provisioning-api-configure-app), [bulkUpload API](https://learn.microsoft.com/en-us/graph/api/synchronization-synchronizationjob-post-bulkupload?view=graph-rest-1.0).

## 3. Entitlement Management & Logic App Custom Extension Workflow

### Packages, policies and SoD

Define catalogs and access packages with owner-approved Entra security/Microsoft 365 groups, enterprise application roles, and supported SharePoint Online site roles. Represent each governed Entra enterprise application by its tenant-local service-principal object ID in a separate system registry; keep it distinct from the app-registration application ID, package, business role, group, and entitlement. Assign one accountable System owner and optional explicit delegates per system, and scope owner worklists and actions to those assignments. Register each resource in its catalog, validate target ownership and supported resource role, and assign named owners. Maintain risk, expiration, assignment provenance and resource IDs. Default requestable packages to independent manager and resource-owner approvals, approved delegation, justification and expiration. Missing or self-approvers route to independent delegates; unavailable mandatory policy fails closed.

For approved low-risk birthright packages only, configure an automatic assignment policy using the Entra dynamic membership rule below. Enforce eligibility and SoD before enabling, simulate population changes, and use automatic removal with an approved delay for out-of-scope users. Automatic policies do not inherit zbig's request approval gate; do not use them when a synchronous mandatory SoD check cannot be guaranteed. Model conflicts and route those packages through zbig-controlled requests instead. Default to one automatic policy per package; multiple policies must not overlap or transition between scopes. Entra creates a managed dynamic security group for evaluation; do not repurpose it. `memberOf` auto-assignment rules are quarantined from 3 November 2026. Evaluation is asynchronous, and documented scope limits must be tested.

```text
(user.department -eq "Marketing") and (user.jobTitle -eq "Senior")
```

Configure native incompatible access packages/groups where supported, but do not assume they cover direct grants, inherited memberships, existing assignments, all auto-assignment paths, or concurrent approvals. zbig's versioned SoD engine evaluates package and effective-entitlement conflicts, pending approved operations and approved exceptions at request, approval and immediately before fulfillment. Serialize or reserve conflicting operations per subject; reconcile all assignment paths, detect out-of-band bypasses, and alert. Exceptions require independent approval, scope, expiry and compensating controls. If any grant path cannot enforce a preventive rule, explicitly restrict it or classify the control as detective.

### Launch and wait sequence

```mermaid
sequenceDiagram
    autonumber
    actor Requester
    participant Z as zbig API and policy
    participant E as Entra entitlement management
    participant L as Logic App
    participant T as Training system
    participant A as Approver
    Requester->>Z: Submit package request
    Z->>Z: Authorize, check eligibility and SoD, reserve
    Z->>E: Create assignment request
    E->>L: Authenticated request-created callout
    L-->>E: Accept callout
    E->>E: Wait for callback
    L->>T: Query training completion
    T-->>L: Completion status and evidence reference
    alt Verified and policy permits
        L->>E: POST resume with context and stage instance
        E-->>L: 204 No Content
        E->>A: Request approval with extension detail
        A-->>E: Decision
        E-->>Z: Assignment status for reconciliation
        Z->>Z: Verify effective assignment and record evidence
    else Missing, failed, or timed out
        L->>Z: Record failure and escalate
        Note over L,E: Deny only at a supported stage. Otherwise do not resume.
        E-->>Z: Failure or waiting state, not a grant
    end
```

Create a catalog **request workflow** custom extension, attach a supported Consumption Logic App, choose **Launch and wait**, and attach it at request creation when context is needed before approval. Set a bounded timeout (maximum documented 14 days), alerts and ownership. Request-created, approved, granted and removed are supported request stages; pre-expiration extensions do not support launch and wait. Configure the current V2 proof-of-possession callout security and validate the sender/endpoint using the supported integration. Do not expose a generic unauthenticated webhook or log trigger secrets. Give the Logic App a system-assigned managed identity and assign its service principal the catalog-scoped **Access package assignment manager** role; this supported app-only role is an alternative to broad `EntitlementManagement.ReadWrite.All` application permission, not a Graph permission of that name. Grant external-system read scope separately.

Use `assignmentRequestId`, stage and `customExtensionStageInstanceId` from the actual callout, store a durable deduplication key, and query the training system with a stable subject ID. Send only a concise, non-sensitive completion summary in `customExtensionStageInstanceDetail`; Microsoft displays it to approvers. Guard against duplicate callouts, stale instances and repeated callbacks. A timeout/failure must not be presented as approved; alert and reconcile actual request state. Verify any deny behavior at the selected stage against current service documentation: Microsoft sources have conflicting descriptions of `assignmentRequestCreated` denial. Do not rely on that denial path without a tenant test; otherwise let the request fail/expire and escalate. Disable the Logic Apps HTTP asynchronous pattern for this resume call.

```http
POST https://graph.microsoft.com/v1.0/identityGovernance/entitlementManagement/assignmentRequests/{requestId}/resume
Authorization: Bearer <managed-identity-graph-token>
Content-Type: application/json
```

```json
{
  "source": "zbig.TrainingCheck",
  "type": "microsoft.graph.accessPackageCustomExtensionStage.assignmentRequestCreated",
  "data": {
    "@odata.type": "microsoft.graph.accessPackageAssignmentRequestCallbackData",
    "stage": "assignmentRequestCreated",
    "customExtensionStageInstanceId": "957d0c50-466b-4840-bb5b-c92cea7141ff",
    "customExtensionStageInstanceDetail": "Required training completed."
  }
}
```

Replace the example instance ID with the actual callout value. Resume applies only while `WaitingForCallback`; `204` confirms acceptance of the resume action, not approval or successful provisioning. Retry transient errors within the timeout and query state after uncertain responses. Confirm fulfillment by reading the resulting assignment and resource state, recording partial failures and removal verification separately.

Sources: [automatic assignment](https://learn.microsoft.com/en-us/entra/id-governance/entitlement-management-access-package-auto-assignment-policy), [Logic Apps extensions](https://learn.microsoft.com/en-us/entra/id-governance/entitlement-management-logic-apps-integration), [resume API and permissions](https://learn.microsoft.com/en-us/graph/api/accesspackageassignmentrequest-resume?view=graph-rest-1.0).

## 4. Access Review & ML Decision Helper Configuration

### Campaigns and fulfillment

| Scope | Native review surface | Proposed configuration |
| --- | --- | --- |
| Microsoft 365 groups and Teams | Group/Teams access review | Quarterly owner review; verify Teams membership is represented by its group and account for nested, dynamic and indirect access. |
| Enterprise applications and app roles | Application assignment review | Quarterly or risk-based review of supported direct and group assignment paths; inspect effective role separately. |
| Directory and Azure resource roles | PIM access review | Review eligible and active assignments where supported; verify PIM-specific reviewer and multi-stage support rather than assuming group review settings apply. |
| Access packages | Entitlement management review | Review package assignments and expiration; revoke only the applicable provenance, then verify resource access. |
| Guests | Guest-only group review | Manager or owner review with explicitly approved tenant-wide block/delete action where appropriate. |

Configure recurrence, scope, reviewers, fallback, deadlines, justification, reminders, auto-apply and no-response behavior per risk policy. Multi-stage reviews can be used only for eligible resource types and settings; verify tenant support for each matrix row and implement independent zbig stages where unsupported. Snapshot campaign membership, reviewer assignments, original deadline and policy version. Enforce a maximum of 50 decisions per reviewer per campaign across all batches; route documented exceptions to a Certification Manager. Monitor aggregate concurrent workload across campaigns separately. Preserve decisions separately from provider fulfillment: `revoke-decided -> removal-pending -> verification-pending -> verified-revoked`. Read back effective access after propagation; another package, group or direct assignment can retain access. Log and escalate incomplete or unsupported remediation. Approval and no-response defaults require explicit owner approval; do not equate missing telemetry with inactivity.

### Recommendations and affiliation

Enable native decision helpers where supported and licensed. Microsoft documents a native inactivity recommendation based on 30 days, evaluated at review start: tenant sign-in for group reviews and application activity for application assignment reviews. It is a point-in-time recommendation, not continuously refreshed or a general resource-use measure. For configurable 30-360 day windows, implement a separate zbig advisory calculation from approved telemetry with source, last successful event, retention/coverage interval, freshness and known gaps. Show `unknown` when the entire chosen window is not covered; never label a missing event inactive.

Native user-to-group affiliation uses organizational reporting distance, requires manager hierarchy, applies to group reviews and excludes groups over 600 users; it requires Governance licensing. Treat Microsoft recommendation and rationale as provider output when exposed by supported APIs, and display unavailable when not. Microsoft does not promise to expose raw distances or a particular Z-score. An optional **zbig** model may compute average graph distance `d` from each user to other group members, then `z = (d - mean(d)) / standardDeviation(d)` for a documented peer cohort; it is not Microsoft's algorithm. Suppress scores for missing/cyclic/disconnected hierarchies, small cohorts, zero variance or stale data; version the model and threshold, measure quality and bias, and explain outliers. Human decisions remain authoritative; never auto-revoke based only on an ML signal. Protect organizational and sign-in data with least-privilege reviewer access.

### Stale guest remediation

After inventorying external and direct application/SharePoint/Azure access, create a guest-only group review for a population explicitly approved for tenant-wide removal. Enable automatic application of decisions and select **Block users from signing in for 30 days, then remove user from the tenant**. This action blocks/deletes the guest regardless of other access; it is not merely a group-removal action. Blocking does not immediately remove existing resource assignments. The review remains in applying state during the 30 days and its settings/results are not available in the normal review experience; collect evidence before application and monitor directory state independently. Record Manager notifications, approved exceptions, legal holds and recovery runbooks, then verify both block and eventual deletion. Do not run a competing zbig deletion timer. Select a different action when only one resource should be revoked.

Sources: [review overview and licensing](https://learn.microsoft.com/en-us/entra/id-governance/access-reviews-overview), [decision helpers](https://learn.microsoft.com/en-us/entra/id-governance/review-recommendations-access-reviews), [guest review and deletion](https://learn.microsoft.com/en-us/entra/id-governance/access-reviews-external-users).

## 5. PIM & Conditional Access Policy Matrix

PIM enforces provider-side activation duration and expiry; zbig records eligibility, request, approval, activation and observed deactivation but does not replace PIM. Use eligible rather than standing privilege where feasible. Specify maximum durations, justification, ticket and approval in PIM role settings; ensure approvers are independent and require a fresh provider-enforced authentication challenge where supported.

| Target | PIM scope and activation | Authentication and CA | Validation and caveats |
| --- | --- | --- | --- |
| Entra directory roles | Eligible role at directory or supported administrative-unit scope; example maximum 1 hour, approval and justification for privileged roles. | Use the supported PIM activation Conditional Access authentication-context integration to require a phishing-resistant authentication strength such as FIDO2. Add compliant-device and named-location requirements in that CA policy when supported. | Test activation from compliant/noncompliant devices and trusted/untrusted locations. CA authentication context must be correctly bound to the PIM role; the PIM MFA setting alone is not a FIDO2 requirement. |
| Azure resource roles | Eligible Azure RBAC role at management group, subscription, resource group or resource scope; bounded activation and approval. | Enforce supported PIM activation authentication-context controls where available; separately protect Azure management sign-ins with CA for Azure management and approved device/location conditions. | Verify actual resource-scope support and effective Azure RBAC. A management-plane CA policy is not proof every activation or existing resource session is constrained. |
| Privileged groups | Eligible PIM for Groups membership/ownership with approved duration and separate group controls. | Use supported PIM for Groups activation authentication context where available, plus CA at the protected application/resource. | Confirm group eligibility and role-assignable group restrictions; inherited access and app tokens can outlive group deactivation. |

Implement separate CA policies by scope, not a claim that one rule universally binds all three PIM resources. Authentication contexts, token claims, device support and CA enforcement depend on resource and cloud capabilities; validate per scenario in a test tenant. Start policies in report-only mode, use What If and actual sign-in/activation tests, then roll out in stages. Protect and monitor at least two emergency access accounts with documented narrowly scoped exclusions and independent authentication; exclusions are risk-accepted and tested. A compliant device is not automatically a trusted location, and a network location alone does not establish device trust. Test service principals and automation separately because user CA policies do not universally govern workload identities.

Monitor activation, denial, approval, expiry, active assignment drift and emergency access. Graph PIM directory-role and group APIs and Azure Resource Manager PIM APIs are distinct; grant and consent the least-privileged operation-specific permissions after confirming API and scope. On expiry verify the provider assignment is inactive and separately investigate residual sessions and downstream access. Sources: [PIM overview](https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/pim-configure), [Conditional Access authentication context](https://learn.microsoft.com/en-us/entra/identity/conditional-access/concept-conditional-access-cloud-apps#authentication-context), [PIM role settings](https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/pim-how-to-change-default-settings).

## 6. Azure Data Explorer KQL Analytics & Reporting Pipeline

### Collection and data model

Implement scheduled, managed-identity PowerShell or Python collectors as a separate read-only integration from the authorization workers. Use Graph `GET /v1.0/identityGovernance/entitlementManagement/assignments`, `GET /v1.0/users` with explicit `$select`, and `GET /v1.0/users/{id}/manager` where authorized. There is no top-level `/managers` collection; retrieve manager relationships per user or an available supported alternative. Expand/select assignment targets and package metadata only where supported by the endpoint, and join in the collector if necessary. Grant documented least-privilege read permissions for each endpoint, including directory permissions for manager relationships and additional sign-in activity permissions when used; consent and test the exact selected fields. Honor `@odata.nextLink`, `Retry-After`, API limits, source-specific delta support, and deletes. Do not assume every endpoint has delta support.

At each completed ingestion run write normalized, tenant-partitioned snapshots to ADX with `SnapshotId`, `ObservedAt`, `Source`, `TenantId`, and stable object IDs. Use tables:

| Table | Columns beyond common fields | Meaning |
| --- | --- | --- |
| `Users` | `UserId:string`, `DisplayName:string`, `Department:string`, `AccountEnabled:bool` | Directory user snapshot. |
| `ManagerLinks` | `UserId:string`, `ManagerId:string` | Direct manager relationship, independently collected. |
| `PackageAssignments` | `AssignmentId:string`, `UserId:string`, `PackageId:string`, `PackageName:string`, `AssignmentState:string`, `ExpiresAt:datetime` | Provider assignment, not all effective access. |
| `SnapshotRuns` | `CompletedAt:datetime`, `Status:string` | A `complete` row only after all three tables are collected and validated for that tenant and snapshot. |

Set an approved collection cadence and ADX retention, classify PII, encrypt transit/storage, scope identities and apply database/table RBAC and tested row-level security or per-tenant databases. A dashboard parameter alone is not an authorization boundary: authenticate the user, derive tenant and manager identity from trusted claims, enforce manager-to-report access server-side or in a properly secured data access layer, and deny direct unrestricted ADX query access. Never let a user choose another manager ID to bypass enforcement. Monitor collection failures, completeness, duplicates, snapshot age, ingestion lag and source-to-ADX reconciliation; alert and mark reports stale. Use full snapshots/tombstones as appropriate so deleted assignments do not remain visible as current. Use immutable governance evidence as the audit source, not a dashboard cache.

The following KQL assumes a trusted backend has authorized and substituted parameters; all three tables belong to the same successfully completed snapshot. The `active` state must be normalized by the collector from the provider's actual state and schedule, and means active package assignment, not guaranteed effective access.

```kusto
declare query_parameters(tenantId:string, managerId:string);
let snapshot = toscalar(
    SnapshotRuns
    | where TenantId == tenantId and Status == "complete"
    | top 1 by CompletedAt desc
    | project SnapshotId
);
let reports =
    ManagerLinks
    | where TenantId == tenantId and SnapshotId == snapshot and ManagerId == managerId
    | project UserId;
let reportUsers =
    Users
    | where TenantId == tenantId and SnapshotId == snapshot
    | project UserId, DisplayName, Department;
PackageAssignments
| where TenantId == tenantId and SnapshotId == snapshot and AssignmentState == "active"
| join kind=inner reports on UserId
| join kind=inner reportUsers on UserId
| project DisplayName, Department, UserId, PackageName, PackageId, AssignmentId, ExpiresAt, ObservedAt
| order by DisplayName asc, PackageName asc
```

If no complete snapshot exists, the application must show unavailable, not an empty attestation. Build an ADX dashboard with direct-report package list, expiration and collection freshness; expose indirect or non-package access only when separately collected and labeled. Validate row-level security with cross-tenant and cross-manager negative tests, and show counts separately from revocation verification.

### Audit and SIEM retention

Create Entra diagnostic settings for supported sign-in, directory audit and provisioning categories to a Log Analytics workspace used by Microsoft Sentinel, and separately to an Azure Storage account for archive. Diagnostic export requires appropriate tenant permissions, Azure resources and licensing; validate available categories and routing in each cloud. Configure workspace interactive/archive retention and Storage lifecycle/immutability according to approved legal, security and residency policy, not an assumed universal 30-day default. Sentinel and Log Analytics are separate services: enable Sentinel on the destination workspace and configure analytics rules, incidents, access controls and costs. Preserve zbig approval and fulfillment evidence in its separate immutable evidence store.

Test that events arrive end-to-end, measure latency and missing-event alerts, verify storage immutability and retention, exercise restore/export, and restrict SAS/shared-key use. Provisioning logs can contain personal data; redact sensitive fields and never export TAPs, tokens, credentials or secrets. Diagnostic settings do not backfill all historical records; enable and verify before the retention window closes. Sources: [Entra diagnostic settings](https://learn.microsoft.com/en-us/entra/identity/monitoring-health/howto-integrate-activity-logs-with-azure-monitor-logs), [Graph assignment list](https://learn.microsoft.com/en-us/graph/api/entitlementmanagement-list-assignments?view=graph-rest-1.0), [ADX documentation](https://learn.microsoft.com/en-us/azure/data-explorer/), [Microsoft Sentinel](https://learn.microsoft.com/en-us/azure/sentinel/overview).

### Acceptance gates

1. Cloud and hybrid test users provision to the correct target exactly once logically; duplicate IDs, out-of-order records, failed agents, 429s and unknown upload outcomes do not create unintended identities. Provisioning and Cloud Sync read-back are independently verified.
2. Joiner, mover, urgent leaver and rehire test scenarios enforce approved ownership, approvals, SoD, removal and legal-hold rules; unauthorized or unsupported grant paths are blocked or explicitly monitored.
3. Valid, duplicate, denied, timed-out and unavailable training callbacks never silently grant access; approvers see only approved context and every result is correlated to provider state.
4. Review campaigns show coverage and advisory signal provenance; decisions, auto-application, guest block/delete and effective-access verification are auditable and failures remain open.
5. Test PIM activation for eligible and ineligible users with allowed and denied authentication strength, device and location; validate expiry, emergency access and residual sessions for each supported target.
6. Authorized managers see only current direct-report data in a complete snapshot; stale/partial ingestion, cross-tenant and cross-manager access, telemetry routing, retention and recovery tests behave as specified.
