# Azure Login V2 business context

This context describes the Azure Login card's business relationships, including the planned publication gate and recovery options for unsuccessful consent. These changes are not yet implemented.

```mermaid
flowchart LR
  User["Installer user"]
  subgraph Installer["ZenInstaller"]
    Login["Azure Login card"]
    Cards["Other installer cards"]
  end
  Entra["Microsoft Entra ID"]
  PIM["Microsoft Entra PIM"]

  User -->|"Sign-in and tenant choice"| Login
  User -->|"Consent decision and recovery choice"| Login
  User -->|"Role activation"| PIM
  Entra -->|"Identity and tenant"| Login
  Login -->|"Consent request"| Entra
  Entra -->|"Consent outcome"| Login
  Cards -->|"Required permission"| Login
  Login -->|"Selected identity and tenant"| Cards
  Login -->|"Sign-in readiness"| Cards
```

## User interactions

| User type | System component | Business outcome |
| --- | --- | --- |
| Installer user | Azure Login | Sign in and choose the tenant for the installation. |
| Installer user | Azure Login | Understand before choosing a tenant that selection initiates a consent request. |
| Installer user | Azure Login | Review the consent request and make an informed decision. |
| Installer user | Azure Login | Recover from an unsuccessful consent request by retrying or continuing with limited capabilities. |
| Installer user | Microsoft Entra PIM | Activate an eligible role when additional authority is needed. |
| Installer user | Other installer cards | Continue installation activities permitted for the selected identity and tenant. |

## System and domain interactions

| Source system | Target system | Information asset |
| --- | --- | --- |
| Microsoft Entra ID | Azure Login | Identity |
| Microsoft Entra ID | Azure Login | Tenant |
| Other installer cards | Azure Login | Required permission |
| Azure Login | Microsoft Entra ID | Consent request |
| Microsoft Entra ID | Azure Login | Consent outcome |
| Azure Login | Other installer cards | Selected identity and tenant |
| Azure Login | Other installer cards | Sign-in readiness |

The target design shares the selected identity and tenant with other cards only after the tenant is verified and consent is granted or the user explicitly continues without consent. Continuing without consent does not grant permissions. Other installer activities can remain unavailable until their own access requirements are satisfied.
