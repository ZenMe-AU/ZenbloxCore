# ProtoCard Ribbon Header Design

## Current ProtoCard Layout (BaseCard)

```
┌────────────────────────────────────────────────────────────────┐
│ ● ProtoCard                               [Open External Site] [⌄]│
├────────────────────────────────────────────────────────────────┤
│ The ProtoCard is a prototype card that shows how to implement  │
│ new cards. It shows the 3 states of App, baseCard and Card...  │
│                                                                │
│ [Prerequisites] [+/-]                                          │
│   Lifecycle: ready                                             │
│   Select cards to set them as prerequisites...                 │
│                                                                │
│ [Transition to any lifecycle]                                  │
│   [blocked] [loading] [ready] [action] [commit] ...            │
│                                                                │
│ [Results] [+/-]                                                │
│   Results will be shown here...                                │
└────────────────────────────────────────────────────────────────┘
```

---

## New ProtoCard with Ribbon Header (Local Implementation)

```
┌────────────────────────────────────────────────────────────────┐
│ ● ProtoCard   Ready  [⟳ Refresh] [↗ Open] [⋯ More]  [⌄]      │  ← Ribbon Header
├────────────────────────────────────────────────────────────────┤
│ The ProtoCard is a prototype card that shows how to implement  │
│ new cards. It shows the 3 states of App, baseCard and Card...  │
│                                                                │
│ [Prerequisites] [+/-]                                          │
│   Lifecycle: ready                                             │
│   Select cards to set them as prerequisites...                 │
│                                                                │
│ [Transition to any lifecycle]                                  │
│   [blocked] [loading] [ready] [action] [commit] ...            │
│                                                                │
│ [Results] [+/-]                                                │
│   Results will be shown here...                                │
└────────────────────────────────────────────────────────────────┘
```

---

## Design Details

### Header Row Components (Left to Right)

1. **Lifecycle Icon** (flex: 0)
   - `●` (complete, ready, etc.)
   - Sized and coloured by lifecycle

2. **Title** (flex: 0)
   - "ProtoCard"
   - Clickable area for expand/collapse

3. **Summary/Status** (flex: 1)
   - "Ready" (from lifecycle, or custom text)
   - Truncates if needed
   - Clickable area for expand/collapse

4. **Ribbon Buttons** (flex: 0)
   - `[⟳ Refresh]` — Re-run card logic, trigger dispatch
   - `[↗ Open]` — External link (from `action` prop or new button)
   - `[⋯ More]` — Future menu
   - Only visible buttons render
   - Stop click propagation, don't toggle expand

5. **Expand/Collapse Arrow** (flex: 0)
   - `[⌄]` when closed
   - `[⌃]` when open
   - Right-aligned
   - Clickable to toggle expand

### Click Behavior

- **Clicking title/summary area** → Toggle expand/collapse
- **Clicking any button** → Execute button action (stop propagation, don't toggle)
- **Clicking arrow** → Toggle expand/collapse

---

## Implementation Approach (Local to ProtoCard Only)

**No changes to BaseCard.** Instead:

1. Keep BaseCard as-is (unchanged)
2. In ProtoCard, replace the existing `CardContentMain` structure
3. Create a **local ribbon header component** inside ProtoCard (or ProtoCard folder)
4. Manually compose the header with:
   - Lifecycle icon, title, summary
   - Ribbon buttons array (Refresh, Open, More)
   - Expand/collapse logic
5. Render it above `CollapsiblePanel` sections

**File structure:**
```
ProtoCard/
  ProtoCard.tsx              (keep existing, add ribbon header locally)
  ProtoCardHeader.tsx        (new: local ribbon header component)
  useProtoCard.ts            (unchanged)
  stateMachine.ts            (unchanged)
  config.ts                  (unchanged)
  test/
    ProtoCard.test.tsx       (update selectors for new header)
    ...
```

---

## Why This Approach?

- **No BaseCard changes** = no risk to 20+ other cards
- **Prove the design on ProtoCard first** = test locally before scaling
- **Easy to extract to BaseCard later** = copy ProtoCardHeader → CardHeaderRibbon when ready
- **Card-specific logic stays local** = ProtoCard owns its ribbon buttons, no BaseCard configuration needed

---

## Next Steps (When Ready)

1. Implement `ProtoCardHeader.tsx` with ribbon layout
2. Update ProtoCard.tsx to use it and define ribbon buttons (Refresh, Open, More)
3. Test in browser (dark/light mode, expand/collapse, button clicks)
4. Update ProtoCard tests for new header
5. Once proven, extract to `CardHeaderRibbon` and integrate into BaseCard for all cards

---

## Ribbon Button Examples (For ProtoCard)

```typescript
const ribbonButtons: CardRibbonButton[] = [
  {
    id: "refresh",
    icon: <RefreshIcon />,
    label: "Refresh",
    onClick: () => dispatch({ type: "transition", lifecycle: baseCardContext.lifecycle }),
    disabled: false,
    ariaLabel: "Refresh card",
  },
  {
    id: "open",
    icon: <OpenInNewIcon />,
    label: "Open",
    onClick: () => window.open("http://localhost", "_blank"),
    disabled: false,
    ariaLabel: "Open external site",
  },
  {
    id: "more",
    icon: <MoreVertIcon />,
    label: "More",
    onClick: () => { /* future: show context menu */ },
    disabled: false,
    ariaLabel: "More options",
    visible: false, // Hidden for now
  },
];
```
