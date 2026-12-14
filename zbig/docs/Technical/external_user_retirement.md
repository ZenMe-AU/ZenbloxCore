# Internal User Association and Selected External User Retirement Process

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

## 1. Purpose and Scope

This process handles post-provisioning identity association and, when applicable, removes access from an existing External User selected during an internal-user request (I02/P08). It starts only after the requested Internal User has been created and its Entra read-back verified. It does not apply to ordinary external-user onboarding or cancellation, and it does not convert the External User directory object into an Internal User: the accounts remain separate.

The Internal User account must be associated with the request subject's human identity using the tenant-scoped directory account returned by provisioning. The association must be unique; never overwrite a conflicting identity association. If the association cannot be confirmed, keep it unresolved for reconciliation, deny identity-scoped self-service until resolved, and do not create another Internal User merely because association failed.

When an existing External User was selected, both accounts must reference the same human identity. External User cleanup can proceed whether or not that association has been resolved. If no existing External User was selected, skip cleanup. The internal-user request remains open until identity association and any required External User cleanup are verified.

## 2. Process Flow

```mermaid
flowchart TD
  subgraph zbig["zBig"]
  A[Internal User creation and Entra read-back verified] --> B[Link Internal User to the request's human identity]
  B --> C{Identity link valid and unique?}
  C -->|Yes| D[Record identity link verified]
  C -->|No or unknown| E[Keep identity link unresolved for reconciliation]
  D --> F{Was an existing External User selected?}
  E --> F
  F -->|No| G[Record no External User cleanup required]
  F -->|Yes| H[Request account disablement, session revocation and removal of all effective permissions]
  I{External User disabled with zero effective permissions, verified across required providers?}
  I -->|Yes| J[Record cleanup verified]
  I -->|No or unknown| K[Keep cleanup visible for reconciliation or eligible retry]
  G --> L{Identity link and required External User cleanup verified?}
  J --> L
  K --> L
  L -->|Yes| M[Record completed request]
  L -->|No| N[Keep request open for reconciliation]
  end
  subgraph entra["Microsoft Entra ID"]
  P[Attempt to disable account, revoke sessions and remove directory permissions; provide read-back]
  end
  subgraph target["Other governed systems, when applicable"]
  Q[Attempt to remove target-system permissions and provide read-back]
  end
  H --> P
  P -->|Other systems require cleanup| Q --> I
  P -->|No other systems require cleanup| I
```

Cleanup must remove every effective permission, including direct, inherited, group and application-role access. A successful provider write alone is not verification; use authoritative read-back to confirm that the account is disabled and has zero effective permissions. Unsupported or unknown outcomes remain unresolved and must not be reported as complete.

## 3. Controls and Limitations

- Provider permissions, connector coverage, session-revocation support, effective-access evidence and evidence retention must be defined during deployment design.
- Cleanup operations must be attributable and idempotent. Retry only when eligible, and reconcile unknown outcomes before retrying.
- Preserve unrelated valid grant reasons for other accounts; this process removes access from the selected External User account only.

## 4. References

- [Internal-user request and Internal User creation](internal_user.md#i02-request-and-create-internal-user)
- [Target system architecture](target_system_architecture.md#p08-request-and-create-internal-user)
- [External-user process](external_user.md)