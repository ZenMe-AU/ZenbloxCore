# Additional Business Role Request Use Case

## 1. Purpose and Scope

This use case describes how an internal or external user requests a validated additional business role for themselves after identity creation. Approval is required from the user's Manager only. A System Owner or IGA Administrator approval is not part of this request path.

Initial business roles are selected during identity creation: with the invitation for an external user, or during internal Member creation. The System Owner may also grant additional business roles directly for systems they own through the separate [Business Role Grant Process](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). That owner-initiated path is distinct from this user-requested path.

A business role is a catalog entry for one governed system, mapped to groups and optionally application roles. It is not a zbig governance persona, system ownership or an individual system role.

**Simulation boundary:** the local actor selector is not production authentication. Identities, catalog entries, requests, decisions and directory writes are local prototype data. The current prototype's business-role request flow requires System Owner and IGA Administrator decisions; it does not yet implement the Manager-only approval described here.

## 2. Actors and Preconditions

- **Primary actors:** Internal user or External user.
- **Approver:** the requester's current Manager.
- **Fulfillment:** zbig governance workflow and background worker.
- The requester is active and bound to an enabled Member or Guest.
- The requested business role is validated, available to the requester and not already granted.
- For an external requester, the Guest is linked to an accepted, current manager-linked onboarding case. The case supplies the Manager and engagement end date.
- For an internal requester, the Manager is resolved from the user's current authoritative manager association.

## 3. Interaction Table

| User | System | Description |
| --- | --- | --- |
| Internal user or External user | zbig governance | **BUR01:** Request a validated business role for their own identity, with justification and duration. |
| Requester's Manager | zbig governance approvals | **BUR02:** Approve or reject the request. This is the only approval decision. |
| Background worker | zbig governance | Fulfill a Manager-approved request and verify its mapped grants. |

## 4. Main Success Scenario

### BUR01: Request Additional Business Role

```mermaid
flowchart TD
  A[Internal or external user selects a validated business role] --> B[Enter justification and requested duration]
  B --> C[Show Manager resolved for the requester]
  C --> D{Requester identity and role eligible?}
  D -->|No| E[Reject request with reason]
  D -->|Yes| F{External requester?}
  F -->|Yes| G[Check accepted current case, matching Manager and engagement end]
  F -->|No| H[Check enabled Member and current Manager association]
  G --> I[Check policy, duration, existing access and separation of duties]
  H --> I
  I -->|Invalid| E
  I -->|Valid| J[Persist request, role mapping and policy versions]
  J --> K[Route to the requester's Manager]
```

For external users, the Manager must match the Manager associated with the accepted onboarding case, and the requested expiry cannot exceed the case expiry or engagement end. For internal users, use the current Manager association; a client-supplied Manager must be validated against it. Expiry is bounded by the requested duration and applicable policy dates. The API rechecks eligibility, mapping version, Manager authority, existing access and conflicts when the Manager decides and when fulfillment is processed.

The request is routed to the user's Manager for BUR02. Do not route it to a System Owner or IGA Administrator. A System Owner may use the separate owner-initiated grant process.

### BUR02: Approve or Reject the Request

```mermaid
flowchart TD
  A[Manager reviews the user's request] --> B[Recheck Manager authority and current request conditions]
  B --> C{Request still valid?}
  C -->|No| D[Reject or return request; do not grant]
  C -->|Yes| E{Manager decision}
  E -->|Reject| F[Record rejection and reason]
  E -->|Approve| G[Create fulfillment operation]
  G --> H[Write mapped grants and read back]
  H --> I{Read-back confirmed?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Keep operation visible for reconciliation or retry]
```

The Manager is the only approver. Fulfillment rechecks eligibility, mapping version, policy, existing access and separation-of-duties rules. A failed or unknown read-back is not a verified assignment.

## 5. Alternate and Exception Flows

- **Manager rejects:** record the decision and reason; no grant is created.
- **Manager unavailable or missing:** keep the request pending or reject it according to tenant policy; do not substitute a System Owner or IGA Administrator.
- **External case is ended, expired or no longer accepted:** reject or cancel the request and do not fulfill it.
- **Role mapping, eligibility, duration or separation-of-duties check changes:** reject or return the request for a new submission; do not fulfill against stale approval conditions.
- **Directory write or read-back fails or is unknown:** retain operation status for reconciliation or retry; do not mark the assignment verified.

## 6. Controls and Limitations

- A user may request roles only for their own active, eligible identity.
- External requests require an enabled Guest bound to the active external actor and an accepted, non-cancelled, unexpired manager-linked case with a matching Manager.
- Internal requests require an enabled Member and a valid current Manager association.
- The requester supplies justification and duration; server-side validation enforces role eligibility, duration, expiry, duplicate access and separation-of-duties policy.
- Approval is Manager-only. System Owner grants to existing users are a separate alternative process, not an approval stage for this request.
- Local directory read-back and mutable operation records do not establish production enforcement, complete effective-access visibility or immutable evidence.

## 7. References

- [External user process](external_user.md)
- [Internal user process](internal_user.md)
- [Business roles process](business_roles.md)
- [Business Role Grant Process](additional_business_role_grants.md)
- [User self-service process](user_self_service.md)
- [Current system architecture](current_system_architecture.md)
