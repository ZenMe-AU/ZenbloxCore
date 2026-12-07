# Additional Business Role Request Use Case

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This use case describes how an internal or external user requests an existing additional business role for themselves after identity creation. The accountable System Owner for the requested role's system, or an explicitly assigned independent Delegate, approves the request. The Manager and IGA Administrator are not approvers in this request path.

Initial business roles are selected during identity creation: with the invitation for an external user, or during internal Member creation. The System Owner may also grant additional business roles directly for systems they own through the separate [Business Role Grant Process](additional_business_role_grants.md#br01-grant-additional-business-role-to-an-existing-user). That owner-initiated path is distinct from this user-requested path.

A business role exists only when its definition and mappings are valid in the catalog. It maps to groups and optionally application roles for one governed system. It is not a zbig governance persona, system ownership or an individual system role.

**Simulation boundary:** the local actor selector is not production authentication. Identities, catalog entries, requests, decisions and directory writes are local prototype data. The current prototype's business-role request flow requires System Owner and IGA Administrator decisions; it does not yet implement the single System Owner or explicitly assigned Delegate approval described here.

## 2. Actors and Preconditions

- **Primary actors:** Internal user or External user.
- **Approver:** the accountable System Owner for the requested role's system, or an explicitly assigned Delegate who is independent from the requester.
- **Fulfillment:** zbig governance workflow and background worker.
- The requester is active and bound to an enabled Member or Guest.
- The requested business role exists, is available to the requester and is not already granted.
- For an external requester, the Guest is linked to an accepted, current onboarding case, which supplies the engagement end date.
- The requested role belongs to one governed system with an active accountable System Owner. Any Delegate approver is explicitly assigned to that system and independent from the requester.

## 3. Interaction Table

| User | System | Description |
| --- | --- | --- |
| Internal user or External user | zbig governance | **BUR01:** Request an existing business role for their own identity. |
| System Owner or explicitly assigned Delegate | zbig governance approvals | **BUR02:** Approve or reject the request. This is the only approval decision. |
| Background worker | zbig governance | Fulfill an owner-approved request and verify its mapped grants. |

## 4. Main Success Scenario

### BUR01: Request Additional Business Role

```mermaid
flowchart TD
  A[Internal or external user selects an existing business role] --> B[Submit request; fixture may omit justification and requested duration]
  B --> C[Resolve owner and assigned delegates for the role's system]
  C --> D{Requester, role and approver eligible?}
  D -->|No| E[Reject request with reason]
  D -->|Yes| F{External requester?}
  F -->|Yes| G[Check accepted current case and engagement end]
  F -->|No| H[Check enabled Member]
  G --> I[Check policy, duration, existing access and separation of duties]
  H --> I
  I -->|Invalid| E
  I -->|Valid| J[Persist request, role mapping and policy versions]
  J --> K[Route to the System Owner or an eligible assigned Delegate]
```

For external users, the Guest must remain linked to an accepted, current onboarding case, and any assignment expiry cannot exceed the case expiry or engagement end. Effective expiry follows applicable policy; fixture requests may omit a requested duration. The API resolves the accountable System Owner from the requested role's system and rechecks ownership, explicit Delegate assignment, approver independence, eligibility, mapping version, existing access and conflicts when the decision is made and when fulfillment is processed.

The request is routed to the requested role's System Owner or an explicitly assigned Delegate for BUR02. The requester cannot approve their own request. Do not route it to the requester's Manager or IGA Administrator. A System Owner may also initiate a separate direct-grant process.

### BUR02: Approve or Reject the Request

```mermaid
flowchart TD
  A[System Owner or assigned Delegate reviews the user's request] --> B[Recheck system scope, approver independence and current request conditions]
  B --> C{Approver authorized and request still valid?}
  C -->|No| D[Reject or return request; do not grant]
  C -->|Yes| E{Owner or Delegate decision}
  E -->|Reject| F[Record rejection and reason]
  E -->|Approve| G[Create fulfillment operation]
  G --> H[Write mapped grants and read back]
  H --> I{Read-back confirmed?}
  I -->|Yes| J[Mark assignment and operation verified]
  I -->|No or unknown| K[Keep operation visible for reconciliation or retry]
```

The System Owner or explicitly assigned Delegate is the only approver. Fulfillment rechecks ownership, Delegate assignment when applicable, approver independence, eligibility, mapping version, policy, existing access and separation-of-duties rules. A failed or unknown read-back is not a verified assignment.

## 5. Alternate and Exception Flows

- **System Owner or Delegate rejects:** record the decision and reason; no grant is created.
- **No eligible System Owner or Delegate:** keep the request pending or reject it according to tenant policy; do not substitute the Manager or IGA Administrator.
- **External case is ended, expired or no longer accepted:** reject or cancel the request and do not fulfill it.
- **Role mapping, eligibility, applicable expiry or separation-of-duties check changes:** reject or return the request for a new submission; do not fulfill against stale approval conditions.
- **Directory write or read-back fails or is unknown:** retain operation status for reconciliation or retry; do not mark the assignment verified.

## 6. Controls and Limitations

- A user may request roles only for their own active, eligible identity.
- External requests require an enabled Guest bound to the active external actor and an accepted, non-cancelled, unexpired onboarding case. The requested expiry must remain within the case and engagement limits.
- Internal requests require an enabled Member.
- Fixture requests may omit justification and requested duration. Server-side validation still enforces role eligibility, applicable expiry, duplicate access and separation-of-duties policy.
- Approval is by the requested role's accountable System Owner or an explicitly assigned Delegate who is independent from the requester. The Manager and IGA Administrator are not approvers. Direct System Owner grants to existing users are a separate process, not an approval stage for this request.
- Local directory read-back and mutable operation records do not establish production enforcement, complete effective-access visibility or immutable evidence.

## 7. References

- [External user process](external_user.md)
- [Internal user process](internal_user.md)
- [Business roles process](business_roles.md)
- [Business Role Grant Process](additional_business_role_grants.md)
- [User self-service process](user_self_service.md)
- [Target system architecture](target_system_architecture.md)
