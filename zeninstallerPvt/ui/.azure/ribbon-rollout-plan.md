# Ribbon Design Rollout Plan

**Objective:** Migrate ProtoRibbon's new ribbon header design to the actual BaseCard and all 20+ cards that depend on it.

**Current State:** ProtoRibbon card successfully demonstrates:
- Ribbon header with title, summary, lifecycle status
- Error boundaries (BaseCardErrorBoundary)
- Secondary-styled medium buttons (Refresh, Open External Site)
- Accessibility improvements (aria attributes, no hardcoded contrast exceptions)
- Cleaner code organization (extracted RibbonHeader, RibbonButtonPanel functions)

---

## Phase 1: Integrate Ribbon into Core BaseCard

**Goal:** Merge ProtoRibbon's ribbon implementation into the actual BaseCard, maintaining backward compatibility.

### Phase 1.1: Copy Ribbon Implementation
- **Files:**
  - `zeninstallerPvt/ui/corp-src/cards/baseCard/BaseCard.tsx`
  - `zeninstallerPvt/ui/corp-src/cards/baseCard/CardInfo.tsx`
  
- **Tasks:**
  1. Copy `BaseCardErrorBoundary` class from ProtoRibbon/baseCard/BaseCard.tsx
  2. Copy `RibbonHeader()` function (with all theme colors and styling)
  3. Copy `RibbonButtonPanel()` function (wraps error boundary)
  4. Remove old ribbon header code if exists
  5. Verify all imports (theme, colors, icons, functions)

### Phase 1.2: Add ribbonButtonsPanel Prop
- **Task:** Add optional `ribbonButtonsPanel?: ReactNode` to BaseCard Props type
  - Default: empty fragment `<></>`
  - Existing cards without prop → no visual change
  - Cards opt-in by passing the prop

### Phase 1.3: Test Core BaseCard
- **Build:** Ensure TypeScript compilation succeeds
- **Smoke Test:** Load any existing card; ribbon should render (empty button panel is fine)
- **Verification:** No console errors; card expansion/collapse works

---

## Phase 2: Migrate Simple Cards (No Special Actions)

**Goal:** Update 15+ simple cards to use ribbonButtonsPanel pattern.

### Cards in This Category
*Straightforward migration—no complex action patterns:*

1. **RepoV2** — Add button to show repo info or refresh repo list
2. **AccessPassV2** — Add button to show pass details
3. **CreateAdminUsersV2** — Add button to show user template or refresh
4. **ProtoCard** — Add example buttons (similar to ProtoRibbon)
5. **AwsSsoV2** — Add button to show SSO config or refresh
6. **AzureSubscriptionV2** — Add button to show subscription details
7. **GithubLoginV2** — Add button to retry login
8. **AzureLoginV2** — Add button to retry login
9. **AwsSsoStackV2** — Add button to show stack status
10. **AvdGalleryV2** — Add button to refresh gallery
11. **AzureAppRegistrationV2** — Add button to show registration details
12. **ConditionalAccessV2** — Add button to show policy details
13. **DnsVerifyV2** — Add button to retry verification
14. **PawDeployV2** — Add button to show deployment status
15. **PawImageV2** — Add button to show image status
16. **CoreInfraV2** — Add button to show infrastructure details
17. **PrivateZeninstallerV2** — Add button to show installer status

### Per-Card Pattern
For each card, follow this pattern:

```tsx
// 1. Define button functions in the card file
function MyButton({ dispatch, appContext }: { dispatch?: any; appContext?: any }) {
  const shouldShow = /* card-specific visibility logic */;
  if (!shouldShow) return null;
  return (
    <Button variant="outlined" size="medium" /* ... */>
      {label}
    </Button>
  );
}

// 2. Pass to BaseCard
<BaseCard
  {...props}
  ribbonButtonsPanel={<MyButton dispatch={dispatch} appContext={appContext} />}
>
  {children}
</BaseCard>
```

### Migration Steps Per Card
1. Open card's main tsx file (e.g., RepoV2.tsx)
2. Add button function(s) after imports, before component definition
3. Import `borderHoverTint` from `../../config/styles` if needed
4. Add `ribbonButtonsPanel` prop to BaseCard call
5. Build & verify no TypeScript errors
6. Quick smoke test in browser

---

## Phase 2b: Remove action Prop from Cards (If Applicable)

**Goal:** Eliminate the deprecated `action` prop; move to ribbonButtonsPanel.

### Audit
- Search for `action={` in all card tsx files
- Expected result: **ProtoRibbon (already done)** and potentially a few others

### Per Card
- For each card using `action` prop:
  1. Convert action JSX to a button function in ribbonButtonsPanel
  2. Remove `action={...}` from BaseCard call
  3. Verify styling matches other ribbon buttons

---

## Phase 3: Handle BaseGitHubActions (Special Case)

**Goal:** Design and implement ribbon button pattern for BaseGitHubActions.

**Why Separate Phase:** BaseGitHubActions has unique requirements:
- Displays workflow status and logs
- Multiple action buttons (run workflow, cancel, retry)
- Complex action state management
- May need custom button patterns beyond simple examples

### Phase 3.1: Assess BaseGitHubActions
- **File:** `zeninstallerPvt/ui/corp-src/components/baseGithubActions/BaseGitHubActions.tsx`
- **Tasks:**
  1. Document current ribbon/button patterns
  2. Identify action buttons used (ViewLink, run workflow, cancel, etc.)
  3. Plan button function architecture
  4. Determine if custom button components are needed

### Phase 3.2: Implement Ribbon Buttons for BaseGitHubActions
- Create button functions for each action (run, cancel, retry, etc.)
- Each button owns its visibility logic based on workflow status
- Apply secondary outlined style + medium size
- Handle dispatch and state management

### Phase 3.3: Test BaseGitHubActions Integration
- Build & verify types
- Test workflow run trigger from ribbon
- Test cancel/retry actions
- Verify error handling

---

## Phase 4: Verification & Testing

**Goal:** Comprehensive testing across all cards and use cases.

### Build Verification
```bash
npm run build
```
- No TypeScript errors
- No console warnings
- Production bundle size stable

### Browser Smoke Tests
*For each major card category, test:*

1. **Card Rendering**
   - Ribbon displays correctly
   - Buttons appear in button panel
   - Expand/collapse works
   - Card content loads

2. **Button Functionality**
   - Buttons show/hide based on lifecycle state
   - Clicks trigger expected actions
   - Hover styling works
   - Keyboard focus visible

3. **Accessibility**
   - Screen reader announces state (expanded/collapsed)
   - Keyboard navigation works
   - WCAG contrast ratios pass
   - No contrast exception attributes

4. **Error Handling**
   - If ribbon errors occur → shows error message
   - Card content still accessible
   - No white screen of death

### Cards to Smoke Test (Representative Sample)
- RepoV2 (simple card)
- CreateAdminUsersV2 (action-heavy card)
- BaseGitHubActions integration (workflow-heavy)
- ProtoRibbon (reference implementation)

---

## Implementation Checklist

### Phase 1
- [ ] Copy BaseCardErrorBoundary to core BaseCard
- [ ] Copy RibbonHeader function to core BaseCard
- [ ] Copy RibbonButtonPanel function to core BaseCard
- [ ] Add ribbonButtonsPanel prop to Props type
- [ ] Update BaseCard function signature
- [ ] Remove old ribbon code (if any)
- [ ] Build passes
- [ ] Smoke test with existing card

### Phase 2
- [ ] RepoV2 updated
- [ ] AccessPassV2 updated
- [ ] CreateAdminUsersV2 updated
- [ ] ProtoCard updated
- [ ] (12 more simple cards)
- [ ] All builds pass
- [ ] action prop removed (if any usage found)

### Phase 2b
- [ ] Audit for `action={` usage
- [ ] Convert all to ribbonButtonsPanel
- [ ] All builds pass

### Phase 3
- [ ] BaseGitHubActions assessed
- [ ] Button functions designed
- [ ] BaseGitHubActions buttons implemented
- [ ] BaseGitHubActions builds & tested

### Phase 4
- [ ] Full build passes
- [ ] Smoke tests pass
- [ ] Accessibility verified
- [ ] Error boundary tested
- [ ] Documentation updated

---

## Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Breaking changes in BaseCard | All cards fail | Keep old props available during migration; test phase-by-phase |
| Performance regression | Slower card rendering | Monitor component counts; profile before/after |
| Accessibility regressions | WCAG violations | Run accessibility audits on 5–10 representative cards |
| BaseGitHubActions complexity | Missed requirements | Phase 3.1 thorough assessment before implementation |
| Missed cards in migration | Some cards without ribbon | Audit all files using BaseCard after phase 2 |

---

## Timeline Estimate

- **Phase 1:** 2–4 hours (integrate core ribbon, verify)
- **Phase 2:** 4–6 hours (20 cards × 10–15 min per card)
- **Phase 2b:** 1 hour (audit + conversions)
- **Phase 3:** 3–5 hours (assess + implement + test BaseGitHubActions)
- **Phase 4:** 2–3 hours (comprehensive testing + fixes)

**Total:** ~12–20 hours

---

## Success Criteria

✅ **Phase 1 Complete When:**
- Core BaseCard has ribbon implementation
- ribbonButtonsPanel prop works
- Existing cards still render without errors
- Build passes

✅ **Phase 2 Complete When:**
- All 17 simple cards migrated
- Each card has at least one example ribbon button
- All cards build & render correctly
- action prop usage eliminated

✅ **Phase 3 Complete When:**
- BaseGitHubActions buttons implemented
- Workflow actions (run, cancel) work from ribbon
- BaseGitHubActions builds & integrates

✅ **Phase 4 Complete When:**
- Full build passes
- 10 cards smoke-tested in browser
- Accessibility audit passes
- Error boundaries tested + working
- No console errors

---

## Post-Rollout

**After all phases complete:**
1. Remove ProtoRibbon card (reference implementation no longer needed)
2. Update documentation: `zeninstallerPvt/ui/corp-src/cards/card_design_rules.md`
   - Add ribbon button pattern example
   - Remove action prop guidance
3. Archive this plan to session-state/files/

**Next Improvements (future):**
- Ribbon button grouping (primary vs. secondary actions)
- Keyboard shortcuts for common actions
- Toast notifications for action feedback
- Ribbon collapse on small screens (responsive design)
