# zbig Test Fixtures

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

Minimum example test data for each scenario documented in zbig. Each fixture includes essential data needed to exercise the scenario, with realistic but simplified values.
Fixture examples do not require request justifications or timeouts. Assignments remain active until explicitly revoked or cancelled.

## 1. Human Identity and Account Fixtures

Each identity represents one real human. A human identity may link to one or more internal Member or external Guest accounts; governance personas belong to the human identity.

### Internal User Identity
```json
{
  "identityId": "identity-internal-1",
  "tenantId": "tenant-1",
  "managerIdentityId": "identity-manager-1",
  "person": {
    "email": "alice.smith@organization.com",
    "firstName": "Alice",
    "lastName": "Smith",
    "phoneNumber": "+61-2-9999-0001"
  },
  "linkedAccounts": [
    {"accountId": "member-123", "accountType": "InternalUser", "status": "enabled"}
  ],
  "governancePersonas": []
}
```

### External User Identity
```json
{
  "identityId": "identity-external-1",
  "tenantId": "tenant-1",
  "managerIdentityId": "identity-manager-1",
  "person": {
    "email": "bob.contractor@external.com",
    "firstName": "Bob",
    "lastName": "Contractor",
    "phoneNumber": "+61-2-9999-0002"
  },
  "linkedAccounts": [
    {
      "accountId": "guest-456",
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
  "managerIdentityId": "identity-manager-1",
  "person": {"email": "owner.alice@organization.com", "firstName": "Owner", "lastName": "Alice"},
  "linkedAccounts": [
    {"accountId": "member-owner-001", "accountType": "InternalUser", "status": "enabled"}
  ],
  "governancePersonas": [{"type": "SystemOwner", "systems": ["system-finance", "system-hr"]}]
}
```

### Managing Internal User Identity
```json
{
  "identityId": "identity-manager-1",
  "tenantId": "tenant-1",
  "person": {"email": "taylor.morgan@organization.com", "firstName": "Taylor", "lastName": "Morgan"},
  "linkedAccounts": [
    {"accountId": "member-mgr-001", "accountType": "InternalUser", "status": "enabled"}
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
    {"accountId": "member-admin-001", "accountType": "InternalUser", "status": "enabled"}
  ],
  "governancePersonas": [{"type": "IGAAdministrator"}]
}
```

### Guest-to-Member Identity Transition
```json
{
  "identityId": "identity-programmer-1",
  "tenantId": "tenant-1",
  "managerIdentityId": "identity-manager-1",
  "person": {"email": "programmer@example.com", "firstName": "Programmer", "lastName": "Example"},
  "beforeInternalUserCreation": {
    "linkedAccounts": [
      {
        "accountId": "guest-programmer-1",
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
      {"accountId": "guest-programmer-1", "accountType": "ExternalUser", "status": "disabled", "permissions": []},
      {
        "accountId": "member-programmer-1",
        "accountType": "InternalUser",
        "status": "enabled",
        "permissions": ["grp-all-staff", "group-source-control-contributor", "app-role-development-user"]
      }
    ],
    "assertions": [
      "both accounts link to identity-programmer-1",
      "Guest is disabled",
      "Guest has zero effective permissions"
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

## 3. Business Role Catalog Fixtures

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
  "eligibility": "managers-only",
  "mappingVersion": "1.0"
}
```

## 4. External User Onboarding Fixtures

### External Onboarding Case (Managing-User-Initiated)
```json
{
  "caseId": "case-external-1",
  "caseType": "external-user-onboarding",
  "tenantId": "tenant-1",
  "externalUser": {
    "email": "bob.contractor@external.com",
    "firstName": "Bob",
    "lastName": "Contractor",
    "phoneNumber": "+61-2-9999-0002"
  },
  "managerIdentityId": "identity-manager-1",
  "purpose": "Financial audit engagement",
  "status": "pending-acceptance",
  "selectedBusinessRoles": ["role-finance-analyst"],
  "selectedSystemAccessRoles": [
    {
      "system": "system-finance",
      "roles": ["Finance Read-Only"]
    }
  ],
  "managingUserApprovalTime": "2026-12-07T10:00:00Z",
  "invitationToken": "token-ext-001",
  "invitationDeliveryMethod": "email"
}
```

### External Case Acceptance
```json
{
  "caseId": "case-external-1",
  "status": "accepted",
  "guestId": "guest-456",
  "linkedIdentityId": "identity-external-1",
  "acceptanceTime": "2026-12-07T14:30:00Z",
  "profileDetailsProvided": {
    "phoneNumber": "+61-2-9999-0002",
    "confirmed": true
  }
}
```

### Programmer Guest Case
```json
{
  "caseId": "case-programmer-1",
  "tenantId": "tenant-1",
  "identityId": "identity-programmer-1",
  "guestAccountId": "guest-programmer-1",
  "status": "accepted",
  "grantReasons": [
    {"reason": "external-onboarding-case", "caseOrRequestId": "case-programmer-1"}
  ]
}
```

## 5. Internal User Creation Fixtures

### Internal User Request (Managing-User-Initiated)
```json
{
  "requestId": "req-internal-1",
  "requestType": "internal-user-creation",
  "tenantId": "tenant-1",
  "person": {
    "firstName": "Alice",
    "lastName": "Smith",
    "phoneNumber": "+61-2-9999-0001",
    "externalEmail": "alice.smith@organization.com",
    "accountStatus": "enabled",
    "location": "Sydney"
  },
  "managerIdentityId": "identity-manager-1",
  "selectedGuestAccountId": null,
  "selectedBusinessRoles": ["role-finance-analyst"],
  "selectedSystemAccessRoles": [
    {
      "system": "system-finance",
      "roles": ["Finance Read-Only"]
    }
  ],
  "managingUserApprovalTime": "2026-12-07T10:00:00Z",
  "status": "pending-system-decisions"
}
```

### Existing Guest Internal User Request
```json
{
  "requestId": "req-programmer-internal-1",
  "requestType": "internal-user-creation",
  "tenantId": "tenant-1",
  "identityId": "identity-programmer-1",
  "initiatingManagingUserIdentityId": "identity-manager-1",
  "selectedGuestAccountId": "guest-programmer-1",
  "selectedBusinessRoles": ["role-developer-collaboration"],
  "selectedSystemAccessRoles": [
    {"system": "system-source-control", "roles": ["repository-contributor"]},
    {"system": "system-development-platform", "roles": ["development-environment-user"]}
  ],
  "status": "approved-for-provisioning"
}
```

### Member Creation After Approvals
```json
{
  "memberId": "member-123",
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

## 6. Business Role Assignment Fixtures

### Finance Analyst Assignment (Internal User)
```json
{
  "assignmentId": "assign-001",
  "assignmentType": "business-role-assignment",
  "tenantId": "tenant-1",
  "identityId": "identity-internal-1",
  "userAccountId": "member-123",
  "businessRole": "role-finance-analyst",
  "governedSystem": "system-finance",
  "grantReasons": [
    {
      "reason": "business-role-request",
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
  "assignmentType": "business-role-assignment",
  "tenantId": "tenant-1",
  "identityId": "identity-external-1",
  "userAccountId": "guest-456",
  "businessRole": "role-payroll-admin",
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

## 7. Business Role Request Fixtures

### Additional Role Request (User-Submitted)
```json
{
  "requestId": "req-role-add-1",
  "requestType": "additional-business-role-request",
  "tenantId": "tenant-1",
  "requesterIdentityId": "identity-internal-1",
  "requestedRole": "role-payroll-admin",
  "requestedSystem": "system-payroll",
  "submittedAt": "2026-12-07T10:00:00Z",
  "status": "pending-approval",
  "resolvedOwnerIdentityId": "identity-owner-1"
}
```

### Role Request Approval
```json
{
  "requestId": "req-role-add-1",
  "status": "approved",
  "approverIdentityId": "identity-owner-1",
  "approverType": "SystemOwner",
  "decisionTime": "2026-12-07T11:30:00Z",
  "recordedApprovalVersion": {
    "policyVersion": "2026-11-01",
    "systemVersion": "1.0",
    "roleVersion": "1.0"
  }
}
```

### Role Request Fulfillment
```json
{
  "requestId": "req-role-add-1",
  "status": "fulfilled",
  "assignmentId": "assign-003",
  "operationId": "op-grant-001",
  "grantWriteTime": "2026-12-07T12:00:00Z",
  "readbackVerified": true,
  "verificationTime": "2026-12-07T12:05:00Z"
}
```

## 8. Direct Grant Fixtures

### System Owner Direct Grant
```json
{
  "grantId": "grant-001",
  "grantType": "direct-system-owner-grant",
  "tenantId": "tenant-1",
  "grantingOwnerIdentityId": "identity-owner-1",
  "targetIdentityId": "identity-internal-1",
  "targetAccountId": "member-123",
  "targetRole": "role-finance-analyst",
  "targetSystem": "system-finance",
  "grantTime": "2026-12-07T10:00:00Z",
  "status": "fulfilled",
  "verificationStatus": "verified",
  "assignmentId": "assign-004"
}
```

## 9. Access Review Fixtures

### Assignment Under Review
```json
{
  "assignmentId": "assign-001",
  "assignmentType": "business-role-assignment",
  "identityId": "identity-internal-1",
  "userAccountId": "member-123",
  "governedSystem": "system-finance",
  "businessRole": "role-finance-analyst",
  "reviewStatus": "pending-owner-review",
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
  "disabledAccounts": ["member-123"],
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
  "relatedRequest": "req-role-add-2",
  "targetSystem": "system-payroll",
  "targetAccountId": "member-456",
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
  "targetAccountId": "guest-789",
  "attemptCount": 3,
  "maxRetries": 3,
  "failureReason": "Guest not found in directory - may have been disabled",
  "createdAt": "2026-12-07T10:00:00Z",
  "lastAttemptAt": "2026-12-07T13:00:00Z",
  "status": "failed-awaiting-reconciliation"
}
```

## 12. Policy and Configuration Fixtures

### Approval Policy
```json
{
  "policyId": "policy-approval-001",
  "tenantId": "tenant-1",
  "policyType": "approval-routing",
  "managerProperty": "managerIdentityId",
  "managerRoleRequired": false,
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
1. The internal user recorded in the subject's managerIdentityId initiates case-external-1 with business and system roles
2. That user approves business roles at submission
3. External user accepts invitation → guest-456 created, identity-external-1 linked
4. System owner approves system access
5. Grants applied and verified
6. Assignment remains active until explicitly revoked or cancelled

**Key Fixtures:**
- `case-external-1`
- `identity-external-1`, `guest-456`
- `role-finance-analyst`
- `assign-002`

### Scenario 2: Internal User Creation End-to-End (I02)
1. The internal user recorded in the subject's managerIdentityId submits the internal-user request with business and system roles
2. That user approves business roles
3. System owner approves system access roles
4. Member created → member-123
5. Member account linked → identity-internal-1
6. Grants applied and verified
7. Assignment remains active until explicitly revoked or cancelled

**Key Fixtures:**
- `req-internal-1`
- `identity-internal-1`, `member-123`
- `role-finance-analyst`
- `assign-001`

### Scenario 3: Existing Guest to Internal Member Identity Transition (I02)
1. The internal user recorded in the subject's managerIdentityId selects the existing Guest and requests an internal Member account
2. The Member account is created and linked to identity-programmer-1
3. The Guest account is disabled and all direct, inherited, group and application-role permissions are removed
4. Verify the Guest is disabled and has zero effective permissions; any unknown or unsupported cleanup remains incomplete

**Key Fixtures:**
- `req-programmer-internal-1`
- `identity-programmer-1`, `guest-programmer-1`, `member-programmer-1`
- `case-programmer-1`

### Scenario 4: User-Submitted Additional Role Request (BUR01-BUR02)
1. Internal user requests role-payroll-admin
2. System owner receives request
3. System owner approves
4. Grant created and verified
5. Assignment active

**Key Fixtures:**
- `identity-internal-1`
- `req-role-add-1`
- `role-payroll-admin`
- `assign-003`

### Scenario 5: Direct Grant by System Owner (BR01)
1. System owner initiates grant to member-123
2. Selects role-finance-analyst
3. Fixture grant requires no justification or timeout
4. Grant fulfilled and verified
5. Assignment created

**Key Fixtures:**
- `grant-001`
- `identity-internal-1`, `member-123`
- `role-finance-analyst`
- `assign-004`

### Scenario 6: Assignment Review and Attestation (AR01)
1. System owner reviews assign-001
2. Owner attests it is still required
3. Attestation recorded

**Key Fixtures:**
- `assign-001`
- `review-001`

### Scenario 7: Assignment Review and Revocation (AR01)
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

### Scenario 8: Failed Operation Retry (AR03)
1. Operation op-grant-002 fails with transient error
2. Admin triggers retry
3. Operation retried → succeeds

**Key Fixtures:**
- `op-grant-002` (initial failure)
- Retry state

### Scenario 9: Lifecycle Event Processing (I10)
1. HR system submits hire event for new employee
2. Event processed → member created
3. OR: HR system submits leave event
4. Event processed → member disabled, memberships removed

**Key Fixtures:**
- `lifecycle-hire-001` or `lifecycle-leave-001`

### Scenario 10: Independent Owner Decision (Multiple System Owners)
1. The internal user recorded in the subject's managerIdentityId starts onboarding and approves business roles
2. That managing internal user is also one of the affected system's owners
3. Another assigned System Owner provides the independent system-role decision
4. If no independent owner is assigned, keep the system's roles pending

**Key Fixtures:**
- `case-external-1`
- `identity-manager-1`, `identity-owner-1`
- `system-finance` with both System Owners
