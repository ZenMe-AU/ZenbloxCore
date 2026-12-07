# zbig Test Fixtures

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

Minimum example test data for each scenario documented in zbig. Each fixture includes essential data needed to exercise the scenario, with realistic but simplified values.
Fixture examples intentionally omit request justifications and requested assignment durations. Include engagement and assignment expiry timestamps only for scenarios that exercise expiry.

## 1. Actors and Identity Fixtures

### Internal User Actor
```json
{
  "actorId": "internal-user-1",
  "actorType": "InternalUser",
  "tenantId": "tenant-1",
  "identity": {
    "memberId": "member-123",
    "email": "alice.smith@organization.com",
    "firstName": "Alice",
    "lastName": "Smith",
    "phoneNumber": "+61-2-9999-0001"
  },
  "status": "active"
}
```

### External User Actor
```json
{
  "actorId": "external-user-1",
  "actorType": "ExternalUser",
  "tenantId": "tenant-1",
  "identity": {
    "guestId": "guest-456",
    "email": "bob.contractor@external.com",
    "firstName": "Bob",
    "lastName": "Contractor",
    "phoneNumber": "+61-2-9999-0002",
    "linkedCaseId": "case-external-1"
  },
  "status": "active"
}
```

### System Owner Actor
```json
{
  "actorId": "system-owner-1",
  "actorType": "SystemOwner",
  "tenantId": "tenant-1",
  "identity": {
    "memberId": "member-owner-001",
    "email": "owner.alice@organization.com",
    "firstName": "Owner",
    "lastName": "Alice"
  },
  "scope": ["system-finance", "system-hr"]
}
```

### Manager Actor
```json
{
  "actorId": "manager-1",
  "actorType": "Manager",
  "tenantId": "tenant-1",
  "identity": {
    "memberId": "member-mgr-001",
    "email": "manager.bob@organization.com",
    "firstName": "Manager",
    "lastName": "Bob"
  }
}
```

### Assessor Actor
```json
{
  "actorId": "assessor-1",
  "actorType": "Assessor",
  "tenantId": "tenant-1",
  "identity": {
    "memberId": "member-assessor-001",
    "email": "assessor.charlie@organization.com",
    "firstName": "Assessor",
    "lastName": "Charlie"
  }
}
```

### IGA Administrator Actor
```json
{
  "actorId": "iga-admin-1",
  "actorType": "IGAAdministrator",
  "tenantId": "tenant-1",
  "identity": {
    "memberId": "member-admin-001",
    "email": "admin.diana@organization.com",
    "firstName": "Admin",
    "lastName": "Diana"
  }
}
```

### System Delegate Actor
```json
{
  "actorId": "delegate-1",
  "actorType": "SystemDelegate",
  "tenantId": "tenant-1",
  "identity": {
    "memberId": "member-delegate-001",
    "email": "delegate.emma@organization.com",
    "firstName": "Delegate",
    "lastName": "Emma"
  },
  "delegatedSystems": ["system-finance"]
}
```

## 2. Governed System Fixtures

### Finance System
```json
{
  "systemId": "system-finance",
  "name": "Finance Suite",
  "servicePrincipal": "sp-finance-001",
  "accountableOwner": "system-owner-1",
  "explicitDelegates": [],
  "status": "active"
}
```

### Payroll System
```json
{
  "systemId": "system-payroll",
  "name": "Payroll System",
  "servicePrincipal": "sp-payroll-001",
  "accountableOwner": "system-owner-1",
  "explicitDelegates": ["delegate-1"],
  "status": "active"
}
```

### HR System
```json
{
  "systemId": "system-hr",
  "name": "Human Resources",
  "servicePrincipal": "sp-hr-001",
  "accountableOwner": "system-owner-1",
  "explicitDelegates": [],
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

### External Onboarding Case (Manager-Initiated)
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
  "initiatingManager": "manager-1",
  "purpose": "Financial audit engagement",
  "status": "pending-acceptance",
  "selectedBusinessRoles": ["role-finance-analyst"],
  "selectedSystemAccessRoles": [
    {
      "system": "system-finance",
      "roles": ["Finance Read-Only"]
    }
  ],
  "managerApprovalTime": "2026-12-07T10:00:00Z",
  "engagementExpiry": "2027-03-07T23:59:59Z",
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
  "linkedActor": "external-user-1",
  "acceptanceTime": "2026-12-07T14:30:00Z",
  "profileDetailsProvided": {
    "phoneNumber": "+61-2-9999-0002",
    "confirmed": true
  }
}
```

## 5. Internal User Creation Fixtures

### Internal User Request (Manager-Initiated)
```json
{
  "requestId": "req-internal-1",
  "requestType": "internal-user-creation",
  "tenantId": "tenant-1",
  "identity": {
    "firstName": "Alice",
    "lastName": "Smith",
    "phoneNumber": "+61-2-9999-0001",
    "externalEmail": "alice.smith@organization.com",
    "accountStatus": "active",
    "location": "Sydney"
  },
  "initiatingManager": "manager-1",
  "selectedGuestForRetirement": null,
  "selectedBusinessRoles": ["role-finance-analyst"],
  "selectedSystemAccessRoles": [
    {
      "system": "system-finance",
      "roles": ["Finance Read-Only"]
    }
  ],
  "managerApprovalTime": "2026-12-07T10:00:00Z",
  "status": "pending-system-decisions"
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
  "accountStatus": "active",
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
  "linkedActor": "internal-user-1"
}
```

## 6. Business Role Assignment Fixtures

### Finance Analyst Assignment (Internal User)
```json
{
  "assignmentId": "assign-001",
  "assignmentType": "business-role-assignment",
  "tenantId": "tenant-1",
  "actor": "internal-user-1",
  "identity": "member-123",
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
  "assignmentExpiry": "2027-03-07T23:59:59Z",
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
  "actor": "external-user-1",
  "identity": "guest-456",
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
  "assignmentExpiry": "2027-03-07T23:59:59Z",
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
  "requester": "internal-user-1",
  "requestedRole": "role-payroll-admin",
  "requestedSystem": "system-payroll",
  "submittedAt": "2026-12-07T10:00:00Z",
  "status": "pending-approval",
  "resolvedOwner": "system-owner-1",
  "resolvedDelegate": null
}
```

### Role Request Approval
```json
{
  "requestId": "req-role-add-1",
  "status": "approved",
  "approver": "system-owner-1",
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
  "grantingOwner": "system-owner-1",
  "targetIdentity": "member-123",
  "targetRole": "role-finance-analyst",
  "targetSystem": "system-finance",
  "grantTime": "2026-12-07T10:00:00Z",
  "grantExpiry": "2027-01-06T23:59:59Z",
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
  "actor": "internal-user-1",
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
  "decidingOwner": "system-owner-1",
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
  "decidingOwner": "system-owner-1",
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

## 10. Campaign and Assessment Fixtures

### Access Review Campaign
```json
{
  "campaignId": "campaign-001",
  "campaignName": "2026 Q4 Finance System Review",
  "tenantId": "tenant-1",
  "scope": {
    "systems": ["system-finance"],
    "identityTypes": ["internal", "external"]
  },
  "plannedBy": "assessor-1",
  "planTime": "2026-11-01T10:00:00Z",
  "status": "active",
  "assignments": [
    "assign-001",
    "assign-002"
  ],
  "reviewerAssignments": {
    "assessor-1": ["assign-001"]
  },
  "maxPerReviewer": 50
}
```

### Assessment Decision (Certified)
```json
{
  "assessmentId": "assess-001",
  "campaignId": "campaign-001",
  "assignmentId": "assign-001",
  "assignedReviewer": "assessor-1",
  "decision": "certified",
  "reviewTime": "2026-12-07T10:00:00Z",
}
```

### Finding (Flagged Assessment)
```json
{
  "findingId": "finding-001",
  "campaignId": "campaign-001",
  "assignmentId": "assign-002",
  "assignedReviewer": "assessor-1",
  "decision": "flagged",
  "createdTime": "2026-12-07T11:00:00Z",
  "status": "open"
}
```

### Finding Investigation (Revoke)
```json
{
  "findingId": "finding-001",
  "investigationId": "inv-001",
  "investigator": "assessor-1",
  "outcome": "revoke",
  "investigationTime": "2026-12-07T14:00:00Z",
  "operationId": "op-revoke-002",
  "status": "revocation-requested"
}
```

## 11. Lifecycle Event Fixtures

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
  "submittedBy": "system-owner-1",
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
  "submittedBy": "system-owner-1",
  "submittedAt": "2026-12-07T10:00:00Z",
  "processedAt": "2026-12-07T10:15:00Z",
  "disabledIdentities": ["member-123"],
  "removedMemberships": ["grp-all-staff", "grp-finance-read"],
  "status": "completed"
}
```

## 12. Operation Fixtures

### Pending Operation (Retry Scenario)
```json
{
  "operationId": "op-grant-002",
  "operationType": "role-fulfillment",
  "relatedRequest": "req-role-add-2",
  "targetSystem": "system-payroll",
  "targetIdentity": "member-456",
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
  "targetIdentity": "guest-789",
  "attemptCount": 3,
  "maxRetries": 3,
  "failureReason": "Guest not found in directory - may have been disabled",
  "createdAt": "2026-12-07T10:00:00Z",
  "lastAttemptAt": "2026-12-07T13:00:00Z",
  "status": "failed-awaiting-reconciliation"
}
```

## 13. Policy and Configuration Fixtures

### Approval Policy
```json
{
  "policyId": "policy-approval-001",
  "tenantId": "tenant-1",
  "policyType": "approval-routing",
  "externalOnboardingManager": "manager-1",
  "managerRoute": "configured",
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

## 14. Evidence and Audit Fixtures

### Attestation Evidence Record
```json
{
  "evidenceId": "evidence-attest-001",
  "eventType": "assignment-attestation",
  "assignmentId": "assign-001",
  "decidingActor": "system-owner-1",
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

## 15. Minimal Happy Path Scenarios

### Scenario 1: External User End-to-End (E01-E02-E04)
1. Manager initiates case-external-1 with business role and system role
2. Manager approves business roles at submission
3. External user accepts invitation → guest-456 created, external-user-1 linked
4. System owner approves system access
5. Grants applied and verified
6. Assignment active until expiry

**Key Fixtures:**
- `case-external-1`
- `external-user-1`, `guest-456`
- `role-finance-analyst`
- `assign-002`

### Scenario 2: Internal User Creation End-to-End (I02)
1. Manager submits internal-user creation request with business and system roles
2. Manager approves business roles
3. System owner approves system access roles
4. Member created → member-123
5. Actor automatically linked → internal-user-1
6. Grants applied and verified
7. Assignment active until expiry

**Key Fixtures:**
- `req-internal-1`
- `internal-user-1`, `member-123`
- `role-finance-analyst`
- `assign-001`

### Scenario 3: User-Submitted Additional Role Request (BUR01-BUR02)
1. Internal user requests role-payroll-admin
2. System owner receives request
3. System owner approves
4. Grant created and verified
5. Assignment active

**Key Fixtures:**
- `internal-user-1`
- `req-role-add-1`
- `role-payroll-admin`
- `assign-003`

### Scenario 4: Direct Grant by System Owner (BR01)
1. System owner initiates grant to member-123
2. Selects role-finance-analyst
3. Fixture grant omits justification and requested duration
4. Grant fulfilled and verified
5. Assignment created

**Key Fixtures:**
- `grant-001`
- `internal-user-1`, `member-123`
- `role-finance-analyst`
- `assign-004`

### Scenario 5: Assignment Review and Attestation (AR01)
1. System owner reviews assign-001
2. Owner attests it is still required
3. Attestation recorded

**Key Fixtures:**
- `assign-001`
- `review-001`

### Scenario 6: Assignment Review and Revocation (AR01)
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

### Scenario 7: Campaign and Assessment (AS01)
1. Assessor plans campaign-001 for system-finance
2. Assessor assesses assign-001 → certified
3. Assessor assesses assign-002 → flagged (finding-001)
4. Assessor investigates finding → decide to revoke
5. Revocation operation created

**Key Fixtures:**
- `campaign-001`
- `assess-001`, `finding-001`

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

### Scenario 10: Delegation Same-Person Conflict (D02)
1. Manager is the accountable System Owner for one affected system
2. Delegate assigned to that system
3. Delegate provides independent approval
4. System roles granted for that system only

**Key Fixtures:**
- `case-external-1` (Manager is owner of system-payroll)
- `delegate-1`
- Delegate decision routing
