# zb GRC UI

The zb Governance, Risk and Compliance (GRC) workspace is intended to provide a controlled, searchable place to document and review the organisation's governance arrangements. It will bring together policies, risks, controls, assessments and supporting evidence. Versioned documentation can help reviewers understand what was recorded and when, but version history alone is not formal approval or proof that a control is effective. Using the workspace does not itself establish ISO 27001 or ISM compliance.

This initial workspace publishes documentation with VitePress. Evidence collection, integration, authentication, authorization and audit logging are not implemented by this starting site.

## Design decisions

1. Use VitePress and Markdown as the starting documentation interface. A separate React UI can be added alongside it, following the ZenInstaller docs and app pattern, if interactive workflows are needed.
2. Any backend functionality will belong to a separate GRC backend based on Node.js and function apps. The UI and backend own their domain-specific code; shared code requires explicit approval.
3. The zb GRC workspace will be securely deployed within the Azure static web environment, following existing static site authentication and edge security standards. Access is initially scoped to CISO delegates and ISM Auditors; fine-grained RBAC will be introduced later. These are deployment requirements, not protections provided by VitePress or implemented by this starter. All static pages, assets and search indexes must be protected, and direct origin access must not bypass enforcement. Do not publish sensitive content until these controls are in place and verified.
4. The workspace will collect and track evidence, including evidence of approvals. Approval workflows remain in their originating systems, such as ZenInstaller and Azure; the GRC workspace does not perform those approvals. Audit logs are recorded in Azure Log Analytics. Evidence collection, system integrations and logging are future work, not capabilities of this starter.
5. Keep requirements and control descriptions distinct from organisation-specific assessments and evidence. Record evidence provenance and assessment context so reviewers can distinguish a control's design from evidence of its operation.
6. Document actors, systems and information assets in [business-context.md](business-context.md). Future user-facing APIs should maintain their own business context, and command/query separation is preferred where appropriate.

## Local development

From the repository root, install dependencies with `pnpm install`, then run:

```powershell
pnpm --filter zbgrc-ui dev
pnpm --filter zbgrc-ui build
pnpm --filter zbgrc-ui preview
```

The build produces static files in `dist`. The local development and preview servers do not enforce the intended deployment access controls.
