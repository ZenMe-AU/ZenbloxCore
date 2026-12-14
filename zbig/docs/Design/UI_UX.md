# UI/UX Rebuild Guidance

Use this document when rebuilding or substantially replacing the zbig application UI. Treat the current interface as the canonical visual baseline: a restrained, work-focused access-governance tool organized around role-aware tasks and dense operational information. Preserve these conventions unless an approved product decision supersedes them. This guide records the current implementation; it is not a claim that every pattern has been usability- or accessibility-tested.

## Product Experience

- Make the signed-in workspace and its current identity/role immediately clear. Navigation and available actions depend on the selected identity's permissions.
- Favor efficient scanning, clear task status, and direct access to decisions, reviews, cases, assignments, and audit events over decorative or promotional content.
- Keep related information together and use headings, tables, forms, and compact summaries that match the underlying task. Do not hide important state in color alone.
- Preserve the demo boundary in user-facing content: actions are simulated, and the interface must not imply real authentication, email delivery, directory changes, or independently verified identity data.

## Visual Language

### Color and Themes

Use the CSS custom properties in `src/styles.css` as the source of truth. The light theme uses a cool, pale gray page with white surfaces, muted blue-gray text, and a deep teal accent. The dark theme keeps the same semantic roles with darker neutral surfaces and lighter accent/status colors.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--page` | `#eef2f3` | `#151a1d` | Application background |
| `--surface` | `rgba(255, 255, 255, 0.88)` | `rgba(32, 39, 43, 0.92)` | Subtle panel and top-bar surfaces |
| `--surface-strong` | `#ffffff` | `#20272b` | Inputs and stronger surfaces |
| `--line` | `#d7dfe2` | `#39454b` | Borders and separators |
| `--text` | `#17212b` | `#edf2f3` | Primary text |
| `--muted` | `#5e6f79` | `#aab7bc` | Supporting text |
| `--accent` | `#176b6b` | `#76bbb6` | Primary actions, links, selected navigation |
| `--accent-soft` | `#dcebea` | `#263e3d` | Accent-tinted backgrounds |
| `--on-accent` | `#ffffff` | `#151a1d` | Text on accent-filled surfaces |
| `--focus` | `#176b6b` | `#76bbb6` | Keyboard focus outlines |
| `--danger` | `#9d3b35` | `#efaaa4` | Errors and rejected/failed states |
| `--danger-soft` | `#f7e7e5` | `#4a302f` | Error-tinted backgrounds |
| `--warning` | `#8a6418` | `#d5b96f` | Pending and caution states |
| `--warning-soft` | `#f4edda` | `#403927` | Warning-tinted backgrounds |

Use the semantic status mapping consistently: success uses the accent, pending uses warning, danger uses red, and neutral uses a bordered surface. Keep a readable text label with every status indicator; color is supplementary, not the only signal. Theme selection supports system, light, and dark modes, and currently follows the operating-system preference when set to system.

The browser theme color follows the resolved theme after the app loads. The initial HTML value is the light page color; keep it and the theme-color values in `src/App.tsx` aligned with the page tokens when those colors change.

### Typography and Shape

- Use the existing system font stack: `Aptos`, then `Segoe UI`, then sans-serif. No custom font is loaded by `index.html`.
- Keep hierarchy compact and functional: uppercase muted eyebrow above a page title, clear section headings, muted supporting copy, and prominent but restrained metric values. The eyebrow currently uses a small bold face with expanded letter spacing; page titles scale between 1.65rem and 2.25rem.
- Use compact control and navigation radii of about 6px; larger grouped panels generally use 8px. Status pills are the intentional fully rounded exception.
- Prefer thin borders and lightly tinted surfaces to shadows or ornamental effects. Keep the existing modest translucent surface treatment on the top bar and panels.

### Observed Spacing and Type Values

These are recurring implementation values, not a standardized scale. Spacing is expressed directly in CSS: 4-10px for compact gaps, 12-16px for control and group spacing, 18-24px between sections, and 28px for desktop page padding. Responsive layouts reduce page padding to 14px and then 10px.

The body inherits the browser's base font size. Common text sizes include 0.72rem for eyebrows, 0.75-0.82rem for statuses and supporting text, 0.92rem for table cells, and 1.05rem for section headings. Metric values use 1.8rem; page titles use `clamp(1.65rem, 3vw, 2.25rem)`. Other values remain in `src/styles.css`.

### Layout and Components

- Use a full-width top bar above a centered main content column, capped at 1180px. The top bar is at least 72px high on desktop, with 28px horizontal padding.
- The top bar contains the brand, role-aware primary navigation, demo identity selector, theme control, and (where permitted) demo reset action. Keep the navigation and identity selector distinct and consistently placed.
- Start each main view with a page header pairing an uppercase eyebrow and title; align an optional primary action at the opposite edge. Follow with concise supporting context when it helps orient the task.
- The dashboard combines an optional three-step walkthrough, four lifecycle metrics, and case or operation tables. Keep summary numbers visually prominent and operational detail easy to scan.
- Use bordered, lightly surfaced groups for walkthrough steps, metrics, tables, detail sections, owner tasks, and decision rows. Separate page sections with spacing and headings rather than nesting decorative cards.
- Use full-width tables inside horizontal-overflow wrappers. Use empty states in place of blank regions when a collection has no entries.
- Forms use a two-column grid where space permits, with clear labels above controls, grouped options in fieldsets, and actions aligned to the end. Primary actions use the accent fill; secondary actions use a bordered surface. Disabled controls remain visibly disabled.
- Notices use a colored leading border and tinted background. Errors switch to danger styling. Status labels use compact pills. These patterns should remain visually distinct from ordinary content.

## Interaction and Responsive Behavior

- Keep navigation conditional on the selected identity's role and access scope. Changing the demo identity updates the visible workspace and is not a substitute for real authentication.
- Retain the current theme and selected demo identity for the browser tab session. The reset action is confirmation-gated.
- Provide inline field-level validation next to invalid fields, connect messages with `aria-describedby`, and mark invalid controls with `aria-invalid`. Use a clear form-level error when submission is blocked and concise success/error notices after actions.
- Use status and alert semantics for feedback where appropriate. Preserve keyboard-operable controls and a visible focus outline.
- At widths up to 1100px, allow the top bar to wrap and replace the inline navigation with a toggleable navigation row. Selecting a link closes it; Escape closes it and returns focus to the toggle. Keyboard activation of a link also returns focus to the toggle.
- At widths up to 820px, stack the walkthrough and form/detail layouts, reduce metrics to two columns, and stack case/task content where necessary.
- At widths up to 520px, tighten page padding, move the identity selector to its own row, and allow page headers and action groups to wrap without overlap.
- Keep tables horizontally scrollable on narrow screens rather than compressing columns until their contents become unreadable. Support viewport widths down to 320px.

## Accessibility and Content

- Preserve semantic `header`, `nav`, `main`, `section`, headings, tables, labels, and fieldsets. Give tables accessible names when their context does not already identify them.
- Give icon-only controls an accessible name and keep decorative icons hidden from assistive technology. The mobile navigation toggle exposes its expanded state and references the navigation with `aria-controls`.
- Maintain visible keyboard focus, explicit form labels, linked error descriptions, and appropriate `role="alert"` or `role="status"` feedback.
- Pair color with text and maintain clear contrast in both themes. Automated checks cover selected token pairs, not every component or state; measure contrast when changing colors or adding states.
- Keep copy concise, literal, and explicit about simulated actions, access decisions, and data-verification limits.

## Known Gaps to Recheck

The following are observations, not new requirements or verified behavior:

- There is no formal spacing or complete typography scale; the values above are an inventory rather than a design-token specification.
- Screen-reader behavior and end-to-end keyboard usability across all workflows have not been independently verified. Browser tests exercise the mobile navigation keyboard behavior and selected contrast token pairs, not a full accessibility audit.
- Some selectors in the stylesheet may be unused; `.app-shell`, `.case-list`, `.case-row`, and `.operation-row` have no direct references in the current TSX source. Treat the rendered interface and active component patterns as the reference rather than carrying unused styles into a rebuild.

## Implementation References

- `src/styles.css` defines the current theme tokens, typography, component styling, and responsive breakpoints.
- `src/App.tsx` defines the layout, role-aware navigation, interaction states, and accessibility markup.
- `index.html` defines the document title, viewport, and initial browser theme color.
