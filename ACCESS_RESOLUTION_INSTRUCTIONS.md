# Access Denied State - Resolution Instructions Enhancement

## Overview
Enhanced access denied warning messages across all cards to provide clear, actionable resolution instructions for users when they encounter permission errors.

## Changes Made

### 1. AccessPassV2
**File**: `zeninstallerPvt/ui/corp-src/cards/AccessPassV2/AccessPassV2.tsx`

**Changes**:
- **Improved error messages** (lines 45-53): Added specific resolution instructions for each access denied scenario:
  - Non-member: "Add the signed-in user to the PrivilegedAccounts group in Microsoft Entra ID, then retry."
  - External user: "Sign in with an internal tenant member account, not an external guest account."
  - Consent needed: "Grant consent to verify your access."
- **Styled Grant Consent button as secondary** (lines 68, 88): Changed from `variant="outlined"` to `variant="text"` to make it less prominent than the primary action buttons

### 2. AzureAppRegistrationV2
**File**: `zeninstallerPvt/ui/corp-src/cards/AzureAppRegistrationV2/AzureAppRegistrationCardV2.tsx`

**Changes**:
- **Enhanced RBAC missing message** (line 144): Added instructions "Assign the roles in Microsoft Entra ID or activate them in PIM, then re-run to grant the app these permissions."
- **Improved management access error message** (line 193): Added specific role requirement "You need Contributor or higher role on the selected subscription to create app registrations."

### 3. CoreInfraV2
**File**: `zeninstallerPvt/ui/corp-src/cards/CoreInfraV2/CoreInfraV2.tsx`

**Changes**:
- **Enhanced grants missing message** (line 103): Added requirement details "Ensure you have Owner or User Access Administrator permissions on the subscription and tenant root management group."
- **Improved creation access error message** (line 111): Added specific role requirement "You need Owner or User Access Administrator role on the selected subscription and tenant root management group."

### 4. CreateAdminUsersV2
**File**: `zeninstallerPvt/ui/corp-src/cards/CreateAdminUsersV2/CreateAdminUsersV2.tsx`

**Changes**:
- **Enhanced access error message** (line 150): Added specific role requirements "You need Global Administrator in Entra, and Owner or User Access Administrator on the subscription and tenant root management group."

## Pattern Applied
Each access denied message now follows this pattern:
1. **Clear headline**: What permission is needed
2. **Specific instructions**: Exactly what the user should do
3. **Actionable next steps**: Buttons to retry, grant consent, or navigate to relevant Azure resources

## Examples

### Before (AccessPassV2)
```
Could not verify user access. <error message>
[Retry membership check] [Grant consent]
```

### After (AccessPassV2)
```
Could not verify user access
Add the signed-in user to the PrivilegedAccounts group in Microsoft Entra ID, then retry.
[Retry membership check] [Grant consent]
```

### Before (AzureAppRegistrationV2)
```
Missing on the selected subscription: application.create — re-run to grant it.
```

### After (AzureAppRegistrationV2)
```
Missing on the selected subscription: application.create. Assign the roles in Microsoft Entra ID or activate them in PIM, then re-run to grant the app these permissions.
```

## User Experience Impact
- **Clearer guidance**: Users immediately understand what permission is missing
- **Faster resolution**: Specific instructions enable users to fix issues without trial-and-error
- **Consistent messaging**: All cards follow the same pattern for similar permission issues
- **Secondary button styling**: Grant consent buttons are now less prominent since they're recovery actions, not primary actions

## Testing Notes
- All changes are display-only (message content updates)
- No business logic changes
- Existing button functionality and state handling remain unchanged
- CSS styling for warning messages already supports the full content
- Pre-existing TypeScript configuration issues unrelated to these changes
