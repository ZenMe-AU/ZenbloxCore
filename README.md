# Zenblox Core IT Enterprise Architecture

Zenblox Core is a reference implementation for building secure, repeatable IT cloud environments designed to remain trustworthy in the presence of AI and other high-risk workloads.

The project provides the infrastructure, automation and architecture patterns used to construct environments from known configuration rather than relying on the continued integrity of a long-lived environment. This makes environments reproducible and, where assurance is required, replaceable rather than dependent solely on remediation of an existing system.

The implementation combines cloud infrastructure, identity, privileged access, network security and deployment automation, with architectural decisions aligned to relevant Australian Information Security Manual (ISM) controls.

This repository contains the core implementation and the reusable patterns behind that architecture.


## Design decisions

1. Design decisions are tracked as part of readme.md files within folders.
2. Each design decision is recorded at the highest level where it makes sense, e.g. as few as possible decisions should be recorded at the top level.
3. Sometimes a design decision is document generically at a high level, and more specific at a lower level.
4. AI agents are encouraged to record in the folders where they are working, any design decisions after explaining the change to a human and obtaining approval, this allow the design decisions to be recorded quickly and later elevated during higher level sessions.
5. **Design before implementation.** Document and obtain human approval for the relevant design before implementation begins. When the approved design is ahead of the code, mark affected requirements as **not implemented**, **partially implemented** or **implementation unverified**. Update those markers when implementation is verified. Existing approved designs need not be rewritten for changes that do not alter them.
5. Code files should have the higher level functions at the top and the lower level support functions towards the bottom.
6. When recording design decisions group them based on whether they relate to the final functional product, or if they relate to the SDLC delivery process. For example Product decisions, development team way of work decisions, test automation decisions, operational support and monitoring decisions, etc. You do not need to call out these headings, it should become clear from the content of the items grouped together as more decisions aggregate together. This may cause you to be considerate when adding new decisions to the list, and sometimes the list need to be re-grouped once it becomes too disorganised.
7. Preferably maintain shared configuration in the monorepo root rather than in individual workspaces, workspaces may override where needed:  `tsconfig.json`, `eslint.config.js`, `knip.json`, `playwright.config.ts`, `vitest.config.ts`.
8. **Workspace launch configuration.** Keep app-specific VS Code launch configurations and supporting tasks in the app’s own `.vscode` directory (`launch.json` and `tasks.json`), not in a parent folder. List each independently runnable app as an explicit folder in the repository-root `.code-workspace` file, even if it is nested under another listed folder, so VS Code discovers its local configuration. Register pnpm packages separately in the root `pnpm-workspace.yaml`; package registration does not control VS Code launcher discovery.
9. **Domain boundaries.** Follow domain-driven design: bounded modules own their state, behavior, dependencies, and tests. Keep domain-specific code inside the owning module unless a cross-module boundary is explicitly required.
10. **Shared code YAGNI.** Shared code is exceptional and requires explicit approval. Do not extract component- or domain-specific behavior into shared components, hooks, utilities, or types for convenience or anticipated reuse. Detailed card architecture decisions are documented in `zeninstallerPvt/ui/corp-src/cards/card_design_rules.md`.
11. **Error handling and UI safety.** Errors from Servers and APIs must be sterilised at the source before transmitting the error message to the client. Errors will be logged to the client console and telemetry tools but not shown on the UI. All errors displayed in the UI must be formatted through dedicated formatter functions that produce user-friendly messages with appropriate context. Never display raw `error.message` or stack traces to users. Each error type (e.g., `MissingAccessError`, `AuthenticationError`, API errors) must map to a formatter; this ensures consistent UX, prevents technical jargon from reaching users, and centralizes error message updates. Formatters MUST log the original technical error to `console.error()` so developers can diagnose issues via browser DevTools while users see only contextual, friendly messages.
11. **Business Context.** Every user interface or user-accessible API must have a business-context.md file showing actors, systems, and information assets exchanged within or across bounded contexts. See [business-context.md](./Documentation/Decisions/business-context.md) for template and rules.
12. **CQRS for API Architecture.** Prefer command/query separation for APIs where possible. See [cqrs.md](./Documentation/Decisions/cqrs.md).
13. **Correlation ID.** Each user action gets a correlation ID that is passed through all layers and recorded in all logs; introduce it in every refactor. See [correlation-id.md](./Documentation/Decisions/correlation-id.md).
14. **Data classification annotations.** Identify sensitive data and its classification using the applicable annotation scheme so developers and AI agents can trace it and apply the relevant handling rules. See [data-classification.md](./Documentation/Decisions/data-classification.md).

14. AI agents MUST NOT change user-facing text without first checking with the developer and receiving clear guidance or approval. The developer may instead ask the agent to mark the text with a TODO: and proposed new text. Agents do not have permission to change user-facing text without clear guidance.
