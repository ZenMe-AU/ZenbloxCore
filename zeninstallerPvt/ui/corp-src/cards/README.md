# Card design decisions

This folder contains the card implementations for the Core installer. Each card provides its own workflow and UI, following the shared card architecture and presentation rules.

1. **Card implementation standard.** All new cards follow [`card_design_rules.md`](./card_design_rules.md), the authoritative standard for card architecture, ownership, naming, BaseCard integration, and validation. Update it when shared card rules change.
2. **Playwright test support.** Use the repository-root [`agents/PTD.md`](../../../../agents/PTD.md) guidance to develop Playwright tests and [`agents/PTR.md`](../../../../agents/PTR.md) to review them. Keep these shared instructions at the repository root so card work uses the same testing guidance.
