# Access Denied State - Resolution Instructions Enhancement (Complete)

## Overview
Enhanced access denied warning messages across all cards to provide clear, actionable resolution instructions with navigable links for users when they encounter permission errors.

---

## Changes Made

### 1. AccessPassV2
**Files Modified**:
- `zeninstallerPvt/ui/corp-src/cards/AccessPassV2/AccessPassV2.tsx`
- `zeninstallerPvt/ui/corp-src/cards/AccessPassV2/test/useAccessPassV2.test.tsx`

**Changes**:
- **Added import for console URLs** (line 20): Now imports `getEntraGroupsUrl` and `getEntraPimUrl` for clickable links
- **Improved error messages with links** (lines 46-72):
  - Non-member: "Add the signed-in user to the PrivilegedAccounts group in Microsoft Entra ID, then retry."
  - External user: "Sign in with an internal tenant member account, not an external guest account."
  - Consent needed: Displays message with clickable links to:
    - **Microsoft Entra ID groups** → Opens `getEntraGroupsUrl()`
    - **Privileged Identity Management (PIM)** → Opens `getEntraPimUrl()`
- **Styled Grant Consent buttons as secondary** (lines 76, 95): Changed from `variant="outlined"` to `variant="text"` to make them less prominent
- **Fixed test assertion** (line 96): Updated test to expect "Access Pass" instead of "Access pass 2" (reflects title fix from previous work)

### 2. AzureAppRegistrationV2
**File**: `zeninstallerPvt/ui/corp-src/cards/AzureAppRegistrationV2/AzureAppRegistrationCardV2.tsx`

**Changes**:
- **Enhanced RBAC missing message** (line 144): Now includes "Assign the roles in Microsoft Entra ID or activate them in PIM, then re-run to grant the app these permissions."
- **Improved management access error message** (line 193): Specifies "You need Contributor or higher role on the selected subscription to create app registrations."

### 3. CoreInfraV2
**File**: `zeninstallerPvt/ui\corp-src\cards\CoreInfraV2\CoreInfraV2.tsx`

**Changes**:
- **Enhanced grants missing message** (line 103): Adds "Ensure you have Owner or User Access Administrator permissions on the subscription and tenant root management group."
- **Improved creation access error message** (line 111): Specifies "You need Owner or User Access Administrator role on the selected subscription and tenant root management group."

### 4. CreateAdminUsersV2
**File**: `zeninstallerPvt/ui/corp-src/cards/CreateAdminUsersV2/CreateAdminUsersV2.tsx`

**Changes**:
- **Enhanced access error message** (line 150): Now specifies "You need Global Administrator in Entra, and Owner or User Access Administrator on the subscription and tenant root management group."

---

## Key Features

### LinkableMessages
AccessPassV2 now includes **clickable links** in the consent-needed message:

```
Grant consent to verify your access. Assign the roles in Microsoft Entra ID or 
activate them in PIM, then try again.
```

Both "Microsoft Entra ID" and "PIM" are clickable links that open:
- **Microsoft Entra ID**: `getEntraGroupsUrl()` → Entra groups management console
- **PIM**: `getEntraPimUrl()` → Azure PIM activation console

### Message Pattern
Each access denied scenario now follows this pattern:

1. **Clear headline** ← What permission is missing
2. **Specific instructions** ← Exactly what the user should do (with links where applicable)
3. **Actionable buttons** ← Retry, Grant consent, or navigate to resources

### Button Styling
- **Primary actions** (contained): "Create", "Run", etc.
- **Secondary actions** (text/outlined): "Retry", "Grant consent", navigation links
- **Grant Consent** is now `variant="text"` for de-emphasis (recovery action, not primary)

---

## User Experience Impact

| Aspect | Before | After |
|--------|--------|-------|
| **Guidance** | Generic error messages | Specific resolution instructions |
| **Navigation** | Copy/paste URLs or manual search | Clickable links to relevant consoles |
| **Button prominence** | Grant consent treated as primary | Secondary styling indicates recovery action |
| **Consistency** | Varied messages per card | Unified pattern across all cards |

---

## Examples

### Before (AccessPassV2)
```
Could not verify user access. 
Graph unavailable — please retry or grant consent.

[Retry membership check] [Grant consent]
```

### After (AccessPassV2)
```
Could not verify user access
Grant consent to verify your access. Assign the roles in Microsoft Entra ID 
or activate them in PIM, then try again.

[Retry membership check] [Grant consent (text variant)]
```

### Before (AzureAppRegistrationV2)
```
Missing on the selected subscription: application.create — re-run to grant it.
```

### After (AzureAppRegistrationV2)
```
Missing on the selected subscription: application.create. 
Assign the roles in Microsoft Entra ID or activate them in PIM, 
then re-run to grant the app these permissions.
```

---

## Testing

✅ **All AccessPassV2 tests pass**: 30/30 tests passing
- State machine tests verify lifecycle handling
- Context tests confirm message generation
- Test assertion updated to reflect correct title ("Access Pass" not "Access pass 2")

✅ **No business logic changes**: Display-only updates
✅ **No breaking changes**: Existing functionality preserved
✅ **Button functionality unchanged**: Only visual styling updated

---

## Console URL References

The card now uses these console functions:

| URL Function | Opens | Use Case |
|---|---|---|
| `getEntraGroupsUrl()` | Microsoft Entra ID > Groups | Assign users to groups for access |
| `getEntraPimUrl()` | Azure Portal > Privileged Identity Management | Activate temporary role elevation |
| `getEntraUsersUrl()` | Microsoft Entra ID > Users | View and manage users |

---

## Files Changed Summary

```
D:\D\ZBCoreJake2\zeninstallerPvt\ui\corp-src\
├── cards/
│   ├── AccessPassV2/
│   │   ├── AccessPassV2.tsx                 (↑ imports, +links in messages, button styling)
│   │   └── test/useAccessPassV2.test.tsx    (↑ test assertion for title)
│   ├── AzureAppRegistrationV2/
│   │   └── AzureAppRegistrationCardV2.tsx   (↑ enhanced messages)
│   ├── CoreInfraV2/
│   │   └── CoreInfraV2.tsx                  (↑ enhanced messages)
│   └── CreateAdminUsersV2/
│       └── CreateAdminUsersV2.tsx           (↑ enhanced message)
```
