/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ArmRole, CardResourceAccessRequest } from "../../types";
import type { EntraLicence } from "../../api/azureGraph";
import { resourceGroupScope } from "../../api/azureArm";
import { AUTH_METHODS_POLICY_SCOPES, GROUPS_SCOPES, ORGANIZATION_SCOPES, ROLE_MANAGEMENT_SCOPES, USER_SCOPES, readWrite } from "../../config/azureConfig";

export const ADMIN_USERS_SCOPES = [...GROUPS_SCOPES, ...USER_SCOPES, ...ROLE_MANAGEMENT_SCOPES, ...ORGANIZATION_SCOPES, ...AUTH_METHODS_POLICY_SCOPES] as const; // The last turns on passkeys (FIDO2).

// Azure permissions to assign Owner to the admin groups on the subscription and the tenant root management group.
const ROLE_ASSIGNMENTS = readWrite("Microsoft.Authorization/roleAssignments");
// With PIM the root Owner role is made eligible instead of assigned; Reader is still assigned.
const ROLE_ELIGIBILITY = ["Microsoft.Authorization/roleEligibilitySchedules/read", "Microsoft.Authorization/roleEligibilityScheduleRequests/write"];

const RESOURCE_PROVIDERS: readonly string[] = [];
const APP_CONSENT: readonly string[] = ADMIN_USERS_SCOPES;
const armRoles = (usePim: boolean): readonly ArmRole[] => [
  {
    scope: "subscription",
    actions: ROLE_ASSIGNMENTS,
  },
  {
    scope: "tenant",
    actions: usePim ? [...ROLE_ASSIGNMENTS, ...ROLE_ELIGIBILITY] : ROLE_ASSIGNMENTS,
  },
];
const ENTRA_ROLES: readonly string[] = [];

export const createAdminUsersAccess = (usePim: boolean): CardResourceAccessRequest => ({
  resourceProviders: RESOURCE_PROVIDERS,
  appConsent: APP_CONSENT,
  armRoles: armRoles(usePim),
  entraRoles: ENTRA_ROLES,
});

export const TF_STATE_ROLE = "Storage Blob Data Contributor";
export type TfState = { resourceGroup: string; storageAccount: string };
export const tfStateScope = (subscriptionId: string, { resourceGroup, storageAccount }: TfState) =>
  `${resourceGroupScope(subscriptionId, resourceGroup)}/providers/Microsoft.Storage/storageAccounts/${storageAccount}`;

// pim: made eligible instead of assigned when PIM is on. Without it a role stays active, so cards can still read after an activation ends.
export type GroupRole = ({ directoryRole: "Global Administrator" | "Global Reader" } | { azureRole: "Owner" | "Reader"; scope: "root" | "subscription" } | { azureRole: typeof TF_STATE_ROLE; scope: "tfState" }) & { pim?: true };

export type AdminGroup = {
  name: string;
  description: string;
  memberOf: readonly string[]; // Parent groups.
  roleAssignable?: boolean; // Fixed at creation, and needed to hold a directory role.
  roles: readonly GroupRole[];
};

export const PRIVILEGED_GROUP = "PrivilegedAccounts" as const;
export const BREAK_GLASS_GROUP = "BreakGlassUsers" as const;

type AdminGroupsArray = readonly AdminGroup[];

// Kept literal so the names can be read off it.
const GROUPS = [
  { name: "PrivilegedAccountApproved", description: "This group indicates that user has been approved to have a privileged account. This approval will be renewed during access review sessions that are run every 6 months.", memberOf: [], roles: [] },
  {
    name: PRIVILEGED_GROUP,
    description: "All enabled privileged accounts",
    memberOf: [],
    roleAssignable: true,
    roles: [
      { directoryRole: "Global Administrator", pim: true },
      { azureRole: "Owner", scope: "root", pim: true },
      { directoryRole: "Global Reader" },
      { azureRole: "Reader", scope: "root" },
      { azureRole: TF_STATE_ROLE, scope: "tfState" },
    ],
  },
  {
    name: "ResourceGroupDeployer",
    description:
      "This group should be assigned as owner of the subscription and should be added as member of all administration groups that are required to deploy resources in the environment",
    memberOf: [],
    // TODO: Confirm whether this Owner should also be eligible through PIM (pim: true).
    roles: [{ azureRole: "Owner", scope: "subscription" }],
  },
  { name: BREAK_GLASS_GROUP, description: "Emergency access (break glass) accounts", memberOf: [], roles: [] },
] as const satisfies AdminGroupsArray;

export const ADMIN_GROUPS: AdminGroupsArray = GROUPS;
export type AdminGroupName = (typeof GROUPS)[number]["name"];

export const USER_ACCOUNT_GROUPS = ["PrivilegedAccountApproved"] as const;
export const PRIVILEGED_ACCOUNT_GROUPS = [PRIVILEGED_GROUP] as const;

export function roleLabel(role: GroupRole): string {
  if ("directoryRole" in role) return role.directoryRole;
  return `${role.azureRole} on the ${{ root: "tenant root management group", subscription: "subscription", tfState: "Terraform state storage" }[role.scope]}`;
}

// Who holds the groups' directory roles: each member account, or the group itself (role-assignable, so P1).
export type RoleTarget = "users" | "group";
export type LicenceState = EntraLicence | "unknown" | null; // Null while checking; "unknown" when it couldn't be read.

// deployPaw reads this variable too.
export const PIM_VARIABLE = "TF_VAR_ENABLE_PIM";

export const PIM_OPTION = {
  label: "Require PIM for all privileged accounts",
  description: "When assigning roles, set them as PIM Eligible instead of active. User must activate their roles when needed, with a reason and a time limit.",
  needs: "p2" as EntraLicence,
};

export const LICENCE_LABEL: Record<EntraLicence, string> = { none: "No Entra ID licence available", p1: "Entra ID P1 license available", p2: "Entra ID P2 license available" };
const LICENCE_RANK: Record<EntraLicence, number> = { none: 0, p1: 1, p2: 2 };

// Nothing is allowed until the licence is read.
export function licenceAllows(needs: EntraLicence, licence: LicenceState): boolean {
  return licence !== null && licence !== "unknown" && LICENCE_RANK[licence] >= LICENCE_RANK[needs];
}

// The target only changes directory roles; PIM changes the roles marked pim.
export function groupRoleLabel(role: GroupRole, target: RoleTarget, pim: boolean): string {
  const label = roleLabel(role);
  const notes = [target === "users" && "directoryRole" in role && "on each member account", pim && (role.pim ? "eligible through PIM" : "always active")].filter(Boolean);
  return notes.length ? `${label} (${notes.join(", ")})` : label;
}
