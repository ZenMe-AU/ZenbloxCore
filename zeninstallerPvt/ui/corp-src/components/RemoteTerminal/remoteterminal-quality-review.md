# RemoteTerminal Quality Review

Review against the [card design rules](../../cards/card_design_rules.md#styling-and-theme) and [UI design decisions](../../../README.md#design-decisions). This file records the current reviewed state; all six formatting steps below are implemented and verified.

## Current implementation

- [RemoteTerminal.tsx](./RemoteTerminal.tsx) owns device-code controls and xterm mounting; it appears once output or a sign-in prompt is available. [useRemoteTerminal.ts](./useRemoteTerminal.ts) returns session status, outcome and structured errors. Consumers render End session outside the terminal. AVD Gallery renders its own feedback; the other consumers have not yet been migrated and currently do not display terminal status or errors.
- [api.ts](./api.ts) receives an explicit API URL. Each session keeps its endpoint and Azure token getter for negotiation and cleanup. Preserve this behaviour during styling work.
- Light, Dark and System changes update the existing terminal's theme and computed `technicalBody` font metrics. FitAddon and ResizeObserver refit after presentation/container changes without reopening xterm. End session keeps the transcript and disables input; clear/new start/unmount own teardown.
- The frame and AVD Gallery feedback use page theme tokens and standard MUI Alerts. Copy/End session use outlined buttons; the sign-in link uses a contained button. A theme-owned focus-visible rule covers terminal controls and the external End session buttons.
- Component-local API and reducer tests exist. Additional hook tests are in [GaStageRemoteTerminal.test.tsx](../baseGithubActions/test/GaStageRemoteTerminal.test.tsx), and parser tests are in [remoteTerminal.test.ts](../../logic/test/remoteTerminal.test.ts). The previous registration-only description is no longer accurate.

## Confirmed design gaps

- **Ownership and design approval:** UI, hook, API and reducer are local, but terminal protocol/types/configuration remain in generic `logic` and `config` folders. Hook tests are owned by another component folder. A typed UI contract exists, but a standalone component design and explicit shared-component approval were not established by this review. Record the ownership decision separately; do not infer sharing approval from current consumers or this formatting request.

## Numbered implementation steps

Steps 1-6 are complete, keeping the terminal's current commands, visible wording, accessible names and protocol unchanged. Existing theme variants and installed xterm addons are reused; no new styling framework, separate terminal palette or dependency was introduced.

1. **Replace the independent palette with the page theme.**
   - In [RemoteTerminal.tsx](./RemoteTerminal.tsx), use the active MUI background, text, divider, primary and semantic status tokens for the frame, header, indicators and messages. Use theme spacing and shape rather than fixed styling.
   - Remove `TERMINAL_COLORS`, `TERMINAL_THEME` and obsolete colour types from [config/remoteTerminal.ts](../../config/remoteTerminal.ts) once their consumers are updated. Keep unrelated session constants and stage labels.
   - Add only the small component-local conversion needed to supply concrete resolved colours to xterm; do not pass unresolved CSS variables to its renderer.
   - Implementation detail: xterm retains its native magenta/cyan hues because the page palette has no equivalent hues. Other ANSI colours use theme tones; `minimumContrastRatio: 4.5` adjusts rendered foregrounds, including native hues, for readability without adding another palette.
   - Acceptance: light and dark terminal surfaces and controls use the same theme as the surrounding page, with no parallel palette.

2. **Align typography while retaining monospace for technical content.**
   - Use existing page typography variants for status, headings, help and success/error text. Keep monospace for the transcript, session ID and device code.
   - Derive xterm font family, font size and line height from `theme.typography.technicalBody`, replacing the hook's fixed 12px size. Convert relative CSS font sizes using the effective browser root size because xterm expects pixels.
   - Remove the redundant global `MuiTypography` root font override: it superseded the technical variants' monospace family with proportional sans-serif, making xterm reserve the widest character's width for every letter. Ordinary text still inherits the theme's sans-serif default.
   - Acceptance: transcript size matches the existing technical-body variant, including browser text scaling; ordinary controls no longer have terminal-specific typography overrides.

3. **Use standard page controls and stage presentation.**
   - Delete `darkBtnSx`. Use existing outlined MUI buttons for Copy and End session, and the contained primary variant for opening sign-in.
   - Simplify the stage label to ordinary theme-based text rather than a separately styled pill. Keep existing session visibility rules and copy feedback.
   - Implementation detail: [theme.ts](../../theme.ts) supplies a focus-visible outline scoped to terminal buttons, since MUI's reset suppresses the global outline.
   - Acceptance: button height, padding, hover, focus and disabled styling match the page without new variants or changed action behaviour.

4. **Synchronise the existing xterm instance with Light, Dark and System.**
   - Resolve the active scheme, including System and initialisation, instead of assuming non-dark means light.
   - Apply resolved background, foreground, cursor and selection colours, plus normal and bright ANSI colours derived from existing theme tokens. Preserve ANSI colour semantics and readable selected text.
   - Update options in place. Keep theme updates separate from terminal opening/addon setup; never dispatch another workflow, reconnect, clear the buffer or dispose the terminal solely because presentation changes.
   - Acceptance: explicit and system scheme changes update both shell and transcript; the terminal instance, session ID, connection and existing output survive.

5. **Finish theme-consistent feedback and sizing.**
   - Use existing success/error presentation and theme tokens for banners, preserving live-region roles and textual status so colour is not the only signal.
   - Refit after typography changes and container resizing, reusing FitAddon and the existing `resize` callback. Retain scrollback, transcript selection and the current viewport rather than introducing new terminal layout features.
   - Check keyboard focus, reduced-motion behaviour and readable scrollbars in both schemes.
   - Acceptance: no clipped output or overflowing controls at narrow widths or increased text size; geometry updates do not restart the session.

6. **Verify the real UI and lifecycle invariants.**
   - Add a few component-owned browser tests with a real xterm instance and a synthetic session/transcript; no live Azure or GitHub deployment is required.
   - Cover light, dark, System following both OS schemes, live theme changes, normal/bright ANSI output, selection, sign-in controls, success/error states and narrow layouts.
   - Assert the effective colours/font sizes, preserved terminal/session/transcript and updated geometry. Measure at least 4.5:1 contrast for normal text and 3:1 for meaningful UI indicators; visually inspect rendered output rather than relying only on DOM accessibility checks.
   - Run the existing API, reducer, hook and parser regressions, TypeScript and targeted ESLint. Update this review with verified results and remove resolved gaps.

## Separate follow-ups

These findings are not prerequisites for the formatting-only implementation and must not silently expand it:

- **Ownership:** Resolve explicit sharing/design approval and place the public contract, configuration, protocol implementation and component-specific tests under their approved owner. Do not relocate shared code or another component's tests as an incidental styling change.
- **Missing-URL error visibility:** AVD Gallery renders the hook's API-URL error even before xterm exists. Other consumers still need to render this and other terminal errors.
- **Clipboard failures:** `DeviceCodePanel` silently ignores unavailable/rejected clipboard writes, and its copy-feedback timer is not cleared on unmount. Provide explicit failure feedback and timer cleanup in a separately scoped change; preserve user-facing wording until approved.
- **Diagnostics:** Terminal errors now expose structured data, but session/API logs still lack the per-user-action correlation ID required by the design rules.

## Verification

**24 unit regressions pass across four files** using:

```powershell
pnpm exec vitest run --project unit corp-src\components\RemoteTerminal\test corp-src\components\baseGithubActions\test\GaStageRemoteTerminal.test.tsx corp-src\logic\test\remoteTerminal.test.ts
```

The obsolete independent-palette assertion was replaced by real-browser presentation coverage. **Four Chromium browser tests pass** using:

```powershell
pnpm exec vitest run --project web corp-src\components\RemoteTerminal\test\RemoteTerminal.browser.test.tsx
```

Run both commands from `zeninstallerPvt\ui`.

- Actual xterm instances and synthetic sessions are exercised with the browser runner UI both enabled and disabled.
- Light/dark checks measure foreground/selection text and all 16 rendered ANSI foregrounds at least 4.5:1, success/error Alert text at least 4.5:1, and meaningful connection-dot contrast at least 3:1.
- Terminal buttons match reference page buttons' computed fonts, dimensions, padding, radius, border and text colour. Keyboard navigation exposes a visible focus outline; reduced-motion emulation disables the connection pulse.
- A spacing regression verifies the actual monospace font and compares rendered cell width with a narrow glyph's measured font width. It fails with the former global Typography override and passes without it in both schemes.
- Native scrollbar colour schemes follow the page, overflow produces scrollback, and scrolling to the top works. Narrow-width checks prevent horizontal overflow; light/dark browser previews were visually inspected.
- OS scheme changes, explicit mode changes, root-font scaling and container-only resizing preserve the xterm element. Scheme changes preserve transcript, selection and session identity/status without calling start or stop.
- Type-check, targeted ESLint and frontend build pass.
- No live Azure deployment or authentication/clipboard interaction was performed. Platform-specific scrollbar appearance beyond Chromium remains a manual check. The ownership, missing-URL visibility, clipboard and diagnostics follow-ups remain unresolved; formatting approval does not make the component fully design-compliant.
