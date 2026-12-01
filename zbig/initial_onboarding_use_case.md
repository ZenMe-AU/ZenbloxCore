# External User Access and Internal User Creation

## Overview

A system owner starts an External User access case for a sponsored person using an external email address and an accountable sponsor. zbig creates the onboarding case and Microsoft Entra External User account. The External User authenticates with their home identity provider and can use zbig and receive approved system access as an External User; no Internal User account is required.

External User access is governed by approved business roles and remains assigned to the External User until expiry or cancellation. This process does not create Internal User identities, link External and Internal User accounts, or retire External User access because of an change. Becoming an Internal User requires a separate, explicitly implemented process; it is not part of this use case.

System ownership is a separate catalog assignment: each enterprise application has one accountable System owner and may have explicit delegates, while an owner may be assigned multiple systems. Creating a onboarding case or selecting a business role does not grant ownership of that role's system; system-owner actions are limited to systems assigned to that owner.

Identity roles — Only business roles (requestable entitlement bundles mapped to Entra ID groups) validated in the catalog can be selected. The prototype simulates these steps and does not connect to Entra ID.

## Business Context

```mermaid
flowchart LR
  externalUser[External User<br/>identity]
  internalUser[Internal User<br/>identity]
  owner[System owner]
  zbig[zbig application]
  entra[Microsoft Entra ID]

  owner -->|Creates and manages sponsored access case| zbig
  externalUser -->|Accepts invitation with home identity| entra
  externalUser -->|Uses zbig and approved system access| zbig
  zbig -->|Create External User and assign approved groups| entra
  internalUser -->|Uses Internal User account| entra
  
```

## Process Flow

```mermaid
flowchart TD
  A[System owner starts External User access case] --> B[Enter external email, sponsor, purpose, and validated business roles]
  B --> C[Create onboarding case and Microsoft Entra External User]
  C --> D{External User creation successful?}
  D -->|No| E[Return structured error to system owner]
  E --> F[Retry, correct details, or cancel]
  F --> C
  D -->|Yes| G[Send External User invitation]
  G --> H[External User accepts with home identity provider]
  G --> I[Manager and resource owner or delegate review selected roles]
  H --> J{Invitation accepted and required approvals complete?}
  I --> J
  J -->|No| K[Keep External User case open; do not assign pending roles]
  K --> L[Resolve issue or cancel]
  L --> J
  J -->|Yes| M[Assign approved Entra groups to External User]
  M --> N{Assignment write and read-back successful?}
  N -->|No| O[Keep operation open for retry or reconciliation]
  O --> M
  N -->|Yes| P[External User uses zbig and approved system access]
  F -->|Cancel| Q[Cancel case and remove External User access as policy allows]
  L -->|Cancel| Q
  P -->|Expiry or cancellation| Q
  Q --> R[Record removal and notification outcome]
```

## Identity and Access Rules

- An onboarding case is workflow state, not an identity.
- An External User is an external human identity. Require an accountable sponsor.
- External Users can use zbig and receive approved business-role access as External Users; an Internal User identity is not a prerequisite.
- Internal identity creation belongs to a separate process based on the authoritative source.
- External access is removed on expiry or cancellation as policy allows; failed or unknown removal remains an open operation.
- Identity roles (governance personas, including System owner) cannot be granted by this onboarding flow. Assigning them requires a separate privileged-role workflow and independent authorization. Onboarding assigns only business roles validated in the catalog.
- The prototype's match and Entra operations are simulations; production requires authenticated source events, server-side authorization, durable operations, and authoritative provider read-back.
