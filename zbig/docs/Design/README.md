# Design Callouts

Use this folder for concise design rationale and callouts only. These notes communicate intent and decisions; they are not a second home for technical specifications.

Keep detailed architecture, process rules, implementation plans, schemas, and test scenarios in `docs/Technical/`. Link to the relevant technical document instead of duplicating its details here.

## Decision Convention

- Record product decisions at the highest level where they apply.
- Record delivery decisions alongside the SDLC activity they affect.
- Keep a more specific decision below the higher-level decision it refines.
- Re-group accumulated decisions when they become difficult to scan.
- Track design decisions in the `README.md` for the folder where they apply.
- Keep top-level decisions limited to those that apply broadly; record more specific decisions closer to their scope.
- Record decisions during work so they can be elevated to a broader level when appropriate.
- Group decisions by their subject, such as product behavior, development workflow, test automation, or operational support.
- In code files, place higher-level functions before lower-level support functions.
- Re-group callouts when their list becomes difficult to scan.
