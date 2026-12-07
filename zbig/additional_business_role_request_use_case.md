# Additional Business Role Request Use Case

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This use case describes how an internal or external user requests an existing additional business role for themselves after identity creation. A System Owner assigned to the requested role's system and independent from the requester approves the request. The requester's managing internal user and IGA Administrator are not approvers in this request path.

Initial business roles are selected during identity creation: with the invitation for an external user, or during internal Member creation. The System Owner may also grant additional business roles directly for systems they own through the separate [Business Role Grant Process](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). That owner-initiated path is distinct from this user-requested path.

A business role exists only when its definition and mappings are valid in the catalog. It maps to groups and optionally application roles for one governed system. It is not a zbig governance persona, system ownership or an individual system role.

**Simulation boundary:** the local identity selector is not production authentication. Identities, catalog entries, requests, decisions and directory writes are local prototype data. Approval stages remain a simulation and do not establish production authorization or relationship checks.

## 2. Business Context Diagram

```mermaid
flowchart LR
  internal[Internal user]
  external[External user]
  owner[Independent assigned System Owner]
  subgraph zbig[Local zbig simulation]
    portal[Portal]
    workflow[Governance workflow]
    state[(Local prototype state)]
    worker[Background worker]
    provider[Simulated provider or directory]
    portal -->|BUR01 request and BUR02 decision| workflow
    workflow -->|Persist request and decision| state
    workflow -->|Queue approved request| worker
    worker -->|Write mapped grants and read back| provider
    worker -->|Record outcome| state
  end
  internal -->|Request a role for self| portal
  external -->|Request a role for self| portal
  owner -->|Approve or reject| portal
```

## 3. Identities and Preconditions

- **Primary identities:** Internal user or External user.
- **Approver:** an assigned System Owner for the requested role's system who is independent from the requester.
- **Fulfillment:** zbig governance workflow and background worker.
- The requester is active and bound to an enabled Member or Guest.
- The requested business role exists, is available to the requester and is not already granted.
- For an external requester, the Guest is linked to an accepted, non-cancelled onboarding case.
- The requested role belongs to one governed system with one or more active System Owners. The selected owner must be independent from the requester.

## 4. Interaction Table

| User | System | Description |
| --- | --- | --- |
| Internal user or External user | zbig governance | **BUR01:** Request an existing business role for their own identity. |
| System Owner other than the requester | zbig governance approvals | **BUR02:** Approve or reject the request. This is the only approval decision. |
| Background worker | zbig governance | Fulfill an owner-approved request and verify its mapped grants. |

## 5. Main Success Scenario

### BUR01: Request Additional Business Role

```mermaid
flowchart TD
  A[Internal or external user selects an existing business role] --> B[Submit request; fixture may omit justification]
  B --> C[Resolve assigned System Owners for the role's system]
  C --> D{Requester, role and approver eligible?}
  D -->|No| E[Reject request with reason]
  D -->|Yes| F{External requester?}
  F -->|Yes| G[Check accepted, non-cancelled case]
  F -->|No| H[Check enabled Member]
  G --> I[Check policy, existing access and separation of duties]
  H --> I
  I -->|Invalid| E
  I -->|Valid| J[Persist request, role mapping and policy versions]
  J --> K[Route to an assigned System Owner independent from the requester]
```

For external users, the Guest must remain linked to an accepted, non-cancelled onboarding case. The API resolves the assigned System Owners from the requested role's system and rechecks ownership, approver independence, eligibility, mapping version, existing access and conflicts when the decision is made and when fulfillment is processed.

The request is routed to a System Owner assigned to the requested role's system for BUR02. The requester cannot approve their own request. Do not route it to the internal user recorded in the requester's `managerIdentityId` or to the IGA Administrator. If no independent owner is available, keep the request pending until ownership is updated. A System Owner may also initiate a separate direct-grant process.

### BUR02: Approve or Reject the Request

```mermaid
flowchart TD
  A[Independent System Owner reviews the user's request] --> B[Recheck system scope, approver independence and current request conditions]
  B --> C{Approver authorized and request still valid?}
  C -->|No| D[Reject or return request; do not grant]
  C -->|Yes| E{System Owner decision}
  E -->|Reject| F[Record rejection and reason]
  E -->|Approve| G[Create fulfillment operation]
  G --> H[Write mapped grants and read back]
  H --> I{Read-back confirmed?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Keep operation visible for reconciliation or retry]
```

An assigned System Owner independent from the requester is the only approver. Fulfillment rechecks ownership, approver independence, eligibility, mapping version, policy, existing access and separation-of-duties rules. A failed or unknown read-back is not a verified assignment.

## 6. Alternate and Exception Flows

- **System Owner rejects:** record the decision and reason; no grant is created.
- **No independent System Owner is available:** keep the request pending until system ownership is updated; do not substitute the internal user recorded in the requester's `managerIdentityId` or the IGA Administrator.
- **External case is cancelled or no longer accepted:** reject or cancel the request and do not fulfill it.
- **Role mapping, eligibility or separation-of-duties check changes:** reject or return the request for a new submission; do not fulfill against stale approval conditions.
- **Directory write or read-back fails or is unknown:** retain operation status for reconciliation or retry; do not mark the assignment verified.

## 7. Controls and Limitations

- A user may request roles only for their own active, eligible identity.
- External requests require an enabled Guest bound to the active external identity and an accepted, non-cancelled onboarding case.
- Internal requests require an enabled Member.
- Fixture requests may omit justification. Server-side validation still enforces role eligibility, duplicate access and separation-of-duties policy.
- Approval is by an assigned System Owner who is independent from the requester. The internal user recorded in the requester's `managerIdentityId` and the IGA Administrator are not approvers. Direct System Owner grants to existing users are a separate process, not an approval stage for this request.
- Local directory read-back and mutable operation records do not establish production enforcement, complete effective-access visibility or immutable evidence.

## 8. References

- [External user process](external_user.md)
- [Internal user process](internal_user.md)
- [Business roles process](business_roles.md)
- [Business Role Grant Process](additional_business_role_grants.md)
- [User self-service process](user_self_service.md)
- [Target system architecture](target_system_architecture.md)
