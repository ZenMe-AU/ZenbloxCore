# Internal User Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This document defines target internal-user processes, including requests submitted by an internal user recorded in the subject identity's `managerIdentityId`, role approvals, Member creation and the retirement of a selected existing Guest. It also covers internal users' additional-role requests and separate System Owner grants.

An internal user has a Member account linked to a zbig identity that represents the real human. That identity may also link to an External User Guest account. A business role is a catalog entry belonging to a governed system and mapped to directory groups and optionally that system's application roles; it is not a governance persona or system ownership. The internal user whose identity matches the subject's `managerIdentityId` starts the request, selects business and system access roles, and approves the business roles at submission. This manager relationship is identity data, not a role. Each affected System Owner independently approves or rejects the system access roles for their system. No invitation is sent; Member creation waits until all system-owner decisions are resolved. If the person already has an External User account, the managing internal user selects it to prefill the person's details and link the new Member to the same human identity. After Member creation is verified, zbig disables the selected Guest, removes every permission from it, and verifies that it has no effective access. After creation, the internal user may request an additional role for themselves, which is approved by an assigned System Owner independent from the requester; a System Owner may also grant a role for a system assigned to them through a separate process.

The authoritative employee source, authentication provider, directory connector, and lifecycle-event contract are deployment-design decisions. This is an explicit request and retirement flow, not a directory-object conversion: the Guest and Member are separate accounts linked to the same real-human identity. Ordinary external-user onboarding does not create or retire an Internal User or Guest through this flow.

## 2. Business Context Diagram

```mermaid
flowchart LR
  internal[Internal user]
  owner[System owner]
  manager[Internal user recorded in managerIdentityId]
  igaAdmin[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    directory[Microsoft Entra and provider connectors]
    state[(Azure Table Storage and immutable evidence store)]
  end
  internal -->|View assigned access and status| portal
  internal -->|Request additional role for self| portal
  owner -->|Decide system access roles for owned systems| portal
  manager -->|Create internal-user request and approve business roles| portal
  igaAdmin -->|Monitor and retry eligible operations| portal
  owner -->|Submit lifecycle events| api
  portal -->|Session, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read identities| directory
  worker -->|Provision and verify changes| directory
  api --> state
  worker --> state
  directory --> state
```

### Business Role and System Relationship

```mermaid
flowchart LR
  person[Real human] --> identity[Human identity]
  identity --> member[Member account]
  member -->|Receives configured baseline| baseline[baseline groups]
  manager[Internal user recorded in managerIdentityId] -->|Approves| role[Valid business role]
  owner[System owner] -->|Approves| access[System access roles]
   role -->|Belongs to| system[Governed system]
  system -->|Has one or more| owner[System owners]
  role -->|Maps to| groups[groups]
  role -->|May map to| appRoles[system application roles]
  member -->|Receives approved grant reasons| groups
  member -->|Receives approved grant reasons| appRoles
```

The internal user recorded in the subject identity's `managerIdentityId` selects and approves existing business roles in the internal-user request. Each affected System Owner independently approves or rejects system access roles for their system before Member creation. After creation, users may request additional business roles for approval by an assigned System Owner independent from the requester, or a System Owner may separately grant an existing business role for a system assigned to them. Assigning a business role does not grant a governance persona.

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| Internal user whose identity matches the subject's managerIdentityId | zbig internal-user onboarding | **I02:** Submit an internal-user request, select identity details and roles, and approve business roles at submission. |
| System Owner other than the managing internal user and subject | zbig internal-user approvals | **I02:** Independently approve or reject system access roles for owned systems. |
| Internal user | zbig governance | **I04:** Request an additional business role for themselves (shared flow BUR01). |
| System Owner other than the requester | zbig governance approvals | **I05:** Approve or reject the request for an owned system (shared flow BUR02); this is the only approval stage. |
| System owner | zbig governance | **I07:** Attest or revoke an internal-user assignment for an owned system (shared flow AR01). |
| IGA Administrator | zbig administration and governance | **I08:** Monitor or retry eligible failed operations (shared flow AR03). |
| Internal user | zbig portal | **I09:** View scoped identity, request, assignment and status information (shared flow US01). |
| System owner | zbig lifecycle API | **I10:** Submit hire, change, leave or rehire events, inspect status and retry failed events. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API checks tenant and identity scope. |
| Lifecycle event client | zbig lifecycle API | Submits authenticated lifecycle events under a defined source contract. |
| zbig API | Azure Table Storage and immutable evidence store | Persists identities, linked accounts, cases, catalog entries, requests, assignments, operations and attributable evidence. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Creates and verifies the Member after all system-role decisions resolve, links it to the same human identity as the selected Guest, then removes all Guest permissions and disables that account. |
| zbig governance workflow | Provider connectors | Writes or removes mapped group and application-role grant reasons and verifies provider outcomes. |
| zbig lifecycle worker | Provider connectors | Processes authorized events through cloud or hybrid provisioning, or disables a matching user and removes supported memberships for a leaver. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued operations, lifecycle events and resulting state. |

Source authentication, provider permissions, connector coverage, and evidence retention must be defined during deployment design.

## 4. Process Flows

### I02: Request and Create Internal User

```mermaid
flowchart TD
  A[Internal user whose identity matches managerIdentityId starts request] --> B{Existing External User for this person?}
  B -->|Yes| C[Select Guest from search; copy all available person details]
  B -->|No| D[Enter name, surname, telephone number and external email]
  C --> E[Select location, account status, business roles and system access roles]
  D --> E
  E --> F{Manager relationship, identity and roles valid, and requester differs from subject?}
  F -->|No| G[Reject or correct request]
  F -->|Yes| H[Managing internal user approves business roles at submission]
  H --> I[Route system access roles to the system's assigned owners]
  I --> J[An independent System Owner decides]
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

If an External User is selected, all available person details are copied into the request and its existing human identity is resolved; otherwise the managing internal user enters name, surname, telephone number and external email and creates or resolves the human identity through the approved process. The subject identity's `managerIdentityId` must match the authenticated managing internal user's identity, and they must differ from the subject. That user approves business roles only. Each affected System Owner decides only system access roles for their system; a rejection affects only that system's roles. The owner-side approver must be independent of both the managing internal user and subject. If the managing internal user is also an affected System Owner, another assigned System Owner must decide; without one, that system's roles remain pending. Member creation waits until every system-role decision is resolved; no invitation or acceptance is part of I02. The selected account status can be disabled. Creation verifies baseline groups and approved role grants. The selected Guest remains unchanged if Member creation or read-back fails. After successful Member verification, link the Member to the same human identity as the selected Guest. Disable the Guest, revoke supported sessions and tokens, remove its case and every direct, inherited, group-based and application-role permission, then verify the account is disabled with zero effective permissions. Do not preserve a permission because another grant reason supports it. Unsupported or unknown access paths keep cleanup incomplete and visible for reconciliation or retry. Manual entry does not automatically match or retire a Guest by email.

After Member creation and read-back are verified, zbig links the Member account to the request subject's human identity using the tenant-scoped directory account returned by provisioning. If an existing Guest was selected, both accounts must reference that same identity. The link must be unique; never overwrite a conflicting identity association. If it cannot be confirmed, keep it unresolved for reconciliation, deny identity-scoped self-service until resolved, and do not create another Member merely because association failed. Authentication and the trusted account-to-human mapping remain deployment-design decisions.

### I04: Request Additional Business Role

Shared flow: [BUR01: Request Additional Business Role](additional_business_role_request_use_case.md#bur01-request-additional-business-role). The internal user requests a role for themselves; an assigned System Owner independent from the requester approves through BUR02. A System Owner grant for an owned system is a separate path.

### I05: System Owner Decision

Shared flow: [BUR02: Approve or Reject the Request](additional_business_role_request_use_case.md#bur02-approve-or-reject-the-request). The requester cannot approve their own request; no separate manager-relationship or IGA Administrator approval follows.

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

## 5. Controls and Limitations

- The backend must check tenant and authenticated-identity scope, the subject's `managerIdentityId`, owner scope, approver independence, eligibility and current approval policy. Governance commands must use idempotency keys and snapshot versions; stale writes are rejected.
- Initial business roles are assigned during Member creation. After creation, internal users may request additional roles for approval by a System Owner independent from the requester; a System Owner may separately initiate a grant for an owned system.
- An independent System Owner is the only approver for a user-submitted business-role request, and the requester cannot approve their own request. If no independent owner is assigned, the request remains pending until system ownership is updated. The separate System Owner grant process is owner-initiated and applies to systems they own.
- The HR source and baseline-access policy must be authoritative, approved, versioned and auditable before automatic assignment is enabled.
- Provider failures, delayed work and unknown outcomes must remain visible rather than being treated as verified. Evidence must be immutable and attributable.
- Policy and system-ownership changes must be checked at command execution so concurrent changes cannot silently invalidate authorization.

## 6. References

- [Target system architecture](target_system_architecture.md) and [external user process](external_user.md)
- [Access review process](access_review.md)
- [Business role grant process](additional_business_role_grants.md), [business role request process](additional_business_role_request.md), [request use case](additional_business_role_request_use_case.md), and [user self-service process](user_self_service.md)
- [Target blueprint](initial_blueprint.md) and [Entra implementation specification](proposed_entra_implementation.md)
