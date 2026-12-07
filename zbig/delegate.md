# Delegate Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document defines the target process for a Delegate in zbig. A Delegate is an explicitly assigned person for a governed system who may decide that system's external-onboarding or internal-request system-access role stage in the narrowly defined same-person conflict fallback, or approve a user-submitted additional business-role request for that system.

A Delegate is distinct from a Manager, System Owner, business role and application role. A Delegate cannot act merely because a request or worklist mentions the system; the backend must validate explicit system assignment and the specific delegation rule before authorizing a command.

## 2. Business Context Diagram

```mermaid
flowchart LR
  owner[System Owner]
  manager[Inviting Manager]
  delegate[Authorized independent system delegate]
  external[External User]
  iga[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    state[(Azure Table Storage and immutable evidence store)]
  end
  iga -->|Assign owner and explicit delegates| portal
  manager -->|Start external case and approve initial business roles| portal
  owner -->|Decide system access and user role requests| portal
  delegate -->|Decide eligible delegated work for assigned systems| portal
  external -->|Accept invitation| portal
  portal -->|Authenticated snapshots and commands| api
  api -->|Persist ownership, delegation and decision evidence| state
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig system registry | **D01:** Assign one active System Owner and optional explicit delegates for a system. |
| System Delegate | zbig onboarding approvals | **D02:** Decide only an affected system's external or internal system-access stage when the initiating Manager and System Owner resolve to the same person. |
| Delegate | zbig worklists | **D03:** View only an explicitly delegated system's eligible onboarding and additional-role approval work. |
| System Delegate | zbig governance approvals | **D04:** Approve or reject a user-submitted additional business-role request for an explicitly delegated system (shared flow BUR02). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig API | System registry | Resolves active System Owner, explicit delegates and system scope. |
| zbig onboarding workflow | Azure Table Storage | Persists independent per-system decisions and attributable evidence. |
| zbig governance workflow | Azure Table Storage and provider connectors | Persists delegated request decisions and fulfills approved additional-role requests with verified outcomes. |
| zbig onboarding workflows | Provider connectors | Applies external system-access roles after invitation acceptance and gates internal Member creation on all system-role decisions. |

## 4. Process Flows

### D01: Assign or Remove a System Delegate

```mermaid
flowchart TD
  A[IGA Administrator opens governed system] --> B[Check active accountable System Owner]
  B --> C[Add or remove explicit delegate assignment]
  C --> D{Delegate active, tenant-scoped and assignment valid?}
  D -->|No| E[Reject or correct assignment]
  D -->|Yes| F[Persist delegate scope and effective dates]
  F --> G[Expose only eligible delegated work]
```

A Delegate assignment belongs to a specific governed system. The assignment must not infer ownership from a catalog display name, business role or application role. Assignment changes are effective-dated and versioned so an in-flight approval is revalidated before decision execution.

An IGA Administrator may configure delegates but does not thereby grant the delegate broad System Owner authority. The delegate's authority is limited to the system-specific onboarding fallback in D02 and user-request approval scope in D04.

### D02: Decide the Same-Person System-Access Fallback Stage

```mermaid
flowchart TD
  A[External onboarding or internal-user request includes system access roles] --> B[Resolve initiating Manager and accountable System Owner]
  B --> C{Manager and System Owner are the same person?}
  C -->|No| D[Route owner stage to the accountable System Owner]
  C -->|Yes| E[Find authorized independent delegate for the system]
  E --> F{Delegate active, explicitly assigned and independent?}
  F -->|No| G[Keep this system's roles pending]
  F -->|Yes| H[Route this system stage to the Delegate]
  H --> I{Delegate decision, request state and policy valid?}
  I -->|No| J[Reject stale or invalid decision]
  I -->|Reject| K[Reject only this system's roles]
  I -->|Approve| L{Request type?}
  L -->|External| M{Invitation accepted?}
  M -->|No| N[Keep external system roles pending]
  M -->|Yes| O[Apply and verify this system's roles]
  L -->|Internal| P[Record decision; I02 waits for all system decisions before Member creation]
```

The fallback applies only when all of the following are true:

- the system has an active accountable System Owner;
- that owner and the initiating Manager resolve to the same person;
- the Delegate is explicitly assigned to that system;
- the Delegate is active and independent from the user subject and initiating Manager;
- the invitation or request, and policy versions remain valid.

A Delegate may approve or reject only the system-access roles for the affected system. The Delegate cannot approve initial business roles, direct System Owner grants, assignments for unrelated systems, or a subsequent owner stage on behalf of another delegate. Rejection affects only the affected system.

If no eligible delegate exists, only that system's roles remain pending. A missing owner or Manager does not authorize fulfillment. Manager-approved external business-role grants may proceed at invitation acceptance independently of this pending system stage; for internal requests, Member creation waits until all system-role decisions resolve.

### D04: Approve or Reject a User-Submitted Additional Business-Role Request

Shared flow: [BUR02: Approve or Reject the Request](additional_business_role_request_use_case.md#bur02-approve-or-reject-the-request).

```mermaid
flowchart TD
  A[User submits an additional-role request] --> B[Resolve the requested role's system and active owner]
  B --> C[Confirm Delegate is explicitly assigned to that system]
  C --> D{Delegate active, independent from requester and request current?}
  D -->|No| E[Keep pending or reject; do not grant]
  D -->|Yes| F{Delegate decision}
  F -->|Reject| G[Record rejection and reason]
  F -->|Approve| H[Recheck assignment, eligibility, policy and SoD]
  H --> I{Still valid?}
  I -->|No| J[Reject stale request; do not grant]
  I -->|Yes| K[Create fulfillment operation]
  K --> L[Write mapped grants and read back]
  L --> M{Read-back confirmed?}
  M -->|Yes| N[Record verified assignment]
  M -->|No or unknown| O[Keep operation open for reconciliation or retry]
```

The Delegate must be explicitly assigned to the requested role's system, active, and different from the requester. The role owner and delegation assignment are revalidated when the decision is recorded and before fulfillment. This request-approval authority does not require the Manager and System Owner to be the same person. The requester cannot approve their own request; no Manager or IGA Administrator fallback applies. The Delegate makes one decision and cannot refer the request to another delegate.

### D03: View Delegated Work and Status

```mermaid
flowchart TD
  A[Delegate opens portal worklist] --> B[API resolves explicit system assignments]
  B --> C[Load eligible same-person onboarding stages and assigned user-request approvals]
  C --> D{Stage current and independently assignable?}
  D -->|No| E[Hide stale or unavailable stage]
  D -->|Yes| F[Show stage, requester, system, selected roles and status]
```

Delegated worklists must not use inferred ownership or broad tenant visibility. Each item must identify the system scope and confirm why delegation applies: the same-person conflict for onboarding or explicit assignment for a user request. Closing a card or refreshing must not cancel any durable workflow state.

## 5. Controls and Limitations

- Delegation is not a substitute for a missing, inactive or unassigned accountable System Owner.
- The Delegate must be explicitly assigned to the system. For external onboarding, the Delegate differs from the inviter/Manager and External User subject; for an internal request, the Delegate differs from the initiating Manager and internal-user subject; for an additional-role request, the Delegate differs from the requester.
- Request approval is available only through explicit system assignment and does not authorize direct owner grants or unrelated system actions.
- Approval and rejection decisions require an idempotency key, current workflow version and attributable evidence.
- Approval links authenticate the current delegate and recheck ownership, explicit delegation, tenant scope and independence; a URL alone does not approve access.
- A Delegate stage cannot be referred onward to a second delegate or escalated by changing roles in the client.
- Provider writes and read-back remain separate. A Delegate decision can authorize fulfillment but cannot mark an unknown or failed provider outcome verified.
- If an owner or delegation assignment changes during an approval, the backend must reload and revalidate authority before acceptance.

## 6. References

- [System Owner process](system_owner.md)
- [Manager process](manager.md)
- [IGA Administrator process](iga_administrator.md)
- [External User process](external_user.md)
- [Systems and System Roles process](system_roles.md)
- [Target blueprint](initial_blueprint.md)
