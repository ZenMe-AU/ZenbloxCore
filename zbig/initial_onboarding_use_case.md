# External User Access and Internal User Creation

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## Overview

An authenticated internal user starts an External User access case using an external email address. The submitter selects existing business roles and separately selects system access roles, and approves the selected business roles at submission. The subject's identity and manager relationship are not prerequisites for onboarding. The planned application creates the onboarding case, sends the invitation, and provisions a Microsoft Entra Guest account after acceptance. No Member account is required by this external-user use case.

Business-role grants and system-access-role grants are handled separately. Business roles approved by the submitting internal user do not wait for System Owner decisions. Each affected system's roles require an independent decision for that system and are applied only after invitation acceptance; a rejection for one system does not block approved roles for another. A business-role-only invitation has no System Owner approval stage.

The affected system's independently assigned System Owner decides its system access roles; the submitter's approval applies to business roles only. The owner deciding a system's roles must differ from both the submitting internal user and the external subject. If the submitter is also one of that system's owners, another assigned System Owner must decide. If no independent owner is available, keep that system's roles pending until an owner is assigned. System ownership is a separate catalog assignment; submitting a request does not grant system ownership.

External User access remains assigned until explicitly cancelled under this process. This external-user use case does not create an Internal User account or retire External User access because of an employment change. A separate internal-user request from an authenticated internal user may select an existing Guest to prefill person details; after Member creation and verification, both accounts link to the same human identity and the Guest is disabled, stripped of all permissions and verified to have zero effective access. A business role exists only when its catalog definition is valid; it may map to directory groups and application roles. System access roles are selected separately. Neither kind of access grants a governance persona such as System Owner. Entra provisioning, invitation delivery, and provider read-back are target integrations whose configuration and operational requirements are defined during planning and deployment design.

## Business Context

```mermaid
flowchart LR
  externalUser[External User<br/>identity]
  internalUser[Internal user]
  owner[System owner]
  zbig[zbig application]
  entra[Microsoft Entra ID]

  internalUser -->|Starts invitation and approves business roles| zbig
  owner -->|Approves access for owned system| zbig
  externalUser -->|Accepts invitation with home identity| entra
  externalUser -->|Uses zbig and approved system access| zbig
  zbig -->|Create Guest and apply approved grants| entra
  internalUser -->|Uses Internal User account| entra
  
```

## Process Flow

```mermaid
flowchart TD
  A[Internal user starts case] --> B[Enter identity, purpose and location]
  B --> C[Select existing business roles and separate system access roles]
  C --> D{Case, roles and approvers valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Submitting internal user approves business roles at submission]
  F --> G[Send External User invitation]
  F --> H[Route each system's roles to an independent assigned System Owner]
  G --> I[External User accepts invitation]
  I --> J[Create Guest and link External User identity]
  J --> K[Apply submitter-approved business roles]
  H --> L{Decision for each affected system}
  J --> L
  L -->|Approved| M[Apply that system's roles after acceptance]
  L -->|Pending| N[Keep that system's roles pending]
  L -->|Rejected| O[Do not grant that system's roles]
  L -->|No system roles| P[No owner approval stage]
  K --> Q[Show each grant set's independent outcome]
  M --> Q
  N --> Q
  O --> Q
  P --> Q
  Q --> R[External User uses approved access]
  R -->|Explicit cancellation| T[Remove case-specific access and record outcome]
```

## Identity and Access Rules

- An onboarding case is workflow state, not an identity.
- An authenticated internal user submits the case and approves selected business roles at submission. The submitter must differ from the subject.
- The submitting internal user selects existing business roles and system access roles separately. Business roles are approved at submission and do not require a System Owner decision; system access roles require an independent decision for each affected system.
- Each owner-stage approver must be an assigned System Owner who differs from both the submitter and subject. If the submitter is also a System Owner, another assigned owner decides; without an independent owner, only that system's roles remain pending.
- Owner decisions and fulfillment are scoped per system. A rejection prevents only that system's roles from being granted; it does not block approved roles for another system. Both business-role and system-role grants wait for invitation acceptance before fulfillment.
- External Users can use zbig and receive approved access as External Users; an Internal User identity is not a prerequisite. Internal identity creation follows the separate request process in [I02](internal_user.md#i02-request-and-create-internal-user).
- External access is removed on explicit cancellation; failed or unknown removal remains an open operation.
- Governance personas, including System Owner, cannot be granted by this onboarding flow. Assigning them requires a separate privileged-role workflow and independent authorization.
- The planned application requires authenticated source events, server-side authorization, durable operations, and authoritative provider read-back. The identity source, Entra permissions, invitation delivery, recovery behavior, and evidence requirements remain deployment-design decisions.
