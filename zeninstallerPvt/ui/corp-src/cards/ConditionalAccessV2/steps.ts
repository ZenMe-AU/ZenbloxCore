/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// The reads and the run. No React.

import { getGroupByName, listGroupUsers, listUserAuthenticationMethods, type EntraUser } from "../../api/azureGraph";
import type { ProvisionModule, ProvisionTaskDef } from "../../logic/provisioning";
import type { AzureAccount } from "../../types";
import { createConditionalAccessPolicy, getDirectoryNames, listConditionalAccessPolicies, listDevices, updateConditionalAccessPolicy } from "./api";
import { BREAK_GLASS_GROUP, POLICIES, POLICY_KEYS, PRIVILEGED_GROUP, pawDeviceName } from "./config";
import { accountLabel, desiredPolicy, directoryProblem, findPolicy, hasPhishingResistantMethod, policyInput, policyPatch, policyStatuses, type Directory, type PolicyInput, type PolicyStatus } from "./logic";

export async function readDirectory(azureAccount: AzureAccount, tenantId: string | undefined, hostPool: string): Promise<Directory> {
  const [group, breakGlassGroup, policies, devices] = await Promise.all([
    getGroupByName(azureAccount, PRIVILEGED_GROUP, tenantId),
    getGroupByName(azureAccount, BREAK_GLASS_GROUP, tenantId),
    listConditionalAccessPolicies(azureAccount, tenantId),
    listDevices(azureAccount, tenantId),
  ]);
  const excludedUsers = POLICY_KEYS.flatMap((key) => findPolicy(policies, key)?.conditions.users ?? []);
  const groupIds = [...new Set([...(breakGlassGroup ? [breakGlassGroup.id] : []), ...excludedUsers.flatMap((users) => users.excludeGroups ?? [])])];
  // A group deleted since lists no members.
  const members = await Promise.all(groupIds.map((id) => listGroupUsers(azureAccount, id, tenantId).catch((): EntraUser[] => [])));
  const groupMembers = Object.fromEntries(groupIds.map((id, index) => [id, members[index]]));
  // Names are for display; without them ids show.
  const found = await getDirectoryNames(azureAccount, [...groupIds, ...excludedUsers.flatMap((users) => users.excludeUsers ?? [])], tenantId).catch((): Record<string, string> => ({}));
  return {
    groupId: group?.id ?? null,
    breakGlassGroupId: breakGlassGroup?.id ?? null,
    breakGlassUserIds: (breakGlassGroup ? groupMembers[breakGlassGroup.id] : []).map((user) => user.id),
    names: { ...(breakGlassGroup ? { [breakGlassGroup.id]: breakGlassGroup.displayName } : {}), ...Object.fromEntries(members.flat().map((user) => [user.id, accountLabel(user)])), ...found },
    groupMembers,
    policies,
    devices,
    pawDeviceName: pawDeviceName(hostPool),
  };
}

// Accounts that can't pass the MFA policy.
export async function listAccountsWithoutPasskey(azureAccount: AzureAccount, groupId: string, tenantId: string | undefined): Promise<EntraUser[]> {
  const users = await listGroupUsers(azureAccount, groupId, tenantId);
  const methods = await Promise.all(users.map((user) => listUserAuthenticationMethods(azureAccount, user.id, tenantId)));
  return users.filter((_, index) => !hasPhishingResistantMethod(methods[index]));
}

export type PolicyRun = {
  azureAccount: AzureAccount;
  tenantId: string | undefined;
  hostPool: string;
  pickedDeviceIds: readonly string[] | null; // Null lets the PAW's own device through.
  onComplete: () => void;
};

type Read = { input: PolicyInput; statuses: PolicyStatus[] };

// Reads Entra again first to avoid duplicates.
export const policyModule = ({ azureAccount, tenantId, hostPool, pickedDeviceIds, onComplete }: PolicyRun): ProvisionModule => ({
  id: "policies",
  label: "Conditional Access policies",
  onComplete,
  tasks: [
    {
      key: "read",
      label: "Read the groups and PAW device",
      run: async () => {
        const directory = await readDirectory(azureAccount, tenantId, hostPool);
        const problem = directoryProblem(directory);
        if (problem) throw new Error(problem);
        const input = policyInput(directory, pickedDeviceIds);
        return {
          status: "completed",
          detail: input.deviceIds.length ? `Lets through ${input.deviceIds.join(", ")}` : "No PAW device in Entra yet",
          output: { input, statuses: policyStatuses(directory.policies, input) } satisfies Read,
        };
      },
    },
    ...POLICY_KEYS.map((key): ProvisionTaskDef => ({
      key,
      label: POLICIES[key].name,
      dependsOn: ["read"],
      lockKeys: ["policies"], // One at a time, in POLICY_KEYS order.
      run: async ({ output }) => {
        const { input, statuses } = output<Read>("read");
        const { policy, drift } = statuses.find((status) => status.key === key)!;
        if (!policy) {
          await createConditionalAccessPolicy(azureAccount, desiredPolicy(key, input), tenantId);
          return { status: "completed", detail: "Created in report-only" };
        }
        if (!drift.length) return { status: "skipped", detail: "Already as expected" };
        await updateConditionalAccessPolicy(azureAccount, policy.id, policyPatch(key, policy, input), tenantId);
        return { status: "completed", detail: "Updated; whether it is on stays as it was" };
      },
    })),
  ],
});
