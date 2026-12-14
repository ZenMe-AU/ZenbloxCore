# User Self-Service Process Document

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This document defines how internal and external users will view their own scoped identity, request, assignment and operation status in the planned application. The flow is shared; identity-specific onboarding details are shown only when applicable.

The identity provider and authentication assurance are deployment-design decisions. Status coverage depends on connected authoritative sources and providers; the interface must disclose gaps and define notification behavior.

## 2. Business Context

```mermaid
flowchart LR
  internal[Internal user]
  external[External user]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    state[(Azure Table Storage and immutable evidence store)]
    entraConnector[Microsoft Entra and provider connectors]
  end
  subgraph azureTenant[Azure Tenant]
    entraPortal[Microsoft Entra ID portal]
    graphApi[Microsoft Graph API]
  end
  internal -->|View own requests and assignments| portal
  external -->|View own onboarding, requests and assignments| portal
  portal -->|Authenticated requests| api
  api -->|Load identity-scoped snapshots| state
  api -->|Read directory-backed status| entraConnector
  entraConnector <-->|Microsoft Graph requests and responses| graphApi
```

## 3. Interaction Table

| User | System | Description |
| --- | --- | --- |
| Internal user or External user | zbig portal | **US01:** View identity-scoped onboarding (where applicable), requests, assignments and current operation status. |

## 4. Process Flow

### US01: View Personal Status

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Internal or external identity opens portal] --> B[API resolves tenant and active identity]
  B --> C[Load identity-scoped snapshots]
  C --> D[Show applicable identity, onboarding, requests, assignments and status]
  D --> E[Refresh after actions or background processing]
  E --> B
  end
```

The API scopes the snapshot to the active identity and its bound identity. External users can see invitation and onboarding status alongside governance requests and assignments; internal users see their identity and governance status. The portal does not promise a separate notification when an approval or background operation completes.

## 5. Controls and Limitations

- The API must authorize the authenticated tenant and identity before loading status; client-side filtering is not an authorization boundary.
- Status is limited to records associated with the bound identity and does not establish direct, inherited or out-of-band access.
- Status must distinguish decision state from provider fulfillment and verification. Evidence must be attributable, immutable, and retained under approved policy.

## 6. References

- [External user process](external_user.md)
- [Internal user process](internal_user.md)
- [Access review process](access_review.md)
- [Target system architecture](target_system_architecture.md)
