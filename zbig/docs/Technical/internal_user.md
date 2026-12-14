# Internal User Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This document defines target internal-user processes, including requests submitted by an authenticated internal user, role approvals and Internal User creation. Identity association and retirement of a selected existing External User are defined in the [post-provisioning process](external_user_retirement.md).

The authoritative employee source, authentication provider, and directory connector are deployment-design decisions. This is an explicit request and retirement flow, not a directory-object conversion: the External User and Internal User are separate accounts linked to the same real-human identity. Ordinary external-user onboarding does not create or retire an Internal User or External User through this flow.

## 2. Business Context Diagram

```mermaid
flowchart LR
  internal[Internal user]
  owner[System owner]
  igaAdmin[IGA Administrator]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    entraConnector[Microsoft Entra and provider connectors]
    state[(Azure Table Storage and immutable evidence store)]
  end
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID portal]
    graphApi[Microsoft Graph API]
  end
  internal -->|Request internal user; view assigned access and status| portal
  owner -->|Decide system access roles for owned systems| portal
  igaAdmin -->|Monitor eligible operations| portal
  portal -->|Session, snapshots and commands| api
  api -->|Queue and process work| worker
  api -->|Create and read identities| entraConnector
  worker -->|Provision and verify changes| entraConnector
  entraConnector <-->|Microsoft Graph requests and responses| graphApi
  api --> state
  worker --> state
  entraConnector --> state
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action ID has a matching process flow in section 4.

| User | System | Description |
| --- | --- | --- |
| Internal user | zbig onboarding | **I02:** Request creation of an internal user. |
| System Owner other than the submitting user and subject | zbig internal-user approvals | **I05:** Independently approve or reject system access roles for owned systems. |
| System owner | zbig governance | **I07:** Attest or revoke an internal-user assignment for an owned system (shared flow AR01). |
| IGA Administrator | zbig administration and governance | **I08:** Monitor failed operations. |
| Internal user | zbig portal | **I09:** View scoped identity, request, assignment and status information (shared flow US01). |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated snapshot and command requests; the API checks tenant and identity scope. |
| zbig API | Azure Table Storage and immutable evidence store | Persists identities, linked accounts, cases, catalog entries, requests, assignments, operations and attributable evidence. |
| zbig internal-user workflow | Microsoft Entra and provider connectors | Creates and verifies the Internal User after all system-role decisions resolve, then invokes the [post-provisioning process](external_user_retirement.md) for identity association and any required External User retirement. |
| zbig governance workflow | Provider connectors | Writes or removes mapped group and application-role grant reasons and verifies provider outcomes. |
| zbig background worker | Workflow services and Azure Table Storage | Processes queued operations and resulting state. |

Source authentication, provider permissions, connector coverage, and evidence retention must be defined during deployment design.

## 4. Process Flows

### I02: Request and Create Internal User

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Internal user starts request] --> B{Existing External User for this person?}
  B -->|Yes| C[Select External User from search; copy all available person details]
  B -->|No| D[Enter name, surname, telephone number and external email]
  C --> AA[Select system access roles]
  D --> AA
  AA --> F{Requester authorized, identity and roles valid, and requester differs from subject?}
  F -->|No| G[Reject or correct request]
  F -->|Yes| I[Route system access roles to each system's assigned owners]
  I --> J["Independent System Owners (SoD approvers) decide each system's roles"]
  J --> K{All system-role decisions resolved?}
  K -->|No| L[Keep request pending; do not create Internal User]
  L --> J
  K -->|Yes| M[Request Internal User creation with baseline groups and approved roles; omit rejected roles]
  N{Internal User creation and Entra read-back verified?}
  N -->|No or unknown| O[Record failure or unresolved outcome; leave selected External User unchanged]
  N -->|Yes| R[Request any approved roles hosted in other governed systems]
  N -->|Yes| P[Continue in the post-provisioning process]
  S[Record provider outcomes; keep failed or unknown fulfillment visible]
  end
  subgraph entra["Microsoft Entra ID"]
  Q[Create Internal User and supported directory grants; provide authoritative read-back]
  end
  subgraph target["Other governed systems, when applicable"]
  T[Apply supported approved roles and provide read-back]
  end
  M --> Q --> N
  R -->|Other systems require fulfillment| T --> S
  R -->|No other systems require fulfillment| S
```

After Internal User creation and read-back are verified, zbig must associate the Internal User account with the request subject's human identity using the tenant-scoped directory account returned by provisioning. The association must be unique; never overwrite a conflicting identity association. If an existing External User was selected, both accounts must reference that same identity. Association and any required External User cleanup outcomes are handled by the [post-provisioning process](external_user_retirement.md). Until identity association is resolved, deny identity-scoped self-service and do not create another Internal User merely because association failed. Authentication and the trusted account-to-human mapping remain deployment-design decisions.

### I05: System Owner Decision

Shared process: [SO04: Decide System Access Roles](system_owner.md#so04-decide-system-access-roles). Each affected system is decided independently under Segregation of Duties (SoD), and the approver must differ from both the submitter and subject.

### I07: Attest or Revoke an Assignment

Shared process flow: [AR01: Review, Attest or Revoke an Assignment](access_review.md#ar01-review-attest-or-revoke-an-assignment). Other valid reasons for the same group or application role are preserved. Assignments without a provider-supported identity mapping remain unverified.

### I08: Monitor Failed Governance Operation

The administration worklist shows operation outcomes. Failed or unknown outcomes remain visible until reconciled or resolved.

### I09: View Personal Status

Shared flow: [US01: View Personal Status](user_self_service.md#us01-view-personal-status), which applies to internal and external users.

## 5. Controls and Limitations

- The backend must check tenant and authenticated-identity scope, onboarding authorization, owner scope, approver independence (SoD), eligibility and current approval policy. Governance commands must use idempotency keys and snapshot versions; stale writes are rejected.
- The HR source and baseline-access policy must be authoritative, approved, versioned and auditable before automatic assignment is enabled.
- Provider failures, delayed work and unknown outcomes must remain visible rather than being treated as verified. Evidence must be immutable and attributable.
- Policy and system-ownership changes must be checked at command execution so concurrent changes cannot silently invalidate authorization.

## 6. References

- [Target system architecture](target_system_architecture.md) and [external user process](external_user.md)
- [Post-provisioning identity association and External User retirement](external_user_retirement.md)
- [Access review process](access_review.md)
- [Documentation index](../../README.md)
- [Target system architecture](target_system_architecture.md)
