# 4. Business Context & Architectural Diagrams

> **Current mode: fixture.** Fixture simulations may relax checks and omit justifications or requested assignment durations; include expiry timestamps when testing expiry. This is not a production security change: do not relax authentication, tenant/actor authorization, ownership, approver independence, SoD, or provider verification in production.

## Business context

An **employee** is a human identity with a direct employment relationship to the tenant organization and an authoritative HR record. Full-time, part-time, and fixed-term classifications are separate HR-source attributes, not identity types or automatic access grants. Contractors and vendor personnel are non-employees and require an accountable Manager, purpose, and engagement dates. **External Users** authenticate with their home identity provider and require an accountable Manager and expiry. The Manager is both the assigned business Manager and sponsor for External User access. Non-human identities are machine principals, not employees.

```mermaid
flowchart LR
  subgraph people [People and business roles]
    internalUser[Internal User account]
    externalUser[External User]
    systemOwner[System owner]
    cisoDelegate[CISO delegate]
    assessor[Assessor]
    operator[IGA operator]
  end

  subgraph zbig [zbig IGA]
    portal[zbig app]
    governanceEngine[zbig API]
    catalog[Internal application and entitlement catalog]
    systemRegistry[System registry]
    itdrIngest[ITDR ingest]
  end

  entra[MS Entra ID]
  graphApi[MS Graph API]
  aws[AWS IAM Identity Center]
    subgraph msItDr [MS ITDR services and posture tools]
      entraP2[MS Entra ID P2]
      entraSuite[MS Entra Suite]
      defenderIdentity[MS Defender for Identity]
      secureScore[MS Secure Score]
    end
    subgraph awsItDr [AWS native ITDR tools]
      accessAnalyzer[AWS IAM Access Analyzer]
      cloudTrailEvents[AWS CloudTrail Event History]
      credentialReport[AWS IAM Credential Report]
    end
  operational[(Azure Table Storage)]
  evidence[(Azure Blob Storage)]
  telemetry[Application Insights]

  internalUser -->|Request access and view own work| portal
  externalUser -->|Request access and view External User work| portal
  systemOwner -->|Manage assigned systems; approve and review scoped access| portal
  cisoDelegate -->|Approve access and curate catalog| portal
  assessor -->|Assess campaigns, investigate findings, manage exceptions| portal
  assessor -->|Request authorized evidence exports| portal
  operator -->|Monitor operations and resolve exceptions| portal
  entraP2 -->|Read-only identity-risk signals| itdrIngest
  entraSuite -->|Read-only identity-risk signals| itdrIngest
  defenderIdentity -->|Authorized threat signals| itdrIngest
  secureScore -->|Posture findings where feed access is enabled| itdrIngest
  accessAnalyzer -->|Read-only analyzer findings| itdrIngest
  cloudTrailEvents -->|Read-only management-event feed or pull| itdrIngest
  credentialReport -->|Read-only local IAM credential report| itdrIngest

  portal -->|Authenticated commands and worklists| governanceEngine
  portal <-->|OIDC sign-in and authentication| entra
  catalog -->|Governed access definitions and policy context| governanceEngine
  systemRegistry -->|Accountable system owners and explicit delegates| governanceEngine
  governanceEngine -->|Authorized assignment mutations and read-back| graphApi
  graphApi -->|Change and read identity/assignment records| entra
  itdrIngest -->|Validate, normalize, deduplicate, and route findings| governanceEngine
  entra <-->|Federated SAML/OIDC sign-in; no user-account replication| aws
  governanceEngine <-->|Policy decisions and durable workflow state| operational
  governanceEngine -->|Append attributable decisions and outcomes| evidence
  assessor <-->|Authorized evidence retrieval| evidence
  itdrIngest -->|Redacted signal-ingestion telemetry| telemetry
```

### Human-to-system interactions

| Source | Target | Interaction description |
| --- | --- | --- |
| Internal User account | zbig app | Submits access requests and views personal task status. |
| External User (contractor, vendor, or other external person) | zbig app | Submits External User access requests and views assigned work; the assigned Manager and engagement/expiry controls apply. |
| System owner | zbig app | Sees the enterprise applications assigned to them and provides first-stage decisions and access reviews only within those systems; explicitly assigned delegates are shown separately. |
| CISO delegate | zbig app | Provides independent access approval only in separately authorized workflows, and curates or validates catalog definitions; does not replace an affected System Owner in external onboarding. |
| Assessor | zbig app | Plans and assesses campaigns, investigates findings, and requests authorized evidence exports. |
| IGA operator | zbig app | Monitors operation status and resolves assigned failures or exceptions. |
| Assessor | Azure Blob Storage | Retrieves authorized audit evidence exports. |

### System-to-system interactions

| Source | Target | Interaction description |
| --- | --- | --- |
| zbig app | zbig API | Sends authenticated, tenant-scoped commands and retrieves worklists/status. |
| MS Entra ID | zbig app | Provides OIDC sign-in and authentication claims; assignment changes use a separate Graph API path. |
| Internal application and entitlement catalog | zbig API | Supplies governed access definitions and policy context; cataloged applications are records, not direct connector targets. |
| System registry | zbig API | Maps tenant-local Entra enterprise-application service principals to one accountable System owner and optional explicit delegates; it is separate from requestable roles and packages. |
| zbig API | MS Graph API | Sends authorized identity/assignment mutations and read-back requests. |
| MS Graph API | MS Entra ID | Changes and reads authoritative identity and assignment records. |
| MS Entra ID | AWS IAM Identity Center | Provides federated SAML/OIDC SSO; zbig does not provision or replicate AWS user accounts. |
| MS Entra ID P2 | ITDR ingest | Supplies separately authorized read-only Entra ID Protection user/sign-in risk signals. |
| MS Entra Suite | ITDR ingest | Supplies Entra ID P2 risk signals where authorized; the suite also includes non-ITDR capabilities. |
| MS Defender for Identity | ITDR ingest | Supplies authorized identity threat-detection signals. |
| MS Secure Score | ITDR ingest | Supplies identity-posture findings where feed access is enabled. |
| AWS IAM Access Analyzer | ITDR ingest | Supplies read-only external-access findings and policy-validation results. |
| AWS CloudTrail Management Event History | ITDR ingest | Supplies selected read-only management events or supports a bounded event-history pull. |
| AWS IAM Credential Report and last-access information | ITDR ingest | Supplies read-only credential-hygiene data for local IAM users only. |
| ITDR ingest | zbig API | Validates, normalizes, deduplicates, and routes tenant-scoped findings. |
| zbig API | Azure Table Storage | Reads and writes operational governance state and workflow records. |
| zbig API | Azure Blob Storage | Appends attributable decisions and outcomes to immutable evidence storage. |
| ITDR ingest | Application Insights | Sends approved, redacted signal-ingestion telemetry. |

## ITDR services and tools

### MS identity services and posture

Indicative prices below are the supplied Australian-dollar per-user monthly amounts; verify current regional pricing, eligibility, and bundle terms before procurement. These license options do not create direct connectors to cataloged applications. Entra ID is used for authentication and federation; MS Graph API is used for approved assignment changes.

| Service | Price | Includes or provides | ITDR role | Licensing notes |
| --- | --- | --- | --- | --- |
| MS Entra ID P2 | ~AU$13.50/user/mo | Entra ID P1 plus Entra ID Protection user and sign-in risk signals. | Identity risk-signal source for ITDR triage. | P2 includes P1; do not purchase P1 and P2 separately for the same user. |
| MS Entra Suite | AU$18.00/user/mo | Entra ID P2 and its risk signals, Entra ID Governance, Internet Access, Private Access, and Verified ID. | Bundles P2 risk signals; the broader suite is not solely an ITDR detector. | Requires an existing Entra ID P1 base license, included with MS 365 E3/E5 or Business Premium. |
| MS Defender for Identity | AU$18.00/user/mo | Identity threat detection. | ITDR detection and investigation signal source. | Standalone licensing is cumulative with Entra ID P2 when both are purchased individually. Included in EMS E5, MS 365 E5, and MS 365 E5 Security. |
| MS Secure Score (Identity Posture) | Included at no additional cost in the Entra and Defender portals | Continuously assesses identity posture against hardening recommendations, such as MFA coverage and privileged-role hygiene, and surfaces risky configurations. | Identity-posture findings for ITDR prioritization and remediation. | Posture recommendations support remediation; Secure Score itself does not enforce the recommended controls. |

### AWS native free tools

These AWS tools provide read-only security signals to ITDR ingest when separately authorized; this does not provision or replicate Entra user accounts. IAM credential reports cover native AWS IAM users only, not Entra user credentials or Entra MFA status.

| Service | Price | Includes or provides | ITDR role | Licensing notes |
| --- | --- | --- | --- | --- |
| AWS IAM Access Analyzer: External Access Analyzer and policy validation | Free | Continuously analyzes resource policies for access outside the account or organization, including IAM roles, S3 buckets, and KMS keys; policy validation APIs identify policy issues. | External-access and policy-risk findings for ITDR investigation. | Unused Access and Internal Access analyzers are paid features. |
| AWS CloudTrail Management Event History | Free for the previous 90 days | Searchable recent management events, including IAM API calls such as `CreateUser`, `AttachRolePolicy`, and `AssumeRole`, for manual investigation. | Identity-management audit events for threat hunting and investigation. | Event History is not immutable WORM retention. A protected CloudTrail trail and storage retention policy are separate configuration; storage and management charges may apply. |
| AWS IAM Credential Report and last-access information | Free native tools | Audits local IAM-user password age, MFA status, access-key rotation, and available last-access information. | Credential-hygiene findings for any local AWS IAM users; not an Entra identity or MFA signal. | In the Entra-federated SSO model, this applies only to any local IAM users retained for approved purposes, such as break-glass; it does not audit Entra credentials. |
