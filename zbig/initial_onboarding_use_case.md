# External User Access and Internal User Creation

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## Overview

The Manager, including a System Owner acting as the inviter, starts an External User access case for an external person using an external email address. The Manager selects existing business roles and separately selects system access roles. At submission, the Manager approves the selected business roles; there is no separate Manager approval task. The planned application creates the onboarding case, sends the invitation, and provisions a Microsoft Entra External User account after acceptance. No Internal User account is required by this external-user use case.

Business-role grants and system-access-role grants are handled separately. Manager-approved business roles do not wait for System Owner decisions. Each affected system's roles require an independent decision for that system and are applied only after invitation acceptance; a rejection for one system does not block approved roles for another. A business-role-only invitation has no System Owner approval stage.

The system's accountable owner independently decides its system access roles; the inviting Manager's approval applies to business roles only. The owner-side approver must differ from the inviter/Manager and the External User. If the inviter/Manager is also the affected System Owner, an explicitly assigned, authorized Delegate for that system may provide the independent owner-side approval. The Delegate must differ from the inviter/Manager and the External User. If no eligible Delegate is available, keep only that system's roles pending; do not fulfill them without owner-side approval. System ownership remains a separate catalog assignment; starting a case does not grant ownership.

External User access remains assigned until expiry or cancellation under this process. This external-user use case does not create Internal User identities, link External and Internal User accounts, or retire External User access because of a change. A separate Manager-initiated internal-user request may select an existing Guest to prefill person details and, after Member creation and verification, remove access from and disable that Guest. A business role exists only when its catalog definition is valid; it may map to directory groups and application roles. System access roles are selected separately. Neither kind of access grants a governance persona such as System Owner. Entra provisioning, invitation delivery, and provider read-back are target integrations whose configuration and operational requirements are defined during planning and deployment design.

## Business Context

```mermaid
flowchart LR
  externalUser[External User<br/>identity]
  internalUser[Internal User<br/>identity]
  manager[Manager]
  owner[System owner]
  delegate[Authorized independent delegate]
  zbig[zbig application]
  entra[Microsoft Entra ID]

  manager -->|Starts invitation and approves business roles| zbig
  owner -->|Approves access for owned system| zbig
  delegate -->|Decides owner stage only when Manager is also system owner| zbig
  externalUser -->|Accepts invitation with home identity| entra
  externalUser -->|Uses zbig and approved system access| zbig
  zbig -->|Create Guest and apply approved grants| entra
  internalUser -->|Uses Internal User account| entra
  
```

## Process Flow

```mermaid
flowchart TD
  A[Manager starts manager-linked case] --> B[Enter identity, purpose, location and expiry]
  B --> C[Select existing business roles and separate system access roles]
  C --> D{Case, roles and approvers valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Manager approves business roles at submission]
  F --> G[Send External User invitation]
  F --> H[Route each system's roles to its owner or explicitly assigned Delegate when Manager is also owner]
  G --> I[External User accepts invitation]
  I --> J[Create Guest and link External User actor]
  J --> K[Apply Manager-approved business roles]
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
  Q --> R{Expiry or cancellation?}
  R -->|No| S[External User uses approved access]
  R -->|Yes| T[Remove case-specific access and record outcome]
  S --> R
```

## Identity and Access Rules

- An onboarding case is workflow state, not an identity.
- A Manager starts the case, is accountable for the external-user invite, and approves selected business roles at submission. A System Owner may also act as the Manager/inviter.
- The Manager selects existing business roles and system access roles separately. Business roles are approved by the Manager and do not require a System Owner decision; system access roles require an independent decision for each affected system.
- The owner-stage approver must differ from the inviter/Manager and the External User. When the inviter/Manager is also the affected System Owner, an explicitly assigned, authorized Delegate for that system may provide the independent owner-side approval. The Delegate must differ from the inviter/Manager and the subject. If no eligible Delegate is available, only the affected system's roles remain pending.
- Owner decisions and fulfillment are scoped per system. A rejection prevents only that system's roles from being granted; it does not block approved roles for another system. Both business-role and system-role grants wait for invitation acceptance before fulfillment.
- External Users can use zbig and receive approved access as External Users; an Internal User identity is not a prerequisite. Internal identity creation follows the separate Manager-requested process in [I02](internal_user.md#i02-request-and-create-internal-user).
- External access is removed on expiry or cancellation as policy allows; failed or unknown removal remains an open operation.
- Governance personas, including System Owner, cannot be granted by this onboarding flow. Assigning them requires a separate privileged-role workflow and independent authorization.
- The planned application requires authenticated source events, server-side authorization, durable operations, and authoritative provider read-back. The identity source, Entra permissions, invitation delivery, recovery behavior, and evidence requirements remain deployment-design decisions.
