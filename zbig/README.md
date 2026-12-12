# zbig Documentation Index

> **Fixture mode:** Security restrictions are intentionally relaxed for this fixture-only design. Justifications and timeouts are not required. Do not treat it as production-ready.

The `docs/` folder contains the target-process and fixture specifications for zbig.

## Source of Truth

- [Target architecture](docs/target_system_architecture.md) defines the planned runtime, process identifiers Pxx, and architecture requirements.
- [System and role model](docs/system_roles.md) defines systems, role mappings, and shared role workflows.
- Shared processes are authoritative in [access review](docs/access_review.md) and [user self-service](docs/user_self_service.md).
- Persona documents define the persona-specific entry points and limitations.
- [Test fixtures](docs/test-fixtures.md) provides example data and happy-path scenarios; it does not establish additional rules.

## Persona Processes

- [External user](docs/external_user.md)
- [Internal user](docs/internal_user.md)
- [Manager](docs/manager.md)
- [System owner](docs/system_owner.md)
- [IGA administrator](docs/iga_administrator.md)

## Additional Processes

- [Member association and selected External User retirement](docs/external_user_retirement.md)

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

Use the persona selector to switch among the seeded internal users, external user, system owners and IGA administrator. The overview includes the selected identity's personal status. Navigation and records are scoped to the selected identity: internal users can create and inspect their submitted cases, system owners can decide and review work for their assigned systems, and administrators can monitor cases and operations. An administrator does not receive owner decision or review powers without ownership. External users see their own status and cannot create cases or open owner work queues.

After creating a case, open its case-specific simulated invitation link in the same tab. The invitee enters their profile and can then open their new External User's personal status. The link is a demo convenience, not an authenticated invitation or secure token, and no email is sent. Simulation data is stored per tab, so opening the link in a different tab or browser may not share subsequent changes. Approved and accepted cases create simulated fulfillment operations; assigned owners and administrators can exercise the operation controls.

The Audit trail records workflow attempts and their outcomes, actors, affected records and relevant simulated state changes. Administrators can see all events; other users see their own activity and relevant case activity, while owners can also see events for their assigned systems. System-specific details are filtered for owners, and review details are restricted to owners and administrators. Navigation and theme changes are not logged. The trail is retained when the fixture is reset and survives reloads in the same tab; a malformed stored snapshot may be unrecoverable.

This is a simulated audit trail, not authoritative evidence: browser storage and timestamps can be modified or cleared, demo identities and invitees are not authenticated, and session data is not durable or shared. A production audit trail requires authenticated server-side capture, access control, durable tamper-resistant storage, retention and monitoring.

New-case and invitation forms validate required fields and announce errors to assistive technology. Theme and persona selections survive tab reloads. An IGA administrator can use **Reset demo** after confirmation to restore fixture data without clearing recoverable audit events. Session storage failure or malformed data is surfaced in the demo banner; if storage is unavailable, changes and audit events continue in memory for the current tab only.

All authentication, email, directory writes, provider verification and audit evidence are simulated and must not be treated as production behavior.

## Design Decision Convention

- Record product decisions at the highest level where they apply.
- Record delivery decisions alongside the SDLC activity they affect.
- Keep a later, more specific decision below a higher-level one.
- Re-group an accumulated decision list when it becomes difficult to scan.

1. Design decisions are tracked as part of readme.md files within folders.
2. Each design decision is recorded at the highest level where it makes sense, e.g. as few as possible decisions should be recorded at the top level.
3. Sometimes a design decision is document generically at a high level, and more specific at a lower level.
4. AI agents are encouraged to record design decisions during each session in the folders where they are working, this allow the design decisions to be recorded quickly and later elevated during higher level sessions.
5. Code files should have the higher level functions at the top and the lower level support functions towards the bottom.
6. When recording design decisions group them based on whether they relate to the final functional product, or if they relate to the SDLC delivery process. For example Product decisions, development team way of work decisions, test automation decisions, operational support and monitoring decisions, etc. You do not need to call out these headings, it should become clear from the content of the items grouped together as more decisions aggregate together. This may cause you to be considerate when adding new decisions to the list, and sometimes the list need to be re-grouped once it becomes too disorganised.
