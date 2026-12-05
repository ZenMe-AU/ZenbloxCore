# Delegate Process Document

## 1. Purpose and Scope

This document defines the target process for a Delegate in zbig. A Delegate is an explicitly assigned person for a governed system who may decide that system's onboarding system-access role stage only in the narrowly defined same-person conflict fallback.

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
  owner -->|Normally decide system access| portal
  delegate -->|Decide only same-person fallback owner stage| portal
  external -->|Accept invitation| portal
  portal -->|Authenticated snapshots and commands| api
  api -->|Persist ownership, delegation and decision evidence| state
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

| User | System | Description |
| --- | --- | --- |
| IGA Administrator | zbig system registry | **D01:** Assign one active System Owner and optional explicit delegates for a system. |
| System Delegate | zbig onboarding approvals | **D02:** Decide only an affected system's onboarding system-access stage when the Manager and System Owner resolve to the same person. |
| Delegate | zbig worklists | **D03:** View only an explicitly delegated system's eligible onboarding work. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig API | System registry | Resolves active System Owner, explicit delegates and system scope. |
| zbig onboarding workflow | Azure Table Storage | Persists independent per-system decisions and attributable evidence. |
| zbig onboarding workflow | Provider connector | Applies and verifies approved system-access roles after invitation acceptance. |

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

An IGA Administrator may configure delegates but does not thereby grant the delegate broad System Owner authority. The delegate's authority is limited to the same-person onboarding fallback described in D02 unless a future, separately approved process adds scope.

### D02: Decide the Same-Person Onboarding Fallback Stage

```mermaid
flowchart TD
  A[External onboarding request includes system access roles] --> B[Resolve inviter Manager and accountable System Owner]
  B --> C{Manager and System Owner are the same person?}
  C -->|No| D[Route owner stage to the accountable System Owner]
  C -->|Yes| E[Find authorized independent delegate for the system]
  E --> F{Delegate active, explicitly assigned and independent?}
  F -->|No| G[Keep this system's roles pending]
  F -->|Yes| H[Route this system stage to the Delegate]
  H --> I{Delegate decision, invitation state and policy valid?}
  I -->|No| J[Reject stale or invalid decision]
  I -->|Reject| K[Reject only this system's roles]
  I -->|Approve| L{Invitation accepted?}
  L -->|No| M[Keep system roles pending]
  L -->|Yes| N[Apply and verify this system's roles]
```

The fallback applies only when all of the following are true:

- the system has an active accountable System Owner;
- that owner and the inviter/Manager resolve to the same person;
- the Delegate is explicitly assigned to that system;
- the Delegate is active and independent from the External User subject and inviter;
- the invitation, request and policy versions remain valid.

A Delegate may approve or reject only the system-access roles for the affected system. The Delegate cannot approve initial business roles, user-submitted additional business-role requests, direct System Owner grants, assignments for unrelated systems, or a subsequent owner stage on behalf of another delegate. Rejection affects only the affected system.

If no eligible delegate exists, only that system's roles remain pending. A missing owner or Manager does not authorize fulfillment, and business-role grants approved by the Manager may proceed independently of this pending system stage.

### D03: View Delegated Work and Status

```mermaid
flowchart TD
  A[Delegate opens portal worklist] --> B[API resolves explicit system assignments]
  B --> C[Load only eligible same-person fallback stages]
  C --> D{Stage current and independently assignable?}
  D -->|No| E[Hide stale or unavailable stage]
  D -->|Yes| F[Show stage, requester, system, selected roles and status]
```

Delegated worklists must not use inferred ownership or broad tenant visibility. Each item must identify the system scope and confirm why delegation applies. Closing a card or refreshing must not cancel any durable workflow state.

## 5. Controls and Limitations

- Delegation is not a substitute for a missing, inactive or unassigned accountable System Owner.
- The Delegate must be explicitly assigned to the system and differ from the inviter/Manager and External User subject.
- Delegation does not extend to Manager-only additional-role requests or direct owner grants.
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
