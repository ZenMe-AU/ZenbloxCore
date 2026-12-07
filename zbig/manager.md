# Manager Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document defines the Manager's target responsibilities in zbig: sponsoring External Users, initiating internal-user requests, and approving initial business roles at submission. System Owners or their explicitly assigned Delegates approve user-submitted additional business-role requests and decide system access roles for their systems.

A Manager is an authoritative identity association resolved from HR or the accepted external-user onboarding case. It is a governance persona and is distinct from a business role, system role, and System Owner. Manager authority must be checked at the time a command is submitted or fulfilled.

## 2. Business Context Diagram

```mermaid
flowchart LR
  manager[Manager]
  internal[Internal user]
  external[External user]
  owner[System Owner]
  delegate[Authorized system delegate]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    state[(Azure Table Storage and immutable evidence store)]
  end
  internal -->|Request additional business role| portal
  external -->|Request additional business role| portal
  manager -->|Start external invitations or internal-user requests; approve business roles| portal
  owner -->|Approve user role requests, decide system access and grant or attest owned-system roles| portal
  delegate -->|Resolve same-person onboarding owner conflict| portal
  portal -->|Authenticated snapshots and commands| api
  api -->|Persist cases, requests, decisions and operations| state
  api -->|Queue provisioning and verification| worker
  worker --> state
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

| User | System | Description |
| --- | --- | --- |
| Manager | zbig onboarding | **M01:** Start a manager-linked external-user case and approve selected initial business roles at submission. |
| Manager | zbig internal-user onboarding | **M02:** Submit an internal-user request, supply or select identity details, and approve business roles at submission. |
| Manager | zbig external-user governance | **M03:** Sponsor or renew eligible External User access and ensure engagement expiry remains current. |
| Manager | zbig lifecycle | **M04:** Respond to lifecycle changes and review moves or leavers affecting their direct reports. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated Manager commands; the API rechecks tenant, identity association and command authority. |
| zbig API | Authoritative HR or onboarding case | Resolves the current Manager for an internal user or a fixed accepted Manager for an external user. |
| zbig API | Azure Table Storage and evidence store | Persists sponsorship, requests, decisions, effective dates and attributable evidence. |
| zbig onboarding and governance workflows | Provider connectors | Applies approved grants and reports verified or failed fulfillment outcomes. |

## 4. Process Flows

### M01: Start External User Onboarding and Approve Initial Business Roles

```mermaid
flowchart TD
  A[Manager starts an External User case] --> B[Enter identity, purpose, location and engagement expiry]
  B --> C[Select existing initial business roles]
  C --> D[Separately select system access roles]
  D --> E{External identity, Manager authority, role eligibility and expiry valid?}
  E -->|No| F[Reject or correct input]
  E -->|Yes| G[Manager approves business roles at submission]
  G --> H[Issue invitation]
  H --> I[Route system access roles to each affected System Owner]
  I --> J{System Owner and Manager resolve to the same person?}
  J -->|Yes| K[Route to explicitly assigned Delegate for that system]
  J -->|No| L[Use accountable System Owner]
  K --> M[External user accepts invitation - E02]
  L --> M
  M --> N[Apply Manager-approved business roles]
  M --> O[Apply independently approved system roles]
```

The Manager is the sponsor and the inviting approver for the initial business roles. The approval occurs at submission; it does not create a separate Manager task. A Manager cannot independently approve a system's system-access roles merely because the Manager started the case. Those roles require the accountable System Owner or, only when that owner is also the inviter/Manager, an explicitly assigned, authorized Delegate for the affected system. The Delegate must differ from the inviter/Manager and the External User. If no eligible Delegate is available, that system's roles remain pending. Business-role grants do not wait for system-owner decisions.

The external invitation and onboarding case retain the Manager association. Case expiry, cancellation and Manager association changes affect future and existing access according to approved policy.

### M02: Submit Internal-User Request and Approve Business Roles

```mermaid
flowchart TD
  A[Manager starts an internal-user request] --> B{Existing External User for this person?}
  B -->|Yes| C[Select Guest from search and copy all available person details]
  B -->|No| D[Enter name, surname, telephone number and external email]
  C --> E[Select location, account status, business roles and system access roles]
  D --> E
  E --> F{Manager authorized and independent of subject; identity, roles and uniqueness valid?}
  F -->|No| G[Reject or correct request]
  F -->|Yes| H[Manager approves business roles at submission]
  H --> I[Route system access roles to each System Owner]
  I --> J[System Owners decide independently; use assigned Delegate only for same-person conflict]
  J --> K{All system-role decisions resolved?}
  K -->|No| L[Keep request pending; do not create Member]
  L --> J
  K -->|Yes| M[Continue to Member creation and Guest retirement under I02]
```

The Manager must be authorized and differ from the internal-user subject; self-approval is rejected. The Manager approves business roles only. Each affected System Owner decides only system access roles for that system; a rejection affects only that system. The owner-side approver must differ from the Manager and internal-user subject. If the Manager is also the affected System Owner, only an explicitly assigned Delegate may decide, and that Delegate must differ from the Manager and subject. No invitation or acceptance step applies. Member creation waits until all system-role decisions resolve; provisioning and selected-Guest retirement follow I02. Manual entry does not automatically match or retire a Guest by email.

### M03: Sponsor and Review External User Access

```mermaid
flowchart TD
  A[External onboarding case becomes active] --> B[Record Manager sponsor and engagement expiry]
  B --> C{Manager or case association changed?}
  C -->|No| D[Monitor expiry and access]
  C -->|Yes| E[Revalidate sponsorship and policy]
  E -->|Missing or invalid| F[Reject or quarantine new grants]
  E -->|Valid| G[Update association and preserve attributable evidence]
  D --> H{Engagement expiry reached?}
  H -->|No| D
  H -->|Yes| I[Queue case expiry and assignment removal]
```

The Manager is accountable for the External User's purpose and engagement duration. Reminders and renewals must use the current approved expiry and association. Ending a Manager association or engagement does not silently declare provider removal successful: case grant removal and assignment revocation remain separate verified operations.

### M04: Respond to Manager-Related Lifecycle Changes

```mermaid
flowchart TD
  A[HR or onboarding lifecycle event changes a Manager association] --> B[Validate event and resolve old and new Manager]
  B --> C{Change accepted?}
  C -->|No| D[Hold ambiguous or invalid change]
  C -->|Yes| E[Update current Manager association]
  E --> F[Recompute pending requests and future eligibility]
  F --> G[Escalate requests that cannot be reassigned]
```

Manager changes do not retroactively rewrite existing approvals. Pending user-submitted role requests recheck their current state and applicable onboarding-case eligibility; Manager changes do not create Manager approval authority for those requests.

## 5. Controls and Limitations

- zbig must resolve Manager authority from authoritative HR or the accepted external-user case, not a client-supplied display name.
- Manager associations are resolved from the current authoritative employee record or accepted external-user case for sponsorship and onboarding purposes. They do not determine approver authority for additional business-role requests.
- Manager approval covers business roles only for external onboarding and internal-user requests. In internal-user requests, the Manager must be authorized and independent from the subject. System access roles require an independent decision from each affected System Owner, or an explicitly assigned Delegate for that system only when the owner is also the initiating Manager. Internal Member creation waits until all affected system-role decisions resolve.
- Manager commands must recheck Manager identity, tenant scope, case/request version where applicable, expiry and policy before recording an onboarding or sponsorship change.
- Missing Manager associations, ended external cases and stale requests must fail closed or remain pending according to policy.
- Manager approval of initial external business roles is not evidence of verified provisioning. Provider write and read-back outcomes remain separate operational states.

## 6. References

- [External User process](external_user.md)
- [Internal User process](internal_user.md)
- [Additional Business Role Request Process](additional_business_role_request.md)
- [Additional Business Role Request Use Case](additional_business_role_request_use_case.md)
- [System Owner process](system_owner.md)
- [Delegate process](delegate.md)
- [Target blueprint](initial_blueprint.md)
