# zbig Documentation Index

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

The detailed target-process and fixture specifications are in `docs/Technical/`. The `docs/Design/` folder is for concise design rationale and callouts, not full technical detail.

## Source of Truth

- [Target architecture](docs/Technical/target_system_architecture.md) defines the planned runtime, process identifiers Pxx, and architecture requirements.
- [System and role model](docs/Technical/system_roles.md) defines systems, role mappings, and shared role workflows.
- Shared processes are authoritative in [access review](docs/Technical/access_review.md) and [user self-service](docs/Technical/user_self_service.md).
- Persona documents define the persona-specific entry points and limitations.
- [Test fixtures](docs/Technical/test-fixtures.md) provides example data and happy-path scenarios; it does not establish additional rules.

## Persona Processes

- [External user](docs/Technical/external_user.md)
- [Internal user](docs/Technical/internal_user.md)
- [Manager](docs/Technical/manager.md)
- [System owner](docs/Technical/system_owner.md)
- [IGA administrator](docs/Technical/iga_administrator.md)

## Additional Processes

- [Member association and selected External User retirement](docs/Technical/external_user_retirement.md)

## Frontend Demo

The frontend demo is built with React, TypeScript, Vite and pnpm. It is a fixture-only simulation, not a production identity governance system. It has no backend, real identity provider, email delivery or directory changes. Client-side checks are not a security boundary, and simulated outcomes are not authoritative.

Prerequisites: Node.js 22.12 or later and pnpm 10 or later.

```sh
pnpm install
pnpm dev
pnpm build
pnpm test
pnpm test:e2e
```

The browser test uses Playwright Chromium. Install it once with `pnpm exec playwright install chromium` if it is not already available.

## Demo Usage

Use the persona selector to switch among the seeded internal users, external user, system owners and IGA administrator. The overview includes the selected identity's personal status. Navigation and records are scoped to the selected identity: internal users can create and inspect their submitted cases, system owners can decide and review work for their assigned systems, and administrators can monitor redacted case and operation summaries and event logs. IGA administrators can also add governed systems and assign active internal owners in **Systems & Owners**. Administrators do not receive full case details or owner decision/review powers solely by virtue of the admin persona. External users see their own status and cannot create cases or open owner work queues.

System creation is an add-only demo workflow. New systems are active but have no role catalog, so they cannot be requested until roles are configured separately. System and owner changes are stored in the current tab session and recorded in the simulated event log; they do not update a real directory or provider.

After creating an external case, open its case-specific simulated invitation link in the same tab. The invitee enters their profile and can then open their new External User's personal status. The link is a demo convenience, not an authenticated invitation or secure token, and no email is sent. Simulation data is stored per tab, so opening the link in a different tab or browser may not share subsequent changes. Approved and accepted cases create simulated fulfillment operations; assigned owners and administrators can exercise available operation controls. Failed and unknown outcomes remain unresolved in this MVP and cannot be retried or reconciled from the demo.

The **Manager attestations** view is available to an active, same-tenant internal identity designated as the subject's current manager/sponsor. It records a separate required manager attestation; it does not replace the System Owner decision or authorize a grant or revocation.

The Audit trail records workflow attempts and their outcomes, actors, affected records and relevant simulated state changes. Administrators can see all events; other users see their own activity and relevant case activity, while owners can also see events for their assigned systems. System-specific details are filtered for owners, and review details are restricted to owners and administrators. Navigation and theme changes are not logged. The trail is retained when the fixture is reset and survives reloads in the same tab; a malformed stored snapshot may be unrecoverable.

This is a simulated audit trail, not authoritative evidence: browser storage and timestamps can be modified or cleared, demo identities and invitees are not authenticated, and session data is not durable or shared. A production audit trail requires authenticated server-side capture, access control, durable tamper-resistant storage, retention and monitoring.

New-case and invitation forms validate required fields and announce errors to assistive technology. Theme and persona selections survive tab reloads. An IGA administrator can use **Reset demo** after confirmation to restore fixture data without clearing recoverable audit events. Session storage failure or malformed data is surfaced in the demo banner; if storage is unavailable, changes and audit events continue in memory for the current tab only.

All authentication, email, directory writes, provider verification and audit evidence are simulated and must not be treated as production behavior.

## Documentation Organization

- [Design guidance](docs/Design/README.md) defines the scope and conventions for concise design callouts.
- Detailed architecture, process, implementation, and fixture specifications belong in `docs/Technical/`.
