# zb GRC Business Context

The diagram describes the intended business relationships. The initial VitePress site does not yet collect evidence or integrate with external systems.

```mermaid
flowchart LR
  CISO["CISO delegates"]
  Auditor["ISM Auditors"]
  GRC["zb GRC workspace"]
  Sources["ZenInstaller, Azure and other source systems"]
  Logs["Azure Log Analytics"]

  CISO -->|"Governance, risk, control and assessment information"| GRC
  Auditor -->|"Assessment and evidence information"| GRC
  Sources -->|"Evidence of approvals and activities"| GRC
  Sources -->|"Audit records"| Logs
```

## User interactions

| User type | System component | Business outcome |
| --- | --- | --- |
| CISO delegate | zb GRC workspace | Review governance, risks, controls and supporting evidence. |
| ISM Auditor | zb GRC workspace | Review assessments and evidence relevant to an audit. |

## System and domain interactions

| Source system | Target system | Information asset |
| --- | --- | --- |
| ZenInstaller, Azure and other source systems | zb GRC workspace | Evidence of approval or activity |
| Source systems | Azure Log Analytics | Audit record |

Evidence may initially be supplied manually; the diagram does not imply an implemented automated integration. Approval decisions remain in their source systems.
