# Business Role Grant Process Document

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This document defines the direct System Owner path for granting an additional business role to an existing internal or external user for a system they own. It is separate from the user's option to request a role for themselves through the owner/delegate approval flow in [additional_business_role_request.md](additional_business_role_request.md). Initial business roles are selected during identity creation: with the invitation for an external user, or during internal Member creation.

A business role exists only when its definition and mappings are valid in the catalog. It is distinct from a system role, which is an application role defined on that system's service principal, and from a zbig governance persona. The System Owner can grant only existing business roles for systems they own. System access roles selected during external onboarding follow the per-system approval flow in the System Owner process.

## 2. Business Context

```mermaid
flowchart LR
  owner[System Owner]
  internal[Internal user]
  external[External user]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    catalog[Validated business-role catalog]
    worker[Background worker]
    directory[Microsoft Entra connector]
    state[(Azure Table Storage and immutable evidence store)]
  end
  owner -->|Grant an existing business role to a user| portal
  portal --> api
  api --> catalog
  api -->|Record grant and queue fulfillment| worker
  worker -->|Write and verify mapped grants| directory
  api --> state
  worker --> state
  directory --> state
```

## 3. Interaction Table

| User | System | Description |
| --- | --- | --- |
| System Owner | zbig governance | **BR01:** Grant an existing business role for a system they own to an existing internal or external user. |
| Background worker | zbig governance | Fulfill the owner-authorized grant and verify its mapped assignments. |

## 4. Process Flow

### BR01: Grant Additional Business Role to an Existing User

```mermaid
flowchart TD
  A[System Owner selects an existing internal or external identity] --> B[Select an existing business role for an owned system]
  B --> C[Optional fixture inputs: justification and requested duration]
  C --> D{Owner scope, identity, eligibility and policy valid?}
  D -->|No| E[Reject grant and resolve prerequisites]
  D -->|Yes| F[Check duplicate access, conflicts, mapping and expiry]
  F -->|Invalid| E
  F -->|Valid| G[Record the System Owner grant decision]
  G --> H[Create fulfillment operation]
  H --> I[Write mapped grants and read back]
  I --> J{Read-back confirmed?}
  J -->|Yes| K[Mark assignment and operation verified]
  J -->|No or unknown| L[Keep operation visible for reconciliation or retry]
```

The System Owner must own the role's system. The identity must be active and eligible; an external Guest must be linked to its accepted, current onboarding case. Assignment expiry cannot exceed the relevant identity or engagement limits. The application must recheck owner scope, role mapping, eligibility, policy, existing access and separation-of-duties rules before fulfillment. This direct owner-initiated grant has no separate approval stage; user-initiated requests are approved through the separate System Owner or explicitly assigned Delegate process.

## 5. Controls and Limitations

- Initial business roles are assigned during invitation or Member creation. After creation, a user may request an additional role for themselves through the self-service request process, or a System Owner may use this direct grant path for an owned system.
- The System Owner is restricted to existing business roles for owned systems; the target identity must be active and eligible.
- External targets must be linked to an accepted, non-cancelled, unexpired manager-linked case. Grant expiry remains bounded by applicable engagement and case dates.
- This process grants business roles only; it does not approve separately requested system roles.
- Provider read-back must be authoritative for the connector's declared scope; incomplete effective-access visibility must be disclosed, and operation evidence must be immutable and attributable.
- The catalog design must define whether business roles may bundle groups and application roles, and how mapping versions are approved and audited.

## 6. References

- [External user process](external_user.md)
- [Internal user process](internal_user.md)
- [System Owner process](system_owner.md)
- [Additional business-role request process](additional_business_role_request.md) and [request use case](additional_business_role_request_use_case.md)
- [Business roles process](business_roles.md)
- [Systems and system roles process](system_roles.md)
- [Additional business-role request use case](additional_business_role_request_use_case.md)
- [User self-service process](user_self_service.md)
- [Target system architecture](target_system_architecture.md)
