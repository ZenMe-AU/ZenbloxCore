/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// The Graph and Azure calls this card makes.

import { getArmResource } from "../../api/azureArm";
import { ARM, azFetch as gFetch, GRAPH } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import type { AzureAccount } from "../../types";
import { CONDITIONAL_ACCESS_SCOPES, DEVICE_READ_SCOPES, SIGN_IN_LOG_CATEGORIES, SIGN_IN_LOGS_SETTING } from "./config";
import { ARM_SCOPES, GROUPS_SCOPES, ORGANIZATION_SCOPES } from "../../config/azureConfig";

export { AzureHttpError } from "../../api/azureFetch";

export type EntraUser = { id: string; displayName: string; userPrincipalName: string };
export type GraphAuthMethod = { id: string; "@odata.type"?: string };
export type EntraLicence = "none" | "p1" | "p2";

export const accountLabel = ({ displayName, userPrincipalName }: Pick<EntraUser, "displayName" | "userPrincipalName">) =>
  displayName && displayName !== userPrincipalName ? `${displayName} (${userPrincipalName})` : userPrincipalName;

export const AUTHENTICATION_METHOD_SCOPES = [
  "https://graph.microsoft.com/User.ReadWrite.All",
  "https://graph.microsoft.com/User-PasswordProfile.ReadWrite.All",
  "https://graph.microsoft.com/UserAuthenticationMethod.ReadWrite.All",
  "https://graph.microsoft.com/Policy.ReadWrite.AuthenticationMethod",
  "https://graph.microsoft.com/GroupMember.Read.All",
];

export async function getGroupByName(account: AzureAccount, displayName: string, overrideTenantId?: string): Promise<{ id: string; displayName: string; description: string } | null> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/groups?$filter=displayName eq '${displayName}'&$select=id,displayName,description`);
  const group = data.value?.[0];
  return group ? { id: group.id, displayName: group.displayName, description: group.description ?? "" } : null;
}

export async function listGroupUsers(account: AzureAccount, groupId: string, overrideTenantId?: string): Promise<EntraUser[]> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/groups/${groupId}/members/microsoft.graph.user?$select=id,displayName,userPrincipalName&$top=999`);
  return (data?.value ?? []).map((user: { id: string; displayName?: string; userPrincipalName: string }) => ({
    id: user.id,
    displayName: user.displayName ?? user.userPrincipalName,
    userPrincipalName: user.userPrincipalName,
  }));
}

export async function listUserAuthenticationMethods(account: AzureAccount, userId: string, overrideTenantId?: string): Promise<GraphAuthMethod[]> {
  const token = await getToken(account, AUTHENTICATION_METHOD_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/users/${userId}/authentication/methods`);
  return (data?.value ?? []) as GraphAuthMethod[];
}

export async function getEntraLicence(account: AzureAccount, overrideTenantId?: string): Promise<EntraLicence> {
  const token = await getToken(account, ORGANIZATION_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, "/organization?$select=assignedPlans");
  const plans: { servicePlanId: string; capabilityStatus: string }[] = data?.value?.[0]?.assignedPlans ?? [];
  const active = new Set(plans.filter((plan) => plan.capabilityStatus === "Enabled" || plan.capabilityStatus === "Warning").map((plan) => plan.servicePlanId));
  return active.has("eec0eb4f-6444-4f95-aba0-50c24d67f998") ? "p2" : active.has("41781fb2-bc02-4b7c-bd55-b576c07bb09d") ? "p1" : "none";
}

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

export async function getWorkspaceId(account: AzureAccount, subscriptionId: string, resourceGroup: string, name: string, overrideTenantId?: string): Promise<string | null> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const workspace = await getArmResource(token, `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/providers/Microsoft.OperationalInsights/workspaces/${name}?api-version=2022-10-01`);
  return workspace?.id ?? null;
}

// Entra's own settings, one list per tenant.
const ENTRA_DIAGNOSTICS = "/providers/microsoft.aadiam/diagnosticSettings";

type EntraDiagnosticSetting = { name?: string; properties?: { workspaceId?: string | null; logs?: { category?: string; enabled?: boolean }[] } };

async function listEntraDiagnostics(token: string): Promise<EntraDiagnosticSetting[]> {
  const data: { value?: EntraDiagnosticSetting[] } = await gFetch(token, ARM, `${ENTRA_DIAGNOSTICS}?api-version=2017-04-01`);
  return data?.value ?? [];
}

// Any workspace counts, whoever set it up.
const unsentCategories = (settings: EntraDiagnosticSetting[]) => SIGN_IN_LOG_CATEGORIES.filter((category) =>
  !settings.some(({ properties }) => !!properties?.workspaceId && !!properties.logs?.some((log) => log.category === category && log.enabled)));

export async function sendsSignInLogs(account: AzureAccount, overrideTenantId?: string): Promise<boolean> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  return unsentCategories(await listEntraDiagnostics(token)).length === 0;
}

export async function sendSignInLogs(account: AzureAccount, workspaceId: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  // A category another setting already sends would be stored, and charged, twice.
  const categories = unsentCategories((await listEntraDiagnostics(token)).filter((setting) => setting.name !== SIGN_IN_LOGS_SETTING));
  await gFetch(token, ARM, `${ENTRA_DIAGNOSTICS}/${SIGN_IN_LOGS_SETTING}?api-version=2017-04-01`, {
    method: "PUT",
    body: JSON.stringify({ properties: { workspaceId, logs: categories.map((category) => ({ category, enabled: true })) } }),
  });
}
