# Additional Business Role Request Process

## Purpose

Internal and external users can request additional business roles for themselves after identity creation. The accountable System Owner for the requested role's system, or an explicitly assigned independent Delegate, approves the request. Direct System Owner grants for existing users are a separate process documented in [additional_business_role_grants.md](additional_business_role_grants.md).

Initial business roles are selected during identity creation: with the invitation for an external user, or during internal Member creation. This request flow is for additional roles only.

## Process

1. The user selects a validated business role for themselves and provides a justification and requested duration.
2. The service validates the user's identity and eligibility. For external users, the Guest must be linked to an accepted, current onboarding case. The service resolves the accountable System Owner for the requested role's system and any explicitly assigned Delegates.
3. The request is routed to the System Owner or an eligible assigned Delegate. This is the only approval stage; the requester cannot approve their own request, and there is no Manager or IGA Administrator approval.
4. On approval, the service rechecks system ownership, Delegate assignment when applicable, approver independence, eligibility, policy, mapping, duration, existing access and separation-of-duties rules, then fulfills and verifies the mapped grants.
5. Rejection, changed policy, expired eligibility or an unknown provider result prevents the request from being marked fulfilled or verified.

See the detailed [Additional Business Role Request Use Case](additional_business_role_request_use_case.md) for preconditions, alternate flows and controls.

## Scope

A business role is distinct from a system role and a zbig governance persona. This request grants only the selected business role and its mapped entitlements. It does not substitute for the separate System Owner grant process.

## References

- [External user process](external_user.md)
- [Internal user process](internal_user.md)
- [Business roles process](business_roles.md)
- [System Owner grant process](additional_business_role_grants.md)
- [Additional Business Role Request Use Case](additional_business_role_request_use_case.md)
- [Target system architecture](target_system_architecture.md)
