# BaseGithubActions Card Regions Analysis

## Card Design Rules - Standard Card Regions

Per `card_design_rules.md`, cards have these standard regions:

1. **Intro Section**: Card description; always visible even if card is blocked
2. **Card Info Panel**: Shows card ID and state machine visualization (optional, debuggable)
3. **Prerequisite Panel**: Shows card-level prerequisites that block the card; auto-expands when blocked/changed
4. **Action Content**: User-driven actions (buttons, form inputs); checks action-level permissions (not card-level)
5. **Results Panel**: Output from actions (logs, created resource IDs, error details); auto-opens on "commit"/"complete"/"error"

## ProtoCard Structure (Reference Implementation)

```tsx
function CardContentMain() {
  return (
    <>
      <Intro />                      // 1. Intro section
      <PrerequisitesPanel />         // 2. Prerequisites panel (card-level)
      <ActionContent />              // 3. Action content (triggers lifecycle transitions)
      <ResultsPanel />               // 4. Results panel (displays output)
    </>
  );
}
```

## BaseGithubActions Current Structure

✅ **PROPERLY ORGANIZED** - Already follows card design rules:

```tsx
<Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
  {cardInfo}                         // 0. Card info (new addition) - shows card ID, state diagram placeholder
  {renderOperationIntro()}           // 1. Intro section
  {renderPrerequisitesSection()}     // 2. Prerequisites panel (card-level)
  {renderPlanSection()}              // 3. Action content (plan trigger)
  {renderLastDeployment()}           // 4. Results panel (deployment output)
</Box>
```

## Region Mapping

| Region | Function | Lines | Purpose | Alignment |
|--------|----------|-------|---------|-----------|
| Card Info | cardInfo (inline) | 689-704 | Shows card ID, state diagram placeholder | ✅ Correct - debuggable info |
| Intro | renderOperationIntro() | 457-467 | Shows stage description, remote terminal | ✅ Correct - always visible |
| Prerequisites | renderPrerequisitesSection() | 470-520 | Shows blocked/changed prerequisites | ✅ Correct - card-level blockers |
| Action Content | renderPlanSection() | 619-648 | Shows plan output, deploy button | ✅ Correct - action triggers |
| Results Panel | renderLastDeployment() | 650-676 | Shows deployment status/logs | ✅ Correct - results display |

## Detailed Analysis per Region

### 1. Card Info Panel ✅
**Location:** Lines 689-704  
**Currently:** Inline conditional rendering  
**Rule Compliance:** ✅ COMPLIANT

Shows:
- Card ID (like BaseCard)
- Placeholder for state diagram (future feature)

Should be extracted into named function for consistency. Suggested:

```tsx
const renderCardInfo = () => showCardInfo ? (
  <>
    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.25 }}>
      Card ID: {card.cardId}
    </Typography>
    <Box sx={{ p: 2, border: "1px solid", borderColor: "divider", borderRadius: 1, bgcolor: "background.paper" }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        State diagram placeholder
      </Typography>
      <Typography variant="caption" color="text.disabled">
        Deployment state machine visualization coming soon
      </Typography>
    </Box>
  </>
) : null;
```

### 2. Intro Section ✅
**Location:** Lines 457-467  
**Function:** `renderOperationIntro()`  
**Rule Compliance:** ✅ COMPLIANT

Shows:
- Stage description (always visible, even if blocked)
- RemoteTerminal for direct terminal access
- Access warning (if checking or denied)

Properly follows pattern:
- Visible when card is collapsed or expanded
- Not gated by any prerequisites
- Clear description of what the card does

### 3. Prerequisites Panel ✅
**Location:** Lines 470-520  
**Function:** `renderPrerequisitesSection()`  
**Rule Compliance:** ✅ COMPLIANT with one enhancement

Shows:
- CollapsiblePanel with prerequisites
- Status icons (met/changed)
- Refresh button when prerequisites changed

Auto-expand Logic (lines 401-414):
- Tracks `prevPrerequisiteState` to detect changes
- Auto-expands when `prerequisites.blocked || prerequisites.changed.length > 0`
- Resets expansion state when prerequisites status changes
- ✅ Fully compliant with design rules

**Minor Enhancement Opportunity:**
- Currently shows prerequisites.changed in refresh button
- Could show a status line like ProtoCard: `role="status"` with "Prerequisites changed" message

### 4. Action Content ✅
**Location:** Lines 619-648  
**Function:** `renderPlanSection()`  
**Rule Compliance:** ✅ COMPLIANT

Shows:
- Plan output/logs
- Deploy button (with action-level permission check on `planAccess`)
- Plan status display

Properly checks action-level permissions:
- `disabled={!planAccess.allowed}` on deploy button
- Does NOT affect card lifecycle (card-level prerequisites do that)
- Shows warning if permissions are denied

### 5. Results Panel ✅
**Location:** Lines 650-676  
**Function:** `renderLastDeployment()`  
**Rule Compliance:** ✅ COMPLIANT

Shows:
- Last deployment status and timestamp
- Deployment logs on failure
- Link to GitHub workflow run
- Cancelled status message

Properly displays output:
- Only shows when deployment has occurred
- Does NOT affect card lifecycle
- Displays error details as results, not as blockers

## Implementation Status

✅ **COMPLETE**: BaseGithubActions regions are correctly structured per card design rules.

**All regions present:**
1. ✅ Intro: `renderOperationIntro()` - stage description, always visible
2. ✅ Card Info: `cardInfo` - card ID, debuggable state (new)
3. ✅ Prerequisites: `renderPrerequisitesSection()` - card-level blockers, auto-expand on blocked/changed
4. ✅ Action Content: `renderPlanSection()` - plan trigger, action-level permission checks
5. ✅ Results Panel: `renderLastDeployment()` - deployment output, displays results

**State Management:**
- ✅ `showCardInfo` - toggles card info visibility via context menu
- ✅ `prerequisitesOpen` - panel expansion state
- ✅ `planOutputOpen` - plan output visibility
- ✅ `prevPrerequisiteState` - tracks prerequisite changes for auto-expand

**Minor Suggested Enhancement:**

Extract inline `cardInfo` into named function `renderCardInfo()` for consistency with other regions:

```tsx
// Lines 689-704 currently inline, suggest:
const renderCardInfo = () => showCardInfo ? (
  // ... card info content ...
) : null;

// Then in render:
{renderCardInfo()}
{renderOperationIntro()}
{renderPrerequisitesSection()}
{renderPlanSection()}
{renderLastDeployment()}
```

This would make all 5 regions use consistent naming pattern.

## Conclusion

BaseGithubActions **correctly implements all card design regions** as specified in `card_design_rules.md` and demonstrated in ProtoCard. The only suggested improvement is extracting the inline `cardInfo` into a named function for consistency.
