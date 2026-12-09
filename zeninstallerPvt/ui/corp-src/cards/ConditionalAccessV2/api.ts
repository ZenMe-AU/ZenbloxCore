/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// The Graph calls only this card makes.

import { azFetch as gFetch, GRAPH } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import type { AzureAccount } from "../../types";
import { CONDITIONAL_ACCESS_SCOPES, DEVICE_READ_SCOPES } from "./config";
import { accountLabel } from "./logic";
import { GROUPS_SCOPES } from "../../config/azureConfig";

export type ConditionalAccessState = "enabled" | "disabled" | "enabledForReportingButNotEnforced";
// Only the conditions the installer sets.
export type ConditionalAccessConditions = {
  clientAppTypes: string[];
  applications: { includeApplications: string[]; excludeApplications?: string[] };
  users: { includeUsers?: string[]; includeGroups?: string[]; excludeUsers?: string[]; excludeGroups?: string[] };
  devices?: { deviceFilter?: { mode: "include" | "exclude"; rule: string } | null } | null;
};
export type ConditionalAccessGrant = { operator: "OR" | "AND"; builtInControls: string[]; authenticationStrength?: { id: string } | null };
export type ConditionalAccessPolicyBody = {
  displayName: string;
  state: ConditionalAccessState;
  conditions: ConditionalAccessConditions;
  grantControls: ConditionalAccessGrant;
};
// Session-only policies have no grant controls.
export type ConditionalAccessPolicy = Omit<ConditionalAccessPolicyBody, "grantControls"> & { id: string; grantControls: ConditionalAccessGrant | null };

export async function listConditionalAccessPolicies(account: AzureAccount, overrideTenantId?: string): Promise<ConditionalAccessPolicy[]> {
  const token = await getToken(account, CONDITIONAL_ACCESS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, "/identity/conditionalAccess/policies");
  return data?.value ?? [];
}

export async function createConditionalAccessPolicy(account: AzureAccount, policy: ConditionalAccessPolicyBody, overrideTenantId?: string): Promise<ConditionalAccessPolicy> {
  const token = await getToken(account, CONDITIONAL_ACCESS_SCOPES, overrideTenantId);
  return gFetch(token, GRAPH, "/identity/conditionalAccess/policies", { method: "POST", body: JSON.stringify(policy) });
}

// A patch without state keeps the enforcement.
export async function updateConditionalAccessPolicy(
  account: AzureAccount,
  policyId: string,
  patch: Partial<Pick<ConditionalAccessPolicyBody, "state" | "conditions" | "grantControls">>,
  overrideTenantId?: string
): Promise<void> {
  const token = await getToken(account, CONDITIONAL_ACCESS_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, `/identity/conditionalAccess/policies/${policyId}`, { method: "PATCH", body: JSON.stringify(patch) });
}

// Device filters match deviceId, not id.
export type EntraDevice = { id: string; deviceId: string; displayName: string; registrationDateTime: string | null; accountEnabled: boolean };

// Every page; device names aren't unique.
export async function listDevices(account: AzureAccount, overrideTenantId?: string): Promise<EntraDevice[]> {
  const token = await getToken(account, DEVICE_READ_SCOPES, overrideTenantId);
  const devices: EntraDevice[] = [];
  let path: string | null = "/devices?$select=id,deviceId,displayName,registrationDateTime,accountEnabled&$top=999";
  while (path) {
    const page: { value?: { id: string; deviceId: string; displayName?: string; registrationDateTime?: string | null; accountEnabled?: boolean }[]; "@odata.nextLink"?: string } =
      await gFetch(token, GRAPH, path);
    for (const device of page?.value ?? []) {
      devices.push({
        id: device.id,
        deviceId: device.deviceId,
        displayName: device.displayName ?? device.deviceId,
        registrationDateTime: device.registrationDateTime ?? null,
        accountEnabled: device.accountEnabled !== false,
      });
    }
    const next = page?.["@odata.nextLink"];
    if (next && !next.startsWith(`${GRAPH}/`)) throw new Error("Graph returned an unexpected devices URL");
    path = next ? next.slice(GRAPH.length) : null;
  }
  return devices;
}

// A group's name or an account's label, by id.
export async function getDirectoryNames(account: AzureAccount, ids: readonly string[], overrideTenantId?: string): Promise<Record<string, string>> {
  // Special values such as GuestsOrExternalUsers aren't ids.
  const objectIds = [...new Set(ids.filter((id) => id.includes("-")))];
  if (!objectIds.length) return {};
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  const data: { value?: { id: string; displayName?: string; userPrincipalName?: string }[] } =
    await gFetch(token, GRAPH, "/directoryObjects/getByIds", { method: "POST", body: JSON.stringify({ ids: objectIds, types: ["user", "group"] }) });
  return Object.fromEntries((data?.value ?? []).map((found) =>
    [found.id, found.userPrincipalName ? accountLabel({ displayName: found.displayName ?? "", userPrincipalName: found.userPrincipalName }) : found.displayName ?? found.id]));
}
