# Manager Process Document

## 1. Purpose and Scope

This document defines the Manager's target responsibilities in zbig: sponsoring External Users, approving initial external business roles, and approving or rejecting additional business-role requests from internal and external users.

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
  manager -->|Sponsor external user, approve initial roles and decide role requests| portal
  owner -->|Decide system access and grant or attest owned-system roles| portal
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
| Manager | zbig governance | **M02:** Approve or reject an internal or external user's additional business-role request. |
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
  B --> C[Select validated initial business roles]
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

### M02: Approve or Reject an Additional Business-Role Request

```mermaid
flowchart TD
  A[Internal or External User submits a role request] --> B[Resolve current authoritative Manager]
  B --> C{Requester and requested role eligible?}
  C -->|No| D[Reject or return request]
  C -->|Yes| E[Route request only to the requester Manager]
  E --> F{Manager reviews current request}
  F -->|Reject| G[Record rejection and reason]
  F -->|Approve| H{Manager authority, eligibility, duration, existing access and SoD still valid?}
  H -->|No| I[Reject stale or invalid request]
  H -->|Yes| J[Create fulfillment operation]
  J --> K[Write mapped grants and read back]
  K -->|Verified| L[Record verified assignment]
  K -->|Failed or unknown| M[Keep operation open for reconciliation or retry]
```

The Manager is the only approver in this process. For an internal requester, the Manager comes from the current authoritative association. For an external requester, the Manager must match the accepted onboarding case. The Manager cannot delegate this request to a System Owner or IGA Administrator unless a separately approved substitution process exists.

The Manager must provide a reason or decision context where policy requires it. The backend rechecks eligibility, duration, role mapping, existing access and separation-of-duties policy at approval and fulfillment. A stale or changed request is not fulfilled against an earlier state.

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

Manager changes do not retroactively rewrite existing approvals. Pending requests may require reassignment or rejection, and stale approval links must recheck the current authoritative Manager and request state.

## 5. Controls and Limitations

- zbig must resolve Manager authority from authoritative HR or the accepted external-user case, not a client-supplied display name.
- An internal Manager association is resolved from the current authoritative employee record. An external requester is associated with the Manager on their accepted, active onboarding case.
- Manager approval is required once for a user's additional business-role request; no System Owner or IGA Administrator approval is added to that path.
- Manager approval covers business roles only. System access roles require an independent decision from each affected System Owner, or an explicitly assigned Delegate for that system only when the owner is also the inviter/Manager.
- Approval links and API commands must recheck Manager identity, tenant scope, independence, request version, expiry and policy before recording a decision or fulfillment.
- Missing Manager associations, ended external cases and stale requests must fail closed or remain pending according to policy.
- A successful Manager approval is not evidence of verified provisioning. Provider write and read-back outcomes remain separate operational states.

## 6. References

- [External User process](external_user.md)
- [Internal User process](internal_user.md)
- [Additional Business Role Request Process](additional_business_role_request.md)
- [Additional Business Role Request Use Case](additional_business_role_request_use_case.md)
- [System Owner process](system_owner.md)
- [Delegate process](delegate.md)
- [Target blueprint](initial_blueprint.md)
