# Programmer Onboarding Test Scenario

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This target scenario covers a programmer's identity and access onboarding, including an optional initial period as an external Guest before employment as an internal user. Recruitment, employment contracts, payroll and equipment provisioning are outside its scope. The people, systems, roles and mappings below are illustrative test data, not existing catalog entries or deployed integrations.

The Programmer is joining the organization. The internal user recorded in the Programmer's `managerIdentityId` requests an enabled Member account and initial access. The request includes the existing **Developer collaboration** business role for the example Source Control system, mapped to a directory group, and separate system access roles: **Repository contributor** for Source Control and **Development environment user** for Development Platform. Each system has an independent System Owner. No existing Guest is selected in this scenario.

In the Guest-first scenario, the Programmer initially joins as an external user. The internal user recorded in the Programmer's `managerIdentityId` creates an external-user invitation and case with a business purpose, approves the selected business role and requests separate system access roles. The Programmer accepts the invitation and receives a Guest account and approved external access linked to the Programmer's human identity. Later, after the Programmer accepts employment, the same managing internal user starts a separate internal-user request and selects that Guest to prefill the available person details. After the new Member is created and verified, zbig links both accounts to the same human identity, disables the Guest, removes all of its permissions and verifies zero effective Guest access. This is a link between two separate directory accounts, not a directory-object conversion.

Before submission, the authenticated internal user must match the subject's `managerIdentityId`, the identity details and requested roles must be valid, the business role must exist in the catalog, and each system must have an independent owner. The configured baseline groups are separate from the business-role catalog. Directory, application and evidence integrations are target capabilities subject to deployment design; this document does not assert that they are implemented.

## 2. Business Context Diagram

```mermaid
flowchart LR
  manager[Internal user whose identity matches managerIdentityId]
  programmer[Programmer]
  owners[Independent System Owners]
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
  owners -->|Another owner handles conflicts| portal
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
| Internal user whose identity matches the Programmer's managerIdentityId | zbig external-user onboarding | **P05:** Create the Programmer's external-user case and invitation, select roles and approve the business role at submission. |
| Programmer | Microsoft Entra invitation | **P06:** Accept the Guest invitation and provide required profile details. |
| System Owner other than the managing internal user and subject | zbig external-user approvals | **P07:** Independently approve or reject the requested Guest system access roles for the approver's system. |
| Internal user whose identity matches the Programmer's managerIdentityId | zbig internal-user onboarding | **P01:** Enter the Programmer's identity details or select an existing Guest, then submit requested roles and approve the business role. |
| System Owner other than the managing internal user and subject | zbig internal-user approvals | **P02:** Independently approve or reject the requested system access roles for the approver's system. |
| Programmer | zbig portal | **P04:** View their own identity, requests, assignments and operation status. |

### Table 2: System-to-System Interactions

| System | System | Description |
| --- | --- | --- |
| zbig portal | zbig API | Sends authenticated requests and commands; the API authorizes the tenant and identity. |
| zbig API and workflow services | Azure Table Storage and evidence store | Persist and retrieve human identities, linked accounts, cases, invitations, requests, decisions, assignments, operations and attributable evidence. |
| zbig workflow services | zbig background worker | Queue external invitation and provisioning work; queue Member creation after all internal system-role decisions are resolved. |
| zbig background worker | Microsoft Entra and provider connectors | Issue the Guest invitation and process approved grants; create and verify the Member, link both accounts to one human identity, then remove all Guest permissions and disable the selected Guest. |
| Entra and provider connectors | Microsoft Entra ID | Issue invitations, provision and read Guest and Member accounts, manage supported group and application-role grants, and verify that the Guest is disabled with zero effective permissions. |
| Provider connectors | Example Source Control and Development Platform systems | Apply or verify supported system access through target integrations where configured; connector coverage and permissions are deployment decisions. |

## 4. Process Flows

### Guest-First Success Scenario

1. The internal user recorded in the Programmer's `managerIdentityId` submits an external-user case and invitation, with a business purpose, the Developer collaboration business role and the two separate system access roles (P05).
2. The Source Control and Development Platform owners independently approve their respective Guest system access roles (P07). The Programmer accepts the invitation (P06); these decisions may occur before or after acceptance. After acceptance, zbig creates and links the Guest, applies the managing user's approved business role and fulfills each approved system role. Provider read-back confirms the example grants.
3. The Programmer works as an external user with the verified Guest access. Later, the Programmer accepts employment; the internal user recorded in the Programmer's `managerIdentityId` starts a new internal-user request, explicitly selects the Programmer's Guest and selects the required initial Member roles (P01). The prior external approvals do not approve the new internal request.
4. The owners independently approve the two internal system access roles (P02). Once all internal decisions are resolved, zbig creates and verifies the enabled Member, links it to the same human identity as the selected Guest, and applies and verifies the approved Member grants.
5. After Member verification, zbig disables the selected Guest, revokes sessions and tokens where supported, removes its case and every direct, inherited, group-based and application-role permission, then verifies that the Guest is disabled with zero effective permissions (P02). The Programmer signs in as the internal user and views their identity and verified access status (P04).

The outcome is successful only when the Member, its link to the Programmer's human identity, intended Member grants and zero-permission disabled Guest are verified. Pending decisions, failures, unknown outcomes and unsupported cleanup remain visible; they are not reported as successful. The transition requires the separate internal request and is not triggered automatically by the external invitation.

### P05: Invite the Programmer as a Guest

```mermaid
flowchart TD
  A[Internal user whose identity matches managerIdentityId starts external-user invitation and case] --> B[Enter the Programmer's external email, purpose and location]
  B --> C[Select existing business role and separate system access roles]
  C --> D{Manager relationship, case, roles and approvers valid?}
  D -->|No| E[Reject input or resolve prerequisites]
  D -->|Yes| F[Managing internal user approves business role at submission]
  F --> G[Record case and queue invitation]
  F --> H[Route each system's roles for independent P07 decisions]
  G --> I[Send invitation for the Programmer to accept in P06]
```

The external case records the managing user's identity and has an approved business purpose. That user's approval covers the business role only. Invitation delivery and provider integrations are deployment-design decisions.

### P06: Accept the Guest Invitation

```mermaid
flowchart TD
  A[Programmer opens the invitation using their home identity] --> B[Provide first name, surname and telephone number]
  B --> C{Invitation and identity manager relationship valid?}
  C -->|No| D[Reject acceptance]
  C -->|Yes| E[Accept invitation and create Guest]
  E --> F[Link Guest account to the Programmer's human identity]
  F --> G[Apply managing user's approved business role and verify outcome]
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

The owner-side approver must differ from the managing internal user and Programmer. If that user is also the affected System Owner, another assigned System Owner must decide; without an independent owner, that system's roles remain pending. A rejection affects only that system. Decisions for different systems do not block one another or the managing user's business-role approval.

### P01: Submit Programmer Onboarding Request

```mermaid
flowchart TD
  A[Internal user whose identity matches managerIdentityId starts request] --> B{Existing Guest selected for the Programmer?}
  B -->|No| C0[Enter name, surname, telephone and external email]
  B -->|Yes| C1[Select Guest and prefill available person details]
  C0 --> C[Select location and enabled account status]
  C1 --> C
  C --> D[Select existing business role and separate system access roles]
  D --> E{Manager relationship, identity, roles and uniqueness valid?}
  E -->|No| F[Reject or correct request]
  E -->|Yes| G[Managing internal user approves business role at submission]
  G --> H[Record request and route each system's roles for P02]
```

The authenticated internal user must match the Programmer's `managerIdentityId` and differ from the Programmer. That person selects an existing Guest explicitly; entering details manually does not automatically match or retire a Guest by email. Their approval covers the selected business role only; it does not approve the separate system access roles. There is no invitation or acceptance step for this internal-user request.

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
  K -->|Yes| N[Link verified Member account to the Programmer's human identity]
  N --> O{Association valid and unique?}
  O -->|Yes| L[Record Member and grant outcomes]
  O -->|No or unknown| P[Keep association unresolved for reconciliation]
  K -->|No or unknown| M[Record operation status; leave selected Guest unchanged]
  K -->|Yes| Q{Was a Guest selected?}
  Q -->|No| R[No Guest cleanup required]
  Q -->|Yes| S[Disable Guest, revoke sessions, remove every permission and read back]
  S --> T{Guest disabled with zero effective permissions?}
  T -->|Yes| U[Record verified Guest cleanup]
  T -->|No or unknown| V[Keep Guest cleanup open for reconciliation or retry]
```

Each System Owner decides only the roles for their own system. The approver must differ from the managing internal user and Programmer. If that person is also an affected System Owner, another assigned owner decides; without an independent owner, those roles remain pending. A rejection affects only that system's roles. Member creation waits for all system-role decisions, then includes the managing user's approved business role, configured baseline groups and approved system roles. Grant outcomes are verified separately; failed or unknown provider outcomes are not marked verified.

After verification, zbig links the Member account to the same human identity as the explicitly selected Guest, using the tenant-scoped directory account returned by provisioning. The account-to-identity link must be unique and must not overwrite a conflicting link. If it cannot be confirmed, keep it unresolved for reconciliation; do not grant self-service access or create another Member merely because association failed. Production authentication and the trusted account-to-human mapping remain deployment-design decisions.

For the existing-Guest scenario, cleanup starts only after Member creation and read-back are verified. Disable the selected Guest, revoke sessions and tokens where supported, remove its case and all permission sources (including direct, inherited, group and application-role grants), and verify zero effective permissions. Do not preserve permissions based on another grant reason. If Member verification fails or is unknown, leave the Guest unchanged. Any failed, unsupported or unknown cleanup path remains visible for reconciliation or retry and prevents the transition from being reported as complete.

### P04: View Personal Status

```mermaid
flowchart TD
  A[Programmer opens zbig portal] --> B[API resolves authenticated tenant and active identity]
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
