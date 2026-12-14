# zbig Test Fixtures

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

Minimum example test data for each scenario documented in zbig. Each fixture includes essential data needed to exercise the scenario, with realistic but simplified values.
Fixture examples do not require request justifications or timeouts. Assignments remain active until explicitly revoked or cancelled.

## 1. Human Identity and Account Fixtures

Each identity represents one real human. A human identity may link to one or more Internal User or External User accounts; governance personas belong to the human identity. `managerIdentityId` is optional where no manager relationship is established. For a newly accepted external invitation, the submitting internal user is recorded as the External User's manager/sponsor; this relationship does not gate onboarding.

### Internal User Identity

```json
{
  "identityId": "identity-internal-1",
  "tenantId": "tenant-1",
  "managerIdentityId": "identity-submitter-1",
  "person": {
    "email": "alice.smith@organization.com",
    "firstName": "Alice",
    "lastName": "Smith",
    "phoneNumber": "+61-2-9999-0001"
  },
  "linkedAccounts": [
    {"accountId": "internal-user-123", "accountType": "InternalUser", "status": "enabled"}
  ],
  "governancePersonas": []
}
```

### External User Identity

```json
{
  "identityId": "identity-external-1",
  "tenantId": "tenant-1",
  "managerIdentityId": "identity-submitter-1",
  "person": {
    "email": "bob.contractor@external.com",
    "firstName": "Bob",
    "lastName": "Contractor",
    "phoneNumber": "+61-2-9999-0002"
  },
  "linkedAccounts": [
    {
      "accountId": "external-user-456",
      "accountType": "ExternalUser",
      "status": "enabled",
      "linkedCaseId": "case-external-1",
      "permissions": ["grp-payroll-admin", "app-role-payroll-admin"]
    }
  ],
  "governancePersonas": []
}
```

### System Owner Identity

```json
{
  "identityId": "identity-owner-1",
  "tenantId": "tenant-1",
  "person": {"email": "owner.alice@organization.com", "firstName": "Owner", "lastName": "Alice"},
  "linkedAccounts": [
    {"accountId": "internal-user-owner-001", "accountType": "InternalUser", "status": "enabled"}
  ],
  "governancePersonas": [{"type": "SystemOwner", "systems": ["system-finance", "system-hr"]}]
}
```

### Internal Submitter Identity

```json
{
  "identityId": "identity-submitter-1",
  "tenantId": "tenant-1",
  "person": {"email": "jordan.lee@organization.com", "firstName": "Jordan", "lastName": "Lee"},
  "linkedAccounts": [
    {"accountId": "internal-user-submitter-001", "accountType": "InternalUser", "status": "enabled"}
  ],
  "governancePersonas": []
}
```

### Internal User Who Attests as Manager

```json
{
  "identityId": "identity-manager-1",
  "tenantId": "tenant-1",
  "person": {"email": "taylor.morgan@organization.com", "firstName": "Taylor", "lastName": "Morgan"},
  "linkedAccounts": [
    {"accountId": "internal-user-mgr-001", "accountType": "InternalUser", "status": "enabled"}
  ],
  "governancePersonas": [{"type": "SystemOwner", "systems": ["system-finance"]}]
}
```

### IGA Administrator Identity

```json
{
  "identityId": "identity-iga-admin-1",
  "tenantId": "tenant-1",
  "person": {"email": "admin.diana@organization.com", "firstName": "Admin", "lastName": "Diana"},
  "linkedAccounts": [
    {"accountId": "internal-user-admin-001", "accountType": "InternalUser", "status": "enabled"}
  ],
  "governancePersonas": [{"type": "IGAAdministrator"}]
}
```

### External User-to-Internal User Identity Transition

```json
{
  "identityId": "identity-programmer-1",
  "tenantId": "tenant-1",
  "person": {"email": "programmer@example.com", "firstName": "Programmer", "lastName": "Example"},
  "beforeInternalUserCreation": {
    "linkedAccounts": [
      {
        "accountId": "external-user-programmer-1",
        "accountType": "ExternalUser",
        "status": "enabled",
        "linkedCaseId": "case-programmer-1",
        "permissions": [
          {"permissionId": "group-source-control-contributor", "source": "direct-group"},
          {"permissionId": "group-development-inherited", "source": "inherited-group"},
          {"permissionId": "app-role-development-user", "source": "application-role"}
        ]
      }
    ]
  },
  "expectedAfterInternalUserCreation": {
    "linkedAccounts": [
      {"accountId": "external-user-programmer-1", "accountType": "ExternalUser", "status": "disabled", "permissions": []},
      {
        "accountId": "internal-user-programmer-1",
        "accountType": "InternalUser",
        "status": "enabled",
        "permissions": ["grp-all-staff", "group-source-control-contributor", "app-role-development-user"]
      }
    ],
    "assertions": [
      "both accounts link to identity-programmer-1",
      "External User is disabled",
      "External User has zero effective permissions"
    ]
  }
}
```

## 2. Governed System Fixtures

### Finance System

```json
{
  "systemId": "system-finance",
  "name": "Finance Suite",
  "servicePrincipal": "sp-finance-001",
  "systemOwners": ["identity-owner-1", "identity-manager-1"],
  "status": "active"
}
```

### Payroll System

```json
{
  "systemId": "system-payroll",
  "name": "Payroll System",
  "servicePrincipal": "sp-payroll-001",
  "systemOwners": ["identity-owner-1"],
  "status": "active"
}
```

### HR System

```json
{
  "systemId": "system-hr",
  "name": "Human Resources",
  "servicePrincipal": "sp-hr-001",
  "systemOwners": ["identity-owner-1"],
  "status": "active"
}
```

### Finance Analyst Role

```json
{
  "roleId": "role-finance-analyst",
  "name": "Finance analyst",
  "system": "system-finance",
  "groupMappings": [
    {
      "groupId": "group-finance-read",
      "groupName": "grp-finance-read"
    },
    {
      "groupId": "group-finance-reporting",
      "groupName": "grp-finance-reporting"
    }
  ],
  "appRoleMappings": [],
  "eligibility": "all-users",
  "mappingVersion": "1.0"
}
```

### Payroll Administrator Role

```json
{
  "roleId": "role-payroll-admin",
  "name": "Payroll administrator",
  "system": "system-payroll",
  "groupMappings": [
    {
      "groupId": "group-payroll-admin",
      "groupName": "grp-payroll-admin"
    }
  ],
  "appRoleMappings": [
    {
      "appRoleId": "app-role-payroll-admin",
      "appRoleName": "PayrollAdmin"
    }
  ],
  "eligibility": "all-users",
  "mappingVersion": "1.0"
}
```

## 4. External User Onboarding Fixtures

### External Onboarding Case (Internal-User-Submitted)

```json
{
  "caseId": "case-external-1",
  "caseType": "external-user-onboarding",
  "tenantId": "tenant-1",
  "submittedByIdentityId": "identity-submitter-1",
  "externalUser": {
    "email": "bob.contractor@external.com",
    "firstName": "Bob",
    "lastName": "Contractor",
    "phoneNumber": "+61-2-9999-0002"
  },
  "purpose": "Payroll audit engagement",
  "status": "pending-acceptance",
  "selectedSystemAccessRoles": [
    {
      "system": "system-payroll",
      "roles": ["Payroll Administrator"]
    }
  ],
  "submittedAt": "2026-12-07T10:00:00Z",
  "invitationToken": "token-ext-001",
  "invitationDeliveryMethod": "email"
}
```

### External Case Acceptance

```json
{
  "caseId": "case-external-1",
  "status": "accepted",
  "externalUserId": "external-user-456",
  "linkedIdentityId": "identity-external-1",
  "acceptanceTime": "2026-12-07T14:30:00Z",
  "profileDetailsProvided": {
    "phoneNumber": "+61-2-9999-0002",
    "confirmed": true
  }
}
```

### Programmer External User Case

```json
{
  "caseId": "case-programmer-1",
  "tenantId": "tenant-1",
  "identityId": "identity-programmer-1",
  "externalUserAccountId": "external-user-programmer-1",
  "status": "accepted",
  "grantReasons": [
    {"reason": "external-onboarding-case", "caseOrRequestId": "case-programmer-1"}
  ]
}
```

## 5. Internal User Creation Fixtures

### Internal User Request (Internal-User-Submitted)

```json
{
  "requestId": "req-internal-1",
  "requestType": "internal-user-creation",
  "tenantId": "tenant-1",
  "submittedByIdentityId": "identity-submitter-1",
  "person": {
    "firstName": "Alice",
    "lastName": "Smith",
    "phoneNumber": "+61-2-9999-0001",
    "externalEmail": "alice.smith@organization.com",
    "accountStatus": "enabled",
    "location": "Sydney"
  },
  "selectedExternalUserAccountId": null,
  "selectedSystemAccessRoles": [
    {
      "system": "system-finance",
      "roles": ["Finance Read-Only"]
    }
  ],
  "submittedAt": "2026-12-07T10:00:00Z",
  "status": "pending-system-decisions"
}
```

### Existing External User Internal User Request

```json
{
  "requestId": "req-programmer-internal-1",
  "requestType": "internal-user-creation",
  "tenantId": "tenant-1",
  "identityId": "identity-programmer-1",
  "submittedByIdentityId": "identity-submitter-1",
  "selectedExternalUserAccountId": "external-user-programmer-1",
  "selectedSystemAccessRoles": [
    {"system": "system-source-control", "roles": ["repository-contributor"]},
    {"system": "system-development-platform", "roles": ["development-environment-user"]}
  ],
  "status": "approved-for-provisioning"
}
```

### Internal User Creation After Approvals

```json
{
  "internalUserId": "internal-user-123",
  "requestId": "req-internal-1",
  "tenantId": "tenant-1",
  "email": "alice.smith@organization.com",
  "firstName": "Alice",
  "lastName": "Smith",
  "phoneNumber": "+61-2-9999-0001",
  "accountStatus": "enabled",
  "location": "Sydney",
  "baselineGroups": ["grp-all-staff"],
  "approvedGrants": [
    {
      "system": "system-finance",
      "groups": ["grp-finance-read", "grp-finance-reporting"],
      "appRoles": []
    }
  ],
  "creationTime": "2026-12-07T16:00:00Z",
  "readbackVerified": true,
  "identityId": "identity-internal-1"
}
```

### Finance Analyst Assignment (Internal User)

```json
{
  "assignmentId": "assign-001",
  "tenantId": "tenant-1",
  "identityId": "identity-internal-1",
  "userAccountId": "internal-user-123",
  "governedSystem": "system-finance",
  "grantReasons": [
    {
      "caseOrRequestId": "req-internal-1",
      "createdAt": "2026-12-07T16:00:00Z"
    }
  ],
  "mappedGroups": ["grp-finance-read", "grp-finance-reporting"],
  "mappedAppRoles": [],
  "assignmentStart": "2026-12-07T16:00:00Z",
  "status": "active",
  "verificationStatus": "verified"
}
```

### Payroll Administrator Assignment (External User)

```json
{
  "assignmentId": "assign-002",
  "tenantId": "tenant-1",
  "identityId": "identity-external-1",
  "userAccountId": "external-user-456",
  "governedSystem": "system-payroll",
  "grantReasons": [
    {
      "reason": "external-onboarding-case",
      "caseOrRequestId": "case-external-1",
      "createdAt": "2026-12-07T14:30:00Z"
    }
  ],
  "mappedGroups": ["grp-payroll-admin"],
  "mappedAppRoles": ["app-role-payroll-admin"],
  "assignmentStart": "2026-12-07T14:30:00Z",
  "status": "active",
  "verificationStatus": "verified"
}
```

## 9. Access Review Fixtures

### Assignment Under Review

```json
{
  "assignmentId": "assign-001",
  "identityId": "identity-internal-1",
  "userAccountId": "internal-user-123",
  "governedSystem": "system-finance",
  "reviewStatus": "pending-required-attestations",
  "requiredAttestations": ["system-owner", "manager"],
  "lastReviewTime": null,
  "daysActive": 180
}
```

### Assignment Attestation

```json
{
  "assignmentId": "assign-001",
  "reviewId": "review-001",
  "decisionType": "attestation",
  "decidingOwnerIdentityId": "identity-owner-1",
  "decisionTime": "2026-12-07T10:00:00Z",
  "status": "attested"
}
```

### Manager Attestation

```json
{
  "assignmentId": "assign-001",
  "reviewId": "review-001",
  "subjectIdentityId": "identity-internal-1",
  "managerIdentityId": "identity-submitter-1",
  "decisionType": "manager-attestation",
  "decisionTime": "2026-12-07T10:05:00Z",
  "status": "attested"
}
```

### Assignment Revocation

```json
{
  "assignmentId": "assign-002",
  "reviewId": "review-002",
  "decisionType": "revocation",
  "decidingOwnerIdentityId": "identity-owner-1",
  "decisionTime": "2026-12-07T11:00:00Z",
  "operationId": "op-revoke-001",
  "status": "revocation-initiated"
}
```

### Revocation Completion

```json
{
  "operationId": "op-revoke-001",
  "operationType": "assignment-revocation",
  "assignmentId": "assign-002",
  "targetSystem": "system-payroll",
  "removedGroupReasons": ["assign-002"],
  "removedAppRoleReasons": ["assign-002"],
  "otherValidReasons": [],
  "directoryWriteTime": "2026-12-07T11:30:00Z",
  "readbackTime": "2026-12-07T11:35:00Z",
  "readbackVerified": true,
  "status": "completed-verified"
}
```

## 10. Lifecycle Event Fixtures

### Internal User Hire Event

```json
{
  "eventId": "lifecycle-hire-001",
  "eventType": "hire",
  "tenantId": "tenant-1",
  "sourceSystem": "hr-sync",
  "sourceEventId": "hr-event-12345",
  "employee": {
    "firstName": "Alice",
    "lastName": "Smith",
    "emailAddress": "alice.smith@organization.com",
    "locationCode": "SYD",
    "employmentStatus": "active"
  },
  "submittedByIdentityId": "identity-owner-1",
  "submittedAt": "2026-12-01T09:00:00Z",
  "processedAt": "2026-12-01T09:30:00Z",
  "status": "completed"
}
```

### Internal User Leave Event

```json
{
  "eventId": "lifecycle-leave-001",
  "eventType": "leave",
  "tenantId": "tenant-1",
  "sourceSystem": "hr-sync",
  "sourceEventId": "hr-event-12346",
  "employee": {
    "sourceEmployeeId": "EMP-001",
    "email": "alice.smith@organization.com"
  },
  "submittedByIdentityId": "identity-owner-1",
  "submittedAt": "2026-12-07T10:00:00Z",
  "processedAt": "2026-12-07T10:15:00Z",
  "disabledAccounts": ["internal-user-123"],
  "removedMemberships": ["grp-all-staff", "grp-finance-read"],
  "status": "completed"
}
```

## 11. Operation Fixtures

### Pending Operation (Retry Scenario)

```json
{
  "operationId": "op-grant-002",
  "operationType": "role-fulfillment",
  "relatedRequest": "req-system-role-2",
  "targetSystem": "system-payroll",
  "targetAccountId": "internal-user-456",
  "attemptCount": 1,
  "maxRetries": 3,
  "createdAt": "2026-12-07T10:00:00Z",
  "lastAttemptAt": "2026-12-07T10:30:00Z",
  "lastError": "Directory service temporarily unavailable",
  "status": "pending-retry"
}
```

### Operation Retry

```json
{
  "operationId": "op-grant-002",
  "retryAttempt": 2,
  "retriedAt": "2026-12-07T11:00:00Z",
  "status": "retried"
}
```

### Failed Operation

```json
{
  "operationId": "op-grant-003",
  "operationType": "role-fulfillment",
  "targetSystem": "system-hr",
  "targetAccountId": "external-user-789",
  "attemptCount": 3,
  "maxRetries": 3,
  "failureReason": "External User not found in directory - may have been disabled",
  "createdAt": "2026-12-07T10:00:00Z",
  "lastAttemptAt": "2026-12-07T13:00:00Z",
  "status": "failed-awaiting-reconciliation"
}
```

## 12. Policy and Configuration Fixtures

### Access-Review Manager Attestation Policy

```json
{
  "policyId": "policy-manager-attestation-001",
  "tenantId": "tenant-1",
  "policyType": "access-review",
  "managerAttestationRequired": true,
  "managerProperty": "managerIdentityId",
  "effectiveDate": "2026-11-01",
  "version": "1.0",
  "status": "active"
}
```

### Separation of Duties Policy

```json
{
  "policyId": "policy-sod-001",
  "tenantId": "tenant-1",
  "policyType": "separation-of-duties",
  "effectiveDate": "2026-11-01",
  "version": "1.0",
  "conflictingRoles": [
    {
      "role1": "role-finance-analyst",
      "role2": "role-payroll-admin",
      "conflictType": "incompatible"
    }
  ],
  "status": "active"
}
```

## 13. Evidence and Audit Fixtures

### Attestation Evidence Record

```json
{
  "evidenceId": "evidence-attest-001",
  "eventType": "assignment-attestation",
  "assignmentId": "assign-001",
  "decidingIdentityId": "identity-owner-1",
  "timestamp": "2026-12-07T10:00:00Z",
  "decision": "attested",

  "recordedAt": "2026-12-07T10:00:30Z",
  "storageLocation": "blob-evidence-001",
  "retention": "2027-12-07T10:00:00Z"
}
```

### Operation Outcome Evidence

```json
{
  "evidenceId": "evidence-grant-001",
  "eventType": "assignment-fulfillment",
  "operationId": "op-grant-001",
  "assignmentId": "assign-001",
  "directoryWrite": {
    "timestamp": "2026-12-07T12:00:00Z",
    "groupsAdded": ["grp-finance-read", "grp-finance-reporting"],
    "appRolesAdded": []
  },
  "readbackVerification": {
    "timestamp": "2026-12-07T12:05:00Z",
    "groupsVerified": ["grp-finance-read", "grp-finance-reporting"],
    "appRolesVerified": []
  },
  "outcome": "verified",
  "recordedAt": "2026-12-07T12:05:30Z",
  "storageLocation": "blob-evidence-002",
  "retention": "2027-12-07T12:05:00Z"
}
```

## 14. Minimal Happy Path Scenarios

### Scenario 1: External User End-to-End (E01-E02-E04)

1. The authenticated internal user in `case-external-1.submittedByIdentityId` submits the case with system roles
2. External user accepts invitation → external-user-456 created, identity-external-1 linked
3. System owner approves system access
4. Grants applied and verified
5. Assignment remains active until explicitly revoked or cancelled

**Key Fixtures:**

- `case-external-1`
- `identity-external-1`, `external-user-456`
- `role-payroll-admin`
- `assign-002`

### Scenario 2: Internal User Creation End-to-End (I02)

1. The authenticated internal user in `req-internal-1.submittedByIdentityId` submits the request with system roles
2. System owner approves system access roles
3. Internal User created → internal-user-123
4. Internal User account linked → identity-internal-1
5. Grants applied and verified
6. Assignment remains active until explicitly revoked or cancelled

**Key Fixtures:**

- `req-internal-1`
- `identity-internal-1`, `internal-user-123`
- `role-finance-analyst`
- `assign-001`

### Scenario 3: Existing External User to Internal User Identity Transition (I02)

1. The authenticated internal user in `req-programmer-internal-1.submittedByIdentityId` selects the existing External User and requests an Internal User account
2. The Internal User account is created and linked to identity-programmer-1
3. The External User account is disabled and all direct, inherited, group and application-role permissions are removed
4. Verify the External User is disabled and has zero effective permissions; any unknown or unsupported cleanup remains incomplete

**Key Fixtures:**

- `req-programmer-internal-1`
- `identity-programmer-1`, `external-user-programmer-1`, `internal-user-programmer-1`
- `case-programmer-1`

### Scenario 4: Assignment Review with Owner and Manager Attestation (AR01-AR02)

1. System owner reviews assign-001
2. Owner attests it is still required
3. The internal user in `identity-internal-1.managerIdentityId` provides the separately required manager attestation
4. The review completes only after both required attestations are recorded

**Key Fixtures:**

- `assign-001`
- `review-001`
- `identity-internal-1`, `identity-submitter-1`
- `policy-manager-attestation-001`

### Scenario 5: Assignment Review and Revocation (AR01)

1. System owner reviews assign-002
2. Owner decides to revoke
3. Operation created → op-revoke-001
4. Directory update: remove grant reasons
5. Readback verification completes
6. Operation marked verified

**Key Fixtures:**

- `assign-002`
- `review-002`
- `op-revoke-001`

### Scenario 6: Failed Operation Retry

1. Operation op-grant-002 fails with transient error
2. Admin triggers retry
3. Operation retried → succeeds

**Key Fixtures:**

- `op-grant-002` (initial failure)
- Retry state

### Scenario 7: Lifecycle Event Processing

1. HR system submits hire event for new employee
2. Event processed → Internal User created
3. OR: HR system submits leave event
4. Event processed → Internal User disabled, memberships removed

**Key Fixtures:**

- `lifecycle-hire-001` or `lifecycle-leave-001`

### Scenario 8: Independent Owner Decision (Multiple System Owners)

1. A constructed Finance onboarding request selects `system-finance`; it is not the seeded Payroll case `case-external-1`.
2. The request is submitted by `identity-manager-1`, an assigned Finance System Owner, for the external subject `identity-external-1`.
3. The other assigned owner, `identity-owner-1`, provides the independent system-role decision.
4. If a request has no assigned owner independent from both submitter and subject, keep its system roles pending.

**Key Fixtures:**

- Constructed Finance onboarding request (not `case-external-1`)
- `identity-manager-1` (submitter/owner), `identity-external-1` (subject), `identity-owner-1` (independent owner)
- `system-finance` with both System Owners
- A constructed owner assignment with no independent owner for the pending variant

## 15. Frontend Demo Seed Normalization

The frontend demo uses a curated typed snapshot in `src/domain/fixtures.ts`; it does not parse these illustrative Markdown examples as runtime data. Some examples are intentionally incomplete or contain incompatible states.

- `case-external-1` is seeded as accepted, with an approved Payroll decision, linked External User account `external-user-456`, active assignment `assign-002`, and a verified fulfillment operation. This makes its access state internally consistent. Pending invitation and approval-order cases are created independently in tests.
- The seeded Finance analyst uses the canonical role ID `role-finance-analyst` and its mapped groups. The separate `Finance Read-Only` wording in the internal-user request example is not introduced as another catalog role.
- `assign-001` uses an imported grant reason because the internal-user request workflow is outside this MVP slice. Its review records the System Owner attestation while the required manager attestation remains outstanding; `identity-internal-1.managerIdentityId` points to `identity-submitter-1`.
- The seeded `internal-user-123` account includes baseline group `grp-all-staff` as well as the Finance role's mapped groups. Revoking `assign-001` removes only its Finance entitlements and preserves the baseline group.
- Runtime review `review-002` places active external assignment `assign-002` in the owner queue and requires both the System Owner and Jordan Lee as manager/sponsor to attest. Manager actions remain outside the interactive MVP. Revocation operations are created during the demo flow or in tests; the illustrative `op-revoke-001` above is not part of the runtime seed.
- System owner lists and owner personas are aligned for Finance, Payroll, and HR. The owner identities are independent from the submitter and external subject for the seeded Payroll decision.
- Operation and assignment verification is labeled `verified`. The snapshot and mock service do not represent provider writes, read-back, email delivery, or authoritative evidence.
