# Card design decisions

This folder contains the card implementations for the Core installer. Each card provides its own workflow and UI, following the shared card architecture and presentation rules.

1. **Card implementation standard.** Prefer the ProtoCard pattern for new cards using BaseCard; [`card_design_rules.md`](./card_design_rules.md) is the authoritative standard for that architecture, ownership, naming, integration, and validation. The specialised BaseGithubActions design serves GitHub Actions deployment stages. Update the rules when shared card rules change.
2. **Playwright test support.** Use the repository-root [`agents/PTD.md`](../../../../agents/PTD.md) guidance to develop Playwright tests and [`agents/PTR.md`](../../../../agents/PTR.md) to review them. Keep these shared instructions at the repository root so card work uses the same testing guidance.
