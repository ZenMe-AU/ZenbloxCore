# Ribbon-Style Card Header Implementation Plan

**Goal:** Replace the current single-line BaseCard header with an Office ribbon-style header that:
- Has a main title/status row (clickable to expand/collapse)
- Has an optional ribbon toolbar row below with icon buttons
- Buttons show/hide dynamically based on card state
- Supports future extensibility across all cards

**Test Card:** ProtoCard (simple, no existing refresh button complications)

---

## Phase 1: Create Ribbon Header Component

### 1a. Create `CardHeaderRibbon.tsx`

**Location:** `zeninstallerPvt/ui/corp-src/components/baseCard/CardHeaderRibbon.tsx`

**Purpose:** A single-row header with title area on the left and icon buttons on the right.

**Structure:**
```tsx
type CardHeaderRibbonProps = {
  // Header line: title, status
  title: string;
  summary?: string;
  lifecycle: Lifecycle;
  isExpanded: boolean;
  onToggle: () => void;
  
  // Icon buttons in the ribbon (right side, before expand arrow)
  ribbonButtons?: CardRibbonButton[];
  
  // For accessibility
  titleId: string;
  contentId: string;
  descriptionId?: string;
  cardId: string;
  
  // Right-click menu items (future)
  contextMenuItems?: { label: string; onClick: () => void }[];
};

type CardRibbonButton = {
  id: string;
  icon: ReactNode;
  label: string; // Text label displayed with icon
  onClick: () => void;
  disabled?: boolean;
  tooltip?: string;
  visible?: boolean; // If false, button not rendered. Default: true.
  ariaLabel?: string;
};
```

**Layout (single row):**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ ● Title  Summary text...     [⟳ Refresh] [↗ Open] [⋯ More]   [⌄]        │
└──────────────────────────────────────────────────────────────────────────┘
```

**Components (left to right):**
1. **Title area** (flex: 1, min-width: 0):
   - Lifecycle icon + Title + Summary (all inline, truncate summary)
   - Clickable to toggle expand/collapse (except on buttons/links)
   
2. **Ribbon buttons** (flex: 0, display: flex, gap):
   - Icon + text buttons (like Outlook ribbon): [⟳ Refresh], [↗ Open], [⋯ More]
   - Only visible buttons are rendered
   - `ariaLabel` for screen readers
   
3. **Expand/Collapse arrow** (flex: 0):
   - `[⌄]` when closed, `[⌃]` when open
   - Right-aligned
  
**Click handling:**
- Clicking the title area (outside buttons) calls `onToggle()`
- Button clicks stop propagation and call their `onClick` handler
- Right-click on title area triggers optional context menu

---

### 1b. Card Header Ribbon Styling

**Location:** Add to `theme.ts` and `CardHeaderRibbon.tsx` sx props

**Design:**
- Header line: same as current BaseCard header (border-bottom, padding, colors by lifecycle)
- Ribbon row: lighter background (use `background.default`), thin border-bottom
- Buttons: use the standard MUI Button (secondary color for neutral actions)
- Separators: `divider` colour, thin vertical line

---

## Phase 2: Update BaseCard to Use Ribbon

### 2a. Modify `BaseCard.tsx`

**Changes:**
1. Import `CardHeaderRibbon`
2. Keep `action` prop (now merged into the ribbon as buttons)
3. Add new prop: `ribbonButtons?: CardRibbonButton[]`
4. Replace the existing header JSX with `<CardHeaderRibbon />`
5. Remove the `ButtonBase` and inline styling for the title row
6. Keep the content collapse behaviour

**New BaseCard Props:**
```tsx
type Props<StateId extends string> = {
  // ... existing props ...
  action?: ReactNode; // unchanged: external action shown in header as button
  ribbonButtons?: CardRibbonButton[]; // new: icon buttons for the ribbon
};
```

**Migration path for existing `action` prop:**
- The old `action` prop was a `ReactNode` (typically `<ViewLink />`)
- For now, keep it as-is; each card can decide to convert it to a `ribbonButtons` entry
- Example: `<ViewLink href="..." label="Open Entra" />` becomes a ribbon button with an external-link icon
- Future: deprecate `action` prop in favour of `ribbonButtons` once all cards migrate

---

## Phase 3: ProtoCard Test Implementation

### 3a. Add a Refresh Button to ProtoCard

**Goal:** Test the ribbon with a simple Refresh button.

**Changes to `ProtoCard.tsx`:**
1. Import `newProtoCardId()` (or similar) for correlation ID
2. In `CardEntrypoint`, compute `ribbonButtons`:
   ```tsx
   const ribbonButtons: CardRibbonButton[] = [
     {
       id: "refresh",
       icon: <RefreshIcon />,
       label: "Refresh",
       onClick: () => {
         // Trigger a refresh: dispatch with new correlation ID
         dispatch({ type: "refresh" });
       },
       disabled: cardHook.baseCardContext.lifecycle === "loading",
       ariaLabel: "Refresh card checks",
     },
   ];
   ```
3. Pass to BaseCard: `ribbonButtons={ribbonButtons}`
4. Update `useProtoCard` to handle a "refresh" action type

### 3b. Update ProtoCard Tests

**Files:** `ProtoCard.test.tsx`, `protoCardPrerequisiteSelect.test.tsx`, `protoCardResults.browser.test.tsx`

**Changes:**
- Existing selectors `getByRole("button", { name: "Title" })` may need adjustment if title is no longer a button
- Ribbon buttons have distinct labels (e.g., "Refresh", not the card title)
- Right-click on header area should not break any tests
- Verify expand/collapse still works by clicking title area or expand icon

---

## Phase 4: Access Pass V2 Adoption

### 4a. Remove Local Refresh Button

**Changes to `AccessPassV2.tsx`:**
1. Remove the ButtonBase header with the Refresh button inside the User accounts section
2. Convert the "User accounts" section header to a full `CollapsiblePanel` (like Prerequisites/Results)
3. Compute `ribbonButtons` with a Refresh button for the card header
4. Remove the RefreshButton import from SetAccessPass.tsx (move to card-level)
5. Pass `ribbonButtons` to BaseCard

### 4b. Update Tests

- Adjust selectors for the new ribbon layout
- Verify Refresh button is in the header (via `getByRole("button", { name: "Refresh" })`)
- Verify "User accounts" panel opens/closes with CollapsiblePanel toggle
- Remove tests that check for refresh button inside SetAccessPass (now it's in the header)

---

## Phase 5: Generalize the Pattern

### 5a. Create a Hooks Pattern for Button Definitions

**Location:** `zeninstallerPvt/ui/corp-src/components/baseCard/useCardRibbonButtons.ts` (optional)

**Purpose:** Encapsulate button logic so each card doesn't duplicate it.

**Example:**
```tsx
// In AccessPassV2.tsx or useAccessPassV2.ts
export function useAccessPassRibbonButtons(
  refreshing: boolean,
  disabled: boolean,
  onRefresh: (id: string) => void,
): CardRibbonButton[] {
  return [
    {
      id: "refresh",
      icon: <RefreshIcon />,
      label: "Refresh",
      onClick: () => onRefresh(newCorrelationId()),
      disabled: refreshing || disabled,
      visible: !disabled, // Hide when card is complete
    },
    // Add more buttons here as needed
  ];
}
```

### 5b. Document the Pattern in `card_design_rules.md`

**New section:** "Ribbon Header Buttons"
- Each card can pass `ribbonButtons` to BaseCard
- Buttons are defined per-card; the card decides visibility and onClick
- One common button: Refresh (re-runs all card checks)
- Other buttons examples: Save, Deploy, Approve, etc.

---

## Implementation Checklist

- [ ] **Phase 1a:** Create `CardHeaderRibbon.tsx` with layout and props
- [ ] **Phase 1b:** Style ribbon in `theme.ts` and component
- [ ] **Phase 2a:** Update `BaseCard.tsx` to render ribbon
- [ ] **Phase 3a:** Add Refresh button to ProtoCard
- [ ] **Phase 3b:** Update ProtoCard tests
- [ ] Run ProtoCard unit tests: `npx vitest run ProtoCard`
- [ ] Run ProtoCard browser tests (if any)
- [ ] **Phase 4a:** Adapt AccessPassV2 to use ribbon
- [ ] **Phase 4b:** Update AccessPassV2 tests
- [ ] Run AccessPassV2 tests: `npx vitest run AccessPassV2`
- [ ] Visual inspection in browser (dark and light modes)
- [ ] **Phase 5a:** (Optional) Create `useCardRibbonButtons` hook
- [ ] **Phase 5b:** Document in `card_design_rules.md`
- [ ] Update other cards (RepoV2, AzureLoginV2, etc.) gradually

---

## Design Decisions

| Decision | Rationale |
|---|---|
| **Single-row header with inline buttons** | Compact, familiar from Outlook ribbon. Icon + text buttons are more discoverable than icon-only. |
| **Buttons are icon + text** | Follows Outlook ribbon pattern: clear, discoverable, accessible. No tooltip hunting. |
| **Buttons are card-defined** | Each card knows its own state and what actions make sense; no BaseCard configuration bloat. |
| **One click-rule: title area toggles expand** | Clicking title/summary opens/closes card; clicking buttons executes their action. No ambiguity. |
| **Buttons use `visible` flag** | Simpler than conditional rendering in every card; card owner controls what to show. |
| **External `action` prop stays for now** | Gradual migration path; cards can keep using `action` or switch to `ribbonButtons` incrementally. |

---

## Deferred (Future Phases)

- Right-click context menu (more options, card info, troubleshoot)
- Drag-to-reorder cards
- Card pinning (hide when complete)
- Keyboard shortcuts for ribbon buttons (e.g., Shift+R for Refresh)
- Convert `action` prop entirely to `ribbonButtons` (once all cards are migrated)
- Icon button grouping with visual dividers (e.g. Refresh | External links | More)
