# Programmer Onboarding Test Scenario

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## 1. Purpose and Scope

This target scenario covers a programmer's identity and access onboarding, including an optional initial period as an external Guest before employment as an internal user. Recruitment, employment contracts, payroll and equipment provisioning are outside its scope. The people, systems, roles and mappings below are illustrative test data, not existing catalog entries or deployed integrations.

The Programmer is joining the organization. Their Manager requests an enabled internal Member account and initial access. The request includes the existing **Developer collaboration** business role for the example Source Control system, mapped to a directory group, and separate system access roles: **Repository contributor** for Source Control and **Development environment user** for Development Platform. Each system has a different accountable System Owner, independent of the Manager and Programmer. No existing Guest is selected in this scenario.

In the Guest-first scenario, the Programmer initially joins as an external user. The Manager creates an external-user invitation and case with a business purpose and expiry, approves the selected business role and requests separate system access roles. The Programmer accepts the invitation and receives a Guest account and approved external access. Later, after the Programmer accepts employment, the Manager starts a separate internal-user request and selects that Guest to prefill the available person details. After the new Member is created and verified, zbig removes the selected Guest's case and governance grants and disables the Guest. This is not a conversion or an identity-object link between the Guest and Member.

Before submission, the Manager must be authorized, the identity details and requested roles must be valid, the business role must exist in the catalog, and each system must have an eligible owner. The configured baseline groups are separate from the business-role catalog. Directory, application and evidence integrations are target capabilities subject to deployment design; this document does not assert that they are implemented.

## 2. Business Context Diagram

```mermaid
flowchart LR
  manager[Manager]
  programmer[Programmer]
  owners[Independent System Owners]
  delegate[Assigned independent Delegate]
  subgraph zbig[Planned zbig application]
    portal[Portal]
    api[API and workflow services]
    worker[Background worker]
    state[(Azure Table Storage and evidence store)]
    connectors[Entra and provider connectors]
  end
  entra[Microsoft Entra ID]
  source[Example Source Control system]
  platform[Example Development Platform system]

  manager -->|Invite Guest or request Member and approve business roles| portal
  owners -->|Decide external and internal system access roles| portal
  delegate -->|Decide when Manager is also System Owner| portal
  programmer -->|View own identity and access status| portal
  programmer -->|Accept Guest invitation with home identity| entra
  portal -->|Authenticated requests| api
  api -->|Persist and read workflow state| state
  api -->|Queue provisioning| worker
  worker -->|Provision and verify| connectors
  worker -->|Record outcomes| state
  connectors -->|Issue invitation, provision identities, manage grants and retire Guest| entra
  connectors -->|Target integration where supported| source
  connectors -->|Target integration where supported| platform
```

## 3. Interaction Tables

### Table 1: User-to-System Interactions

Each action has a matching process flow in section 4. The owner decision flow is performed independently for each affected system.

| User | System | Description |
| --- | --- | --- |
| Manager | zbig external-user onboarding | **P05:** Create the Programmer's external-user case and invitation, select roles and approve the business role at submission. |
| Programmer | Microsoft Entra invitation | **P06:** Accept the Guest invitation and provide required profile details. |
| System Owner, or explicitly assigned Delegate for a same-person conflict | zbig external-user approvals | **P07:** Independently approve or reject the requested Guest system access roles for the approver's system. |
| Manager | zbig internal-user onboarding | **P01:** Enter the Programmer's identity details or select an existing Guest, then submit requested roles and approve the business role. |
| System Owner, or explicitly assigned Delegate for a same-person conflict | zbig internal-user approvals | **P02:** Independently approve or reject the requested system access roles for the approver's system. |
| Programmer | zbig portal | **P04:** View their own identity, requests, assignments and operation status. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated requests and commands; the API authorizes the tenant and actor. |
| zbig API and workflow services | Azure Table Storage and evidence store | Persist and retrieve cases, invitations, requests, decisions, identity associations, assignments, operations and attributable evidence. |
| zbig workflow services | zbig background worker | Queue external invitation and provisioning work; queue Member creation after all internal system-role decisions are resolved. |
| zbig background worker | Microsoft Entra and provider connectors | Issue the Guest invitation and process approved grants; create and verify the Member, then remove access from and disable a selected Guest after Member verification. |
| Entra and provider connectors | Microsoft Entra ID | Issue invitations, provision and read Guest and Member identities, manage supported group and application-role grants, and disable and verify a selected Guest. |
| Provider connectors | Example Source Control and Development Platform systems | Apply or verify supported system access through target integrations where configured; connector coverage and permissions are deployment decisions. |

## 4. Process Flows

### Guest-First Success Scenario

1. The Manager submits an external-user case and invitation for the Programmer, with a business purpose, expiry, the Developer collaboration business role and the two separate system access roles (P05).
2. The Source Control and Development Platform owners independently approve their respective Guest system access roles (P07). The Programmer accepts the invitation (P06); these decisions may occur before or after acceptance. After acceptance, zbig creates and links the Guest, applies the Manager-approved business role and fulfills each approved system role. Provider read-back confirms the example grants.
3. The Programmer works as an external user with the verified Guest access. Later, the Programmer accepts employment; the Manager starts a new internal-user request, explicitly selects the Programmer's Guest and selects the required initial Member roles (P01). The prior external approvals do not approve the new internal request.
4. The owners independently approve the two internal system access roles (P02). Once all internal decisions are resolved, zbig creates and verifies the enabled Member, automatically associates the Programmer's internal actor, and applies and verifies the approved Member grants.
5. After Member verification, zbig removes the selected Guest's case and governance grant reasons, revokes sessions and tokens where supported, disables the Guest and verifies supported cleanup (P02). The Programmer signs in as the internal user and views their identity and verified access status (P04).

The outcome is successful only when the Member, actor association, intended grants and supported Guest cleanup are verified. Pending decisions, failures, unknown outcomes and unsupported cleanup remain visible as described in the flows below; they are not reported as successful. The transition requires the separate internal request and is not triggered automatically by the external invitation.

### P05: Invite the Programmer as a Guest

```mermaid
flowchart TD
  A[Manager starts external-user invitation and case] --> B[Enter the Programmer's external email, purpose, location and expiry]
  B --> C[Select existing business role and separate system access roles]
  C --> D{Manager, case, roles and approvers valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Manager approves business role at submission]
  F --> G[Record case and queue invitation]
  F --> H[Route each system's roles for independent P07 decisions]
  G --> I[Send invitation for the Programmer to accept in P06]
```

The external case is associated with the Manager and has an approved business purpose and expiry. The Manager's approval covers the business role only. Invitation delivery and provider integrations are deployment-design decisions.

### P06: Accept the Guest Invitation

```mermaid
flowchart TD
  A[Programmer opens the invitation using their home identity] --> B[Provide first name, surname and telephone number]
  B --> C{Invitation and Manager-linked case valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link External User actor to Guest]
  F --> G[Apply Manager-approved business role and verify outcome]
  F --> H{Decision for each requested system role?}
  H -->|Approved| I[Apply that system's roles and verify outcome]
  H -->|Pending| J[Keep that system's roles pending]
  H -->|Rejected| K[Do not grant that system's roles]
```

No initial grant is fulfilled before invitation acceptance. Business-role grants do not wait for system-owner decisions; each system's approved roles are fulfilled independently after acceptance. Failed or unknown provider outcomes remain visible and are not marked verified.

### P07: Decide Guest System Access

```mermaid
flowchart TD
  A[System Owner opens task for their system] --> B[Check ownership, independence, policy and case state]
  B --> C{Approver eligible and request valid?}
  C -->|No| D[Keep decision pending or reject invalid command]
  C -->|Yes| E{Decision}
  E -->|Reject| F[Record rejection for this system only]
  E -->|Approve| G{Invitation accepted?}
  G -->|No| H[Record approval and wait for acceptance]
  G -->|Yes| I[Apply this system's roles and verify outcome]
  H --> I
```

The owner-side approver must differ from the Manager and Programmer. If the Manager is also the affected System Owner, only an explicitly assigned authorized Delegate independent of both may decide; without one, that system's roles remain pending. A rejection affects only that system. Decisions for different systems do not block one another or the Manager-approved business role.

### P01: Submit Programmer Onboarding Request

```mermaid
flowchart TD
  A[Manager starts internal-user request] --> B{Existing Guest selected for the Programmer?}
  B -->|No| C0[Enter name, surname, telephone and external email]
  B -->|Yes| C1[Select Guest and prefill available person details]
  C0 --> C[Select location and enabled account status]
  C1 --> C
  C --> D[Select existing business role and separate system access roles]
  D --> E{Manager, identity, roles and uniqueness valid?}
  E -->|No| F[Reject or correct request]
  E -->|Yes| G[Manager approves business role at submission]
  G --> H[Record request and route each system's roles for P02]
```

The Manager must be authorized and independent of the Programmer. The Manager selects an existing Guest explicitly; entering details manually does not automatically match or retire a Guest by email. Manager approval covers the selected business role only; it does not approve the separate system access roles. There is no invitation or acceptance step for this internal-user request.

### P02: Decide System Access and Provision the Member

```mermaid
flowchart TD
  A[Route Source Control and Development Platform roles to their respective owners] --> B[Each owner independently reviews roles for their system]
  B --> C{Eligible independent approver?}
  C -->|No| D[Keep affected system decision pending]
  C -->|Yes| E{Decision}
  E -->|Approve| F[Record approval for that system]
  E -->|Reject| G[Record rejection and omit that system's roles]
  F --> H{All system decisions resolved?}
  G --> H
  D --> H
  H -->|No| I[Keep request pending; do not create Member]
  I --> B
  H -->|Yes| J[Create Member and apply baseline and approved roles]
  J --> K{Member creation verified by provider read-back?}
  K -->|Yes| N[Automatically associate request subject's actor with verified Member]
  N --> O{Association valid and unique?}
  O -->|Yes| L[Record Member and grant outcomes]
  O -->|No or unknown| P[Keep association unresolved for reconciliation]
  K -->|No or unknown| M[Record operation status; leave selected Guest unchanged]
  K -->|Yes| Q{Was a Guest selected?}
  Q -->|No| R[No Guest cleanup required]
  Q -->|Yes| S[Remove selected Guest case and governance grants and disable Guest]
  S --> T{Guest cleanup verified?}
  T -->|Yes| U[Record verified Guest cleanup]
  T -->|No or unknown| V[Keep Guest cleanup open for reconciliation or retry]
```

Each System Owner decides only the roles for their own system. The approver must differ from the Manager and Programmer. If the Manager is also an affected System Owner, only an explicitly assigned Delegate who is independent of both may make that system's decision; without one, those roles remain pending. A rejection affects only that system's roles. Member creation waits for all system-role decisions, then includes the Manager-approved business role, configured baseline groups and approved system roles. Grant outcomes are verified separately; failed or unknown provider outcomes are not marked verified.

After verification, zbig automatically associates the request's internal-user actor with the Member using the tenant-scoped directory identity returned by provisioning. The association must be unique and must not overwrite an existing conflicting association. If the association cannot be confirmed, keep it unresolved for reconciliation; do not grant self-service access or create another Member merely because association failed. The association itself grants no access and does not prove the person's real-world identity. Production authentication and the trusted identity mapping remain deployment-design decisions.

For the existing-Guest scenario, cleanup starts only after Member creation and read-back are verified, regardless of whether the separate actor association is resolved. Remove the selected Guest's case and governance grant reasons, preserving any group or application-role membership still supported by another valid grant reason. Revoke sessions and tokens where supported and disable the Guest. If Member verification fails or is unknown, leave the Guest unchanged. Failed, unsupported or unknown cleanup and access paths remain visible for reconciliation or retry; do not report cleanup as verified until confirmed.

### P04: View Personal Status

```mermaid
flowchart TD
  A[Programmer opens zbig portal] --> B[API resolves authenticated tenant and active actor]
  B --> C[Load snapshots scoped to the bound identity]
  C --> D[Show identity, requests, assignments and operation status]
  D --> E[Refresh after actions or background processing]
  E --> B
```

The programmer sees only their own authorized status. Approval, fulfillment and provider verification are distinct states; displayed status does not establish access outside the connected sources.

## 5. References

- [External user process](external_user.md)
- [Internal user process](internal_user.md)
- [Business roles process](business_roles.md)
- [User self-service process](user_self_service.md)
- [Target system architecture](target_system_architecture.md)
