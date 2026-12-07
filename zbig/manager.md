# Manager Relationship Process

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

Manager is a relationship between people, not a governance persona or assignable role. Each human identity may have a `managerIdentityId` property that identifies the internal user who manages that person. Any internal user can manage another person when this relationship is recorded. Linked Member and Guest accounts share the relationship on their human identity.

An authenticated internal user may initiate an onboarding action only for a person whose `managerIdentityId` matches the acting user's human identity. The system checks this relationship on every request and again before fulfillment; a client-supplied manager name or ID is not proof of authority.

## 2. External User Onboarding

The internal user recorded in the external person's `managerIdentityId` may create the external-user case, provide its purpose, select business roles, and approve those business roles at submission. Each affected system's System Owners independently decide system access roles. Invitations and approved grants are processed only under the external onboarding flow.

An external identity stores `managerIdentityId` for its internal manager. Changing that property updates the relationship; it does not automatically revoke existing grants. Cancellation and access removal follow the separate external-user and assignment workflows.

## 3. Internal User Creation

The internal user recorded in the subject's `managerIdentityId` may submit an internal-user request and approve its initial business roles. The Manager relationship does not approve system access roles: each affected system's independent System Owner decides its own roles. Member creation waits until all required owner decisions resolve. If an existing Guest is selected, the new Member links to the same human identity; the Guest is then disabled, stripped of all permissions, and verified to have zero effective access.

The managing internal user must differ from the subject. A missing, conflicting, or unverified manager relationship fails closed and leaves the request unresolved for correction.

## 4. Updating the Manager Relationship

```mermaid
flowchart TD
  A[Receive authoritative manager change] --> B[Resolve subject and manager human identities]
  B --> C{Both identities and relationship valid?}
  C -->|No or unknown| D[Keep previous relationship and expose reconciliation issue]
  C -->|Yes| E[Update subject identity's managerIdentityId]
  E --> F[Record source, version and attributable evidence]
  F --> G[Recheck pending requests against the current relationship]
```

The authoritative source and update permission are deployment-design decisions. The relationship belongs to the human identity, not to an independently configurable Manager role. A relationship change does not rewrite completed approval evidence or retroactively revoke access.

## 5. Controls

- Require the acting identity to have an enabled internal Member account and match the subject identity's current `managerIdentityId`.
- Recheck tenant, manager relationship, request version, policy and subject identity before approval and fulfillment.
- Require the acting internal user to differ from the subject.
- Record the manager identity and relationship version with each decision for attribution.
- Do not infer the relationship from display names, email similarity, or a client-supplied manager value.

## 6. References

- [External User process](external_user.md)
- [Internal User process](internal_user.md)
- [Additional Business Role Request Use Case](additional_business_role_request_use_case.md)
- [System Owner process](system_owner.md)
- [Target system architecture](target_system_architecture.md)
