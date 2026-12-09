/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// The wanted policies and their drift. No React.

import type { EntraUser, GraphAuthMethod } from "../../api/azureGraph";
import type { ConditionalAccessGrant, ConditionalAccessPolicy, ConditionalAccessPolicyBody, EntraDevice } from "./api";
import { AzureHttpError } from "../../api/azureFetch";
import { AVD_APP_IDS, BREAK_GLASS_GROUP, PHISHING_RESISTANT_STRENGTH_ID, POLICIES, POLICY_KEYS, PRIVILEGED_GROUP, type PolicyKey } from "./config";

// What Entra holds for the policies.
export type Directory = {
  groupId: string | null; // PrivilegedAccounts.
  breakGlassGroupId: string | null; // BreakGlassUsers.
  breakGlassUserIds: string[]; // Its members.
  names: Record<string, string>; // The excluded groups and accounts, by id.
  groupMembers: Record<string, EntraUser[]>; // The excluded groups' members.
  policies: ConditionalAccessPolicy[];
  devices: EntraDevice[]; // Every device in Entra, to pick from.
  pawDeviceName: string; // The name the PAW joined Entra under.
};

export type PolicyInput = {
  groupId: string;
  breakGlassGroupId: string; // Excluded from the two PAW sign-in policies.
  breakGlassUserIds: readonly string[]; // Also excluded from the block individually.
  deviceIds: readonly string[]; // The devices the block lets through.
};

// excluded is what the policy excludes, or will once created.
export type PolicyStatus = { key: PolicyKey; policy: ConditionalAccessPolicy | null; drift: string[]; excluded: { groups: string[]; users: string[] } };

// The newest enabled device is the PAW.
export function currentPawDevice({ devices, pawDeviceName }: Pick<Directory, "devices" | "pawDeviceName">): EntraDevice | null {
  const enabled = devices.filter((device) => device.accountEnabled && device.displayName.toLowerCase() === pawDeviceName.toLowerCase());
  return enabled.sort((left, right) => (right.registrationDateTime ?? "").localeCompare(left.registrationDateTime ?? ""))[0] ?? null;
}

// Why the policies can't be written yet.
export function directoryProblem(directory: Directory): string | null {
  const missing = [!directory.groupId && PRIVILEGED_GROUP, !directory.breakGlassGroupId && BREAK_GLASS_GROUP].filter(Boolean);
  if (!missing.length) return null;
  return missing.length > 1
    ? `The ${missing.join(" and ")} groups aren't in Entra yet. Create them on the Create admin users card first.`
    : `The ${missing[0]} group isn't in Entra yet. Create it on the Create admin users card first.`;
}

// listGroupUsers falls back to the UPN.
export const accountLabel = ({ displayName, userPrincipalName }: Pick<EntraUser, "displayName" | "userPrincipalName">) =>
  displayName && displayName !== userPrincipalName ? `${displayName} (${userPrincipalName})` : userPrincipalName;

export const findPolicy = (policies: readonly ConditionalAccessPolicy[], key: PolicyKey) =>
  policies.find((candidate) => candidate.displayName.toLowerCase() === POLICIES[key].name.toLowerCase()) ?? null;

// The portal writes -eq or -in.
const deviceIdsIn = (rule: string) => rule.match(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi) ?? [];

// The devices the existing block lets through.
export function policyDeviceIds({ policies }: Pick<Directory, "policies">): string[] | null {
  const filter = findPolicy(policies, "blockOutsidePaw")?.conditions.devices?.deviceFilter;
  const deviceIds = filter?.mode === "exclude" ? deviceIdsIn(filter.rule) : [];
  return deviceIds.length ? deviceIds : null;
}

// Picks, else the policy's, else the PAW's.
export function policyInput(directory: Directory, pickedDeviceIds: readonly string[] | null): PolicyInput {
  const pawDevice = currentPawDevice(directory);
  return {
    groupId: directory.groupId ?? "",
    breakGlassGroupId: directory.breakGlassGroupId ?? "",
    breakGlassUserIds: directory.breakGlassUserIds,
    deviceIds: pickedDeviceIds ?? policyDeviceIds(directory) ?? (pawDevice ? [pawDevice.deviceId] : []),
  };
}

const deviceRule = (deviceIds: readonly string[]) =>
  deviceIds.length === 1 ? `device.deviceId -eq "${deviceIds[0]}"` : `device.deviceId -in [${deviceIds.map((id) => `"${id}"`).join(", ")}]`;

const BLOCK: ConditionalAccessGrant = { operator: "OR", builtInControls: ["block"] };

// Always report-only; enabling is done in Entra.
export function desiredPolicy(key: PolicyKey, { groupId, breakGlassGroupId, breakGlassUserIds, deviceIds }: PolicyInput): ConditionalAccessPolicyBody {
  const base = { displayName: POLICIES[key].name, state: "enabledForReportingButNotEnforced" as const };
  const excludeGroups = [breakGlassGroupId];
  switch (key) {
    case "blockLegacyAuthAllUsers":
    case "blockLegacyAuth":
      return {
        ...base,
        conditions: {
          clientAppTypes: ["exchangeActiveSync", "other"],
          applications: { includeApplications: ["All"] },
          // Legacy authentication excludes no emergency account.
          users: key === "blockLegacyAuth" ? { includeGroups: [groupId] } : { includeUsers: ["All"] },
        },
        grantControls: BLOCK,
      };
    case "phishingResistantMfa":
      return {
        ...base,
        conditions: { clientAppTypes: ["all"], applications: { includeApplications: [...AVD_APP_IDS] }, users: { includeGroups: [groupId], excludeGroups } },
        grantControls: { operator: "OR", builtInControls: [], authenticationStrength: { id: PHISHING_RESISTANT_STRENGTH_ID } },
      };
    case "blockOutsidePaw":
      return {
        ...base,
        conditions: {
          clientAppTypes: ["all"],
          applications: { includeApplications: ["All"], excludeApplications: [...AVD_APP_IDS] },
          users: { includeGroups: [groupId], excludeGroups, excludeUsers: [...breakGlassUserIds] },
          // No device let through blocks every device.
          ...(deviceIds.length ? { devices: { deviceFilter: { mode: "exclude" as const, rule: deviceRule(deviceIds) } } } : {}),
        },
        grantControls: BLOCK,
      };
  }
}

const sameSet = (found: readonly string[] | null | undefined, wanted: readonly string[]) => {
  const values = new Set((found ?? []).map((value) => value.toLowerCase()));
  return values.size === wanted.length && wanted.every((value) => values.has(value.toLowerCase()));
};
// The portal saves "all" as four types.
const EVERY_CLIENT_APP = ["browser", "mobileAppsAndDesktopClients", "exchangeActiveSync", "other"];
const clientApps = (types: readonly string[]) => (types.includes("all") ? EVERY_CLIENT_APP : types);

// How an Entra policy differs from the wanted.
export function policyDrift(key: PolicyKey, existing: ConditionalAccessPolicy, input: PolicyInput): string[] {
  const wanted = desiredPolicy(key, input);
  const { users, applications, clientAppTypes, devices } = existing.conditions;
  const drift: string[] = [];
  if (!sameSet(users.includeUsers, wanted.conditions.users.includeUsers ?? []) || !sameSet(users.includeGroups, wanted.conditions.users.includeGroups ?? [])) {
    drift.push("It applies to different users.");
  }
  if (key === "blockLegacyAuth" && users.excludeUsers?.length) drift.push("It excludes accounts.");
  if (wanted.conditions.users.excludeGroups?.some((wantedId) => !users.excludeGroups?.includes(wantedId))) drift.push(`It doesn't exclude the ${BREAK_GLASS_GROUP} group.`);
  if (wanted.conditions.users.excludeUsers?.some((wantedId) => !users.excludeUsers?.includes(wantedId))) drift.push(`It doesn't exclude every ${BREAK_GLASS_GROUP} member.`);
  if (!sameSet(applications.includeApplications, wanted.conditions.applications.includeApplications)
    || !sameSet(applications.excludeApplications, wanted.conditions.applications.excludeApplications ?? [])) {
    drift.push("It applies to different apps.");
  }
  if (!sameSet(clientApps(clientAppTypes), clientApps(wanted.conditions.clientAppTypes))) drift.push("It applies to different client apps.");
  if (!sameSet(existing.grantControls?.builtInControls, wanted.grantControls.builtInControls)
    || (existing.grantControls?.authenticationStrength?.id ?? null) !== (wanted.grantControls.authenticationStrength?.id ?? null)) {
    drift.push("It grants access differently.");
  }
  if (key === "blockOutsidePaw" && input.deviceIds.length) {
    const filter = devices?.deviceFilter;
    if (!filter || filter.mode !== "exclude" || !sameSet(deviceIdsIn(filter.rule), input.deviceIds)) drift.push("It doesn't allow exactly the selected devices.");
  }
  return drift;
}

// The conditions to send for a drifted policy.
export function policyPatch(key: PolicyKey, existing: ConditionalAccessPolicy, input: PolicyInput): Pick<ConditionalAccessPolicyBody, "conditions" | "grantControls"> {
  const wanted = desiredPolicy(key, input);
  return {
    conditions: {
      ...existing.conditions,
      ...wanted.conditions,
      users: {
        ...existing.conditions.users,
        includeUsers: wanted.conditions.users.includeUsers ?? [],
        includeGroups: wanted.conditions.users.includeGroups ?? [],
        excludeUsers: key === "blockLegacyAuth" ? [] : [...new Set([...(existing.conditions.users.excludeUsers ?? []), ...(wanted.conditions.users.excludeUsers ?? [])])],
        excludeGroups: [...new Set([...(existing.conditions.users.excludeGroups ?? []), ...(wanted.conditions.users.excludeGroups ?? [])])],
      },
    },
    grantControls: wanted.grantControls,
  };
}

export function policyStatuses(policies: readonly ConditionalAccessPolicy[], input: PolicyInput): PolicyStatus[] {
  return POLICY_KEYS.map((key) => {
    const policy = findPolicy(policies, key);
    const { excludeGroups = [], excludeUsers = [] } = (policy ?? desiredPolicy(key, input)).conditions.users;
    return { key, policy, drift: policy ? policyDrift(key, policy, input) : [], excluded: { groups: excludeGroups, users: excludeUsers } };
  });
}

export const needsWrite = (status: PolicyStatus) => !status.policy || status.drift.length > 0;

const PHISHING_RESISTANT_METHODS = ["fido2AuthenticationMethod", "windowsHelloForBusinessAuthenticationMethod", "platformCredentialAuthenticationMethod"];
export const hasPhishingResistantMethod = (methods: readonly GraphAuthMethod[]) =>
  methods.some((method) => PHISHING_RESISTANT_METHODS.some((type) => method["@odata.type"]?.endsWith(type)));

// The shown message; the error goes to console.
export function errorText(error: unknown): string {
  console.error("[Conditional Access policies]", error);
  if (error instanceof AzureHttpError && error.status === 403) {
    return "Entra denied this. It needs a role that can manage Conditional Access policies, such as Conditional Access Administrator. Activate or request it, then try again.";
  }
  return error instanceof Error ? error.message : String(error);
}
