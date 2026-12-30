/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// The Graph and Azure calls this card makes.

import { findResourceGroupOf, pollProvisioning } from "../../api/azureArm";
import { ARM, AzureHttpError, azFetch as gFetch, GRAPH } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import { ARM_SCOPES, DIRECTORY_ROLE_IDS } from "../../config/azureConfig";
import type { AzureAccount } from "../../types";
import { AUTHORIZATION_SCOPES, BREAK_GLASS_ALERT, BREAK_GLASS_GROUP, BREAK_GLASS_SCOPES, HOSTS, POLICY_SCOPES, pawNetwork, type HostKey } from "./config";

export type EntraCall = { account: AzureAccount; tenantId: string; correlationId: string };

// Only the settings the lock changes are named; the rest is sent back as read.
export type AuthorizationPolicy = {
  allowInvitesFrom: "none" | "adminsAndGuestInviters" | "adminsGuestInvitersAndAllMembers" | "everyone";
  defaultUserRolePermissions: {
    allowedToCreateApps: boolean;
    allowedToCreateSecurityGroups: boolean;
    allowedToCreateTenants: boolean;
    [other: string]: unknown;
  };
};

export type BreakGlassAccount = {
  id: string;
  userPrincipalName: string;
  mail: string | null; // Its mailbox, which a cloud-only account may not have.
  globalAdministrator: boolean | null; // Null when its roles couldn't be read.
};

export async function readSecurityDefaults({ account, tenantId, correlationId }: EntraCall): Promise<boolean> {
  const token = await getToken(account, POLICY_SCOPES, tenantId);
  const policy = await gFetch(token, GRAPH, "/policies/identitySecurityDefaultsEnforcementPolicy", undefined, correlationId);
  return policy.isEnabled;
}

export async function turnOffSecurityDefaults({ account, tenantId, correlationId }: EntraCall): Promise<void> {
  const token = await getToken(account, POLICY_SCOPES, tenantId);
  await gFetch(token, GRAPH, "/policies/identitySecurityDefaultsEnforcementPolicy", { method: "PATCH", body: JSON.stringify({ isEnabled: false }) }, correlationId);
}

// The IDs of the policies that are on.
export async function listEnabledPolicyIds({ account, tenantId, correlationId }: EntraCall): Promise<string[]> {
  const token = await getToken(account, POLICY_SCOPES, tenantId);
  const data: { value?: { id: string; state: string }[] } = await gFetch(token, GRAPH, "/identity/conditionalAccess/policies?$select=id,state", undefined, correlationId);
  return (data?.value ?? []).filter((policy) => policy.state === "enabled").map((policy) => policy.id);
}

export async function turnOnPolicy({ account, tenantId, correlationId }: EntraCall, policyId: string): Promise<void> {
  const token = await getToken(account, POLICY_SCOPES, tenantId);
  await gFetch(token, GRAPH, `/identity/conditionalAccess/policies/${policyId}`, { method: "PATCH", body: JSON.stringify({ state: "enabled" }) }, correlationId);
}

export async function readAuthorizationPolicy({ account, tenantId, correlationId }: EntraCall): Promise<AuthorizationPolicy> {
  const token = await getToken(account, POLICY_SCOPES, tenantId);
  const { allowInvitesFrom, defaultUserRolePermissions } = await gFetch(token, GRAPH, "/policies/authorizationPolicy", undefined, correlationId);
  return { allowInvitesFrom, defaultUserRolePermissions };
}

export async function updateAuthorizationPolicy({ account, tenantId, correlationId }: EntraCall, policy: AuthorizationPolicy): Promise<void> {
  const token = await getToken(account, AUTHORIZATION_SCOPES, tenantId);
  await gFetch(token, GRAPH, "/policies/authorizationPolicy", { method: "PATCH", body: JSON.stringify(policy) }, correlationId);
}

// The group's accounts that can still sign in.
export async function listBreakGlassAccounts({ account, tenantId, correlationId }: EntraCall): Promise<BreakGlassAccount[]> {
  const token = await getToken(account, BREAK_GLASS_SCOPES, tenantId);
  const groups: { value?: { id: string }[] } = await gFetch(token, GRAPH, `/groups?$filter=displayName eq '${BREAK_GLASS_GROUP}'&$select=id`, undefined, correlationId);
  const groupId = groups?.value?.[0]?.id;
  if (!groupId) return [];
  const members: { value?: { id: string; userPrincipalName: string; mail?: string | null; accountEnabled?: boolean }[] } =
    await gFetch(token, GRAPH, `/groups/${groupId}/members/microsoft.graph.user?$select=id,userPrincipalName,mail,accountEnabled&$top=999`, undefined, correlationId);
  return Promise.all((members?.value ?? []).filter((user) => user.accountEnabled !== false).map(async ({ id, userPrincipalName, mail }) => {
    const roles: { value?: { roleTemplateId?: string }[] } | null =
      await gFetch(token, GRAPH, `/users/${id}/transitiveMemberOf/microsoft.graph.directoryRole?$select=roleTemplateId`, undefined, correlationId).catch(() => null);
    return { id, userPrincipalName, mail: mail || null, globalAdministrator: roles ? (roles.value ?? []).some((role) => role.roleTemplateId === DIRECTORY_ROLE_IDS["Global Administrator"]) : null };
  }));
}

// ─── Private endpoints ───────────────────────────────────────────────────────

export type AzureCall = EntraCall & { subscriptionId: string; hostPool: string };

export type Host = {
  key: HostKey;
  name: string;
  id: string;
  connected: boolean; // The PAW reaches it through its private endpoint.
  closed: boolean; // It refuses the internet.
};

const NETWORK_API = "2024-05-01";
const DNS_API = "2020-06-01";

const armToken = ({ account, tenantId }: EntraCall) => getToken(account, ARM_SCOPES, tenantId);

async function armGet(call: EntraCall, path: string) {
  try {
    return await gFetch(await armToken(call), ARM, path, undefined, call.correlationId);
  } catch (error) {
    if (error instanceof AzureHttpError && error.status === 404) return null;
    throw error;
  }
}

async function armPut(call: EntraCall, path: string, label: string, body: object): Promise<void> {
  if ((await armGet(call, path))?.properties?.provisioningState === "Succeeded") return;
  await gFetch(await armToken(call), ARM, path, { method: "PUT", body: JSON.stringify(body) }, call.correlationId);
  await pollProvisioning(async () => (await armGet(call, path))?.properties?.provisioningState, label, 300_000);
}

// ─── Break-glass sign-in alert ───────────────────────────────────────────────

export type AlertCall = EntraCall & { subscriptionId: string; coreGroup: string }; // coreGroup is empty without a corp name.
export type SavedAlert = { enabled: boolean; query: string; recipients: string[] };

function alertPaths({ subscriptionId, coreGroup }: AlertCall) {
  const insights = `/subscriptions/${subscriptionId}/resourceGroups/${coreGroup}/providers/Microsoft.Insights`;
  const actionGroupId = `${insights}/actionGroups/${BREAK_GLASS_ALERT}`;
  return { actionGroupId, actionGroup: `${actionGroupId}?api-version=2023-01-01`, rule: `${insights}/scheduledQueryRules/${BREAK_GLASS_ALERT}?api-version=2023-12-01` };
}

export async function readAlert(call: AlertCall): Promise<SavedAlert | null> {
  const paths = alertPaths(call);
  const [rule, actionGroup] = await Promise.all([armGet(call, paths.rule), armGet(call, paths.actionGroup)]);
  if (!rule) return null;
  return {
    enabled: rule.properties?.enabled !== false,
    query: rule.properties?.criteria?.allOf?.[0]?.query ?? "",
    recipients: (actionGroup?.properties?.emailReceivers ?? []).map((receiver: { emailAddress: string }) => receiver.emailAddress),
  };
}

type EntraDiagnostics = { value?: { properties?: { workspaceId?: string; logs?: { category: string; enabled: boolean }[] } }[] } | null;

// Creates or updates the alert, turned on.
export async function writeAlert(call: AlertCall, { query, recipients }: Omit<SavedAlert, "enabled">): Promise<void> {
  const paths = alertPaths(call);
  const diagnostics: EntraDiagnostics = await armGet(call, "/providers/microsoft.aadiam/diagnosticSettings?api-version=2017-04-01");
  const workspaceId = diagnostics?.value?.find(({ properties }) => !!properties?.workspaceId && !!properties.logs?.some((log) => log.category === "SignInLogs" && log.enabled))?.properties?.workspaceId;
  const workspace = workspaceId ? await armGet(call, `${workspaceId}?api-version=2022-10-01`) : null;
  if (!workspace) throw new Error("Entra doesn't send its sign-in logs to Log Analytics yet, so the alert would see nothing. Send them on the Conditional Access policies card, then retry.");
  const put = async (path: string, body: object) => gFetch(await armToken(call), ARM, path, { method: "PUT", body: JSON.stringify(body) }, call.correlationId);
  await put(paths.actionGroup, {
    location: "global",
    properties: { groupShortName: "BreakGlass", enabled: true, emailReceivers: recipients.map((emailAddress, index) => ({ name: `recipient-${index + 1}`, emailAddress, useCommonAlertSchema: true })) },
  });
  await put(paths.rule, {
    location: workspace.location, // Has to be the workspace's.
    properties: {
      displayName: "Break-glass account sign-in",
      description: "A BreakGlassUsers member signed in, or someone tried to as one.",
      severity: 0,
      enabled: true,
      scopes: [workspaceId],
      evaluationFrequency: "PT5M",
      windowSize: "PT30M", // Some sign-ins arrive almost half an hour late.
      criteria: { allOf: [{ query, timeAggregation: "Count", operator: "GreaterThan", threshold: 0, failingPeriods: { numberOfEvaluationPeriods: 1, minFailingPeriodsToAlert: 1 } }] },
      autoMitigate: true, // One email per run of sign-ins, not one per check.
      skipQueryValidation: true, // A new workspace has no sign-in table yet.
      actions: { actionGroups: [paths.actionGroupId] },
    },
  });
}

// ─── Hosts ───────────────────────────────────────────────────────────────────

const hostPath = (host: Pick<Host, "key" | "id">) => `${host.id}?api-version=${HOSTS[host.key].apiVersion}`;

function endpointPaths({ subscriptionId, hostPool }: AzureCall, key: HostKey) {
  const { resourceGroup, virtualNetwork } = pawNetwork(hostPool);
  const network = `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/providers/Microsoft.Network`;
  const endpoint = `${network}/privateEndpoints/${HOSTS[key].endpoint}`;
  const zoneId = `${network}/privateDnsZones/${HOSTS[key].dnsZone}`;
  return {
    virtualNetwork: `${network}/virtualNetworks/${virtualNetwork}?api-version=${NETWORK_API}`,
    endpoint: `${endpoint}?api-version=${NETWORK_API}`,
    zoneGroup: `${endpoint}/privateDnsZoneGroups/default?api-version=${NETWORK_API}`,
    zoneId,
    zone: `${zoneId}?api-version=${DNS_API}`,
    zoneLink: `${zoneId}/virtualNetworkLinks/${virtualNetwork}?api-version=${DNS_API}`,
  };
}

type PrivateEndpoint = {
  properties?: { privateLinkServiceConnections?: { properties: { privateLinkServiceId: string; privateLinkServiceConnectionState?: { status?: string } } }[] };
} | null;

const approved = (endpoint: PrivateEndpoint, hostId: string) => !!endpoint?.properties?.privateLinkServiceConnections?.some(({ properties }) =>
  properties.privateLinkServiceId.toLowerCase() === hostId.toLowerCase() && properties.privateLinkServiceConnectionState?.status === "Approved");

export async function readHost(call: AzureCall, key: HostKey, name: string): Promise<Host> {
  const { label, type } = HOSTS[key];
  const group = await findResourceGroupOf(await armToken(call), call.subscriptionId, `${type}/${name}`);
  if (!group) throw new Error(`${label} ${name} isn't in this subscription. Create it on the Private Zeninstaller environment card, then refresh.`);
  const id = `/subscriptions/${call.subscriptionId}/resourceGroups/${group}/providers/${type}/${name}`;
  const paths = endpointPaths(call, key);
  const [resource, endpoint, zoneGroup, zoneLink] = await Promise.all([hostPath({ key, id }), paths.endpoint, paths.zoneGroup, paths.zoneLink].map((path) => armGet(call, path)));
  return { key, name, id, connected: approved(endpoint, id) && !!zoneGroup && !!zoneLink, closed: resource?.properties?.publicNetworkAccess === "Disabled" };
}

// Puts the host on the PAW's network, under the name it already has.
export async function connectHost(call: AzureCall, host: Host): Promise<void> {
  const { label, groupId, endpoint: name, dnsZone } = HOSTS[host.key];
  const { subnet } = pawNetwork(call.hostPool);
  const paths = endpointPaths(call, host.key);
  const virtualNetwork: { id: string; location: string } | null = await armGet(call, paths.virtualNetwork);
  if (!virtualNetwork) throw new Error("The PAW's network wasn't found. Deploy the PAW first, then retry.");

  await armPut(call, paths.zone, "Private DNS zone", { location: "global" });
  await armPut(call, paths.zoneLink, "Private DNS zone link", { location: "global", properties: { virtualNetwork: { id: virtualNetwork.id }, registrationEnabled: false } });
  await armPut(call, paths.endpoint, "Private endpoint", {
    location: virtualNetwork.location,
    properties: {
      subnet: { id: `${virtualNetwork.id}/subnets/${subnet}` },
      privateLinkServiceConnections: [{ name, properties: { privateLinkServiceId: host.id, groupIds: [groupId] } }],
    },
  });
  await armPut(call, paths.zoneGroup, "Private DNS records", { properties: { privateDnsZoneConfigs: [{ name: dnsZone.replaceAll(".", "-"), properties: { privateDnsZoneId: paths.zoneId } }] } });
  if (!approved(await armGet(call, paths.endpoint), host.id)) {
    throw new Error(`${label}'s private endpoint ${name} isn't approved. Approve it in the Azure portal, or delete it, then retry.`);
  }
}

export async function closeHost(call: AzureCall, host: Host): Promise<void> {
  const publicNetworkAccess = "Disabled";
  await gFetch(await armToken(call), ARM, hostPath(host), {
    method: "PATCH",
    // A Function App keeps the setting in both places.
    body: JSON.stringify({ properties: { publicNetworkAccess, ...(host.key === "api" && { siteConfig: { publicNetworkAccess } }) } }),
  }, call.correlationId);
  if ((await armGet(call, hostPath(host)))?.properties?.publicNetworkAccess !== publicNetworkAccess) {
    throw new Error(`${HOSTS[host.key].label} ${host.name} still accepts public traffic. Turn off its public network access in the Azure portal, then retry.`);
  }
}
