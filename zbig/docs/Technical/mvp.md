# Frontend-Only MVP Plan

## Goal

Build a React, TypeScript and Vite demo for the core external onboarding and access review lifecycle. Use typed fixture data and an in-browser simulation, with a minimalist, professional and responsive interface, subtle glassmorphism, and system, light and dark modes.

Every persona switch and simulated outcome must be clearly identified as a demo. This MVP has no backend, real identity provider, email delivery or directory changes and is not production-ready.

## Scope and Decisions

- Include external case creation, invitation acceptance, independent per-system owner decisions, owner access review, attestation and revocation, and personal status. Provide demo persona switching to exercise the lifecycle locally.
- Required manager attestation is an interactive workflow for the subject's active, same-tenant internal Manager. Add-only system registry configuration is available to the demo IGA Administrator; editing, deletion, role catalog configuration, operation retries and reconciliation, internal-user creation, and lifecycle events remain out of scope as interactive workflows. Display unresolved operation states accurately without offering retry controls.
- Store simulated changes in `sessionStorage` so they survive reloads within the tab session but are not authoritative or shared across devices. Offer a confirmed reset to seed data.
- Store theme preference for the tab session. Default to system mode and follow OS preference changes while system mode is selected.
- Client-side checks are demo behavior, not a security boundary. Do not claim real authentication, authorization, provisioning, email delivery, provider write/read-back or immutable audit evidence.
- Treat the documented process and system registry as authoritative over illustrative fixture mismatches. Curate valid typed seed data rather than parsing the fixture Markdown: its examples include missing commas and incompatible snapshots. Reconcile system-owner membership and the external happy-path role reference, and preserve canonical IDs where appropriate.

## Detailed Implementation

### 1. Foundation

Scaffold React, TypeScript and Vite at the repository root. Add package scripts for development, build and testing, and use pnpm for package management. Include React Router, Vitest, Testing Library and Playwright. Document commands and fixture-only limitations in the root [README.md](../../README.md). Defer the visual design system, CSS variables and Lucide icons to the application-shell phase.

### 2. Domain and Simulation

Define typed identities, accounts, systems, roles, cases, per-system decisions, assignments, review records and simulated operations. Seed relevant identities, Finance, Payroll and HR systems, roles, `case-external-1`, `assign-001`, `assign-002` and review data coherently. Separate initial snapshots from example resulting outcomes.

Implement a typed mock service with session persistence, validation, stable IDs, reset and explicit operation states. Surface storage and validation failures instead of silently losing edits.

### 3. Application Shell

Build responsive navigation, page titles, compact status indicators, a demo identity and persona selector, contextual empty/loading/error states and a persistent demo-mode indicator. Use restrained translucent surfaces, sufficient contrast, visible focus states and no nested cards. Support the full navigation on desktop and mobile.

Provide an accessible system/light/dark control using `matchMedia` for system mode.

### 4. Onboarding

Allow an internal submitter to create a case with external contact details, purpose and selected catalog roles across one or more systems. Validate required inputs. In the fixture, provide a simulated Entra ID acceptance entry that captures the profile data returned by the invitation flow. In the business workflow, external users accept invitations in the Microsoft Entra ID portal; zBig records the resulting confirmation and onboarding status.

Assigned independent owners decide separately for each system, with pending, approved and rejected states and clear eligibility feedback. Acceptance and approval can occur in either order. Acceptance creates and links a simulated External User; only after both acceptance and approval may the approved system's roles be fulfilled in the simulation. Pending or rejected systems do not gain access. Do not send email or invoke real services.

### 5. Access and Status

Show identity-scoped personal status for invitations, cases, decisions, assignments and simulated operations. Provide owner work queues and assignment details for owned systems.

Owners can attest active assignments or confirm revocation. Preserve other valid grant reasons and distinguish submitted, processing, simulated verified, failed and unknown outcomes without claiming actual provider verification. The current Manager provides a separate required attestation only when the review requires it; only an active internal identity in the same tenant can attest for a subject whose current manager link matches. Do not mark the review complete prematurely. Failed and unknown operations remain unresolved; retry and reconciliation are deferred.

### 6. Feedback and Robustness

Add field-level validation, pending and duplicate-submit protection, conflict and eligibility feedback, recovery paths, dismissible inline errors, and accessible live-region success and failure notifications. Reflect changes immediately in all relevant views without implying push or email notifications.

Handle malformed or unavailable session storage with clear recovery and fixture reset, retaining in-memory continuity where possible.

### 7. Documentation and Handoff

Document scripts, feature boundaries, demo persona usage, reset and session behavior, and fixture normalization decisions in the root [README.md](../../README.md). Start the Vite development server on an available port and provide its local URL after implementation.

## Phased Checklist

### Phase 1: Foundation

- [x] Scaffold React, TypeScript, Vite, routing and package scripts.
- [x] Configure Vitest, Testing Library and Playwright.
- [x] Document setup and demo-only limitations.
- [x] Verify the development server starts and the production build succeeds.

Phase 1 implementation: added an isolated pnpm workspace for this app, a minimal routed React entry, a Vitest component smoke test and a Playwright browser smoke test. Verification passed with `pnpm install --frozen-lockfile`, `pnpm test` (1 test), `pnpm build` and `pnpm test:e2e` (1 test). The development server responded successfully at `http://localhost:5173/`. No domain fixtures or lifecycle workflows are implemented in this phase.

### Phase 2: Fixtures and Simulation

- [x] Define typed identities, accounts, systems, roles, cases, decisions, assignments, reviews and operations.
- [x] Curate consistent initial fixture snapshots and document normalization decisions.
- [x] Implement session storage, validation, stable IDs and fixture reset.
- [x] Test persistence, fixture coherence and unavailable or malformed storage.

Phase 2 implementation: added typed domain models, a curated fixture snapshot, cross-reference validation, and a session-backed mock service for case creation, invitation acceptance, independent per-system decisions, and simulated operation transitions. Storage failures remain visible through persistence status; malformed data is not overwritten until reset. Nine focused Vitest tests cover fixture coherence, persistence and recovery, eligibility, acceptance/approval order, operation fulfillment, and invalid or duplicate actions. Normalization decisions are recorded in [test-fixtures.md](test-fixtures.md).

### Phase 3: Shell and Onboarding

- [x] Build responsive navigation, the demo persona switcher and a persistent demo indicator.
- [x] Implement accessible system, light and dark modes and status notifications.
- [x] Implement external case creation and simulated invitation acceptance.
- [x] Implement independent per-system owner decisions and simulated fulfillment.
- [x] Test acceptance-first, approval-first, rejections and ineligible decisions.

Phase 3 implementation: added a persistent demo shell, persona and theme controls, responsive desktop/mobile navigation, onboarding case and invitation views, independent owner work, case status detail, and explicit simulated operation controls. The existing mock service remains the authority for all state changes. Unit/component coverage passes for the shell and the Phase 2 simulation invariants.

### Phase 4: Reviews and Status

- [x] Implement identity-scoped personal status and owner work queues.
- [x] Implement owner attestation and reason-preserving simulated revocation.
- [x] Display outstanding manager attestations and simulated operation states accurately.
- [x] Test review completeness, revocation behavior and personal status isolation.

Phase 4 implementation: added identity-scoped personal status, owner assignment reviews, owner attestation, and pending simulated revocation operations. Verified revocation removes only the target assignment's grant reasons and preserves permissions supported by other active assignments; unmapped revocations remain unverified. Active assignments receive review records in the demo seed or when simulated fulfillment creates them. Required manager attestations are interactive for the active, same-tenant internal identity matching the subject's current manager link. Domain, component and Playwright coverage exercises review completeness, isolation, revocation outcomes and the owner workflow.

### Phase 5: Polish and Verification

- [x] Add field, action and storage error handling with accessible success and failure notifications.
- [x] Verify keyboard access, focus, contrast and desktop/mobile layouts.
- [x] Run the production build, unit and component tests, and Playwright critical workflows.
- [x] Document scope, reset, theme and persona usage; start Vite on an available port.

Phase 5 implementation: added field-level validation and ARIA error associations to external onboarding and invitation forms, expanded component and browser coverage for invalid input and theme reload persistence, and completed the demo usage documentation. Final verification covers build, unit/component tests, Playwright desktop/mobile workflows and the running Vite URL.

## Verification Criteria

1. Run `pnpm install`, the production build and the Vitest suite. Cover seed coherence, session reload and reset, storage recovery, per-system approval eligibility and state updates.
2. Test acceptance-first and approval-first, a multi-system request with one rejection, an ineligible approver, invalid profiles, duplicate actions and pending states when prerequisites are absent. Confirm the UI does not imply a real directory write.
3. Test owner attestation, manager eligibility and outstanding required manager attestation, revocation affecting only its own grant reasons, pending/failed/unknown operations and personal status isolation. Failed and unknown operations must not expose retry or reconciliation controls. Do not present simulated verification as real verification.
4. Exercise critical flows in Playwright on desktop and mobile, including navigation, reset, reload persistence, invalid input and status notifications. Check all theme modes and OS preference changes, keyboard navigation, focus, accessible names and live announcements, contrast and text overlap. Capture screenshots for review.
5. Start Vite on an available port and provide the actual local URL. Do not claim backend or live integration verification.

## Role Scoping and Audit Follow-Up

Navigation, case data and owner work are scoped to the active demo identity and assigned systems. Full case details are visible to the submitting manager/sponsor and accepted subject; system owners see cases and decisions relevant to their owned systems. IGA administrators can inspect redacted case and operation status summaries and event logs, but do not receive full case details or owner decision/review powers solely by virtue of the admin persona. Newly invited users enter through a case-specific simulated link and can view the resulting External User's status. The browser-only audit trail records workflow outcomes and relevant state changes with role-scoped visibility, and is retained across fixture resets within the session. It is not immutable, durable or authenticated evidence; production audit guarantees require server-side infrastructure. Add-only governed-system creation is included as a demo exception; editing, deletion and role catalog setup remain outside the interactive MVP. Manager attestation is included only for eligible current Managers.

## Source Documents

- [Target architecture](target_system_architecture.md): P05-P07, P12 and P15; application architecture and process authority.
- [External user process](external_user.md): invitation acceptance and independent per-system decisions.
- [Access review](access_review.md): attestation, manager requirements, revocation and verification.
- [User self-service](user_self_service.md): scoped personal status and refresh behavior.
- [System roles](system_roles.md): system and role vocabulary and owner eligibility.
- [Test fixtures](test-fixtures.md): example identities, cases, systems, roles, assignments and review scenarios.
