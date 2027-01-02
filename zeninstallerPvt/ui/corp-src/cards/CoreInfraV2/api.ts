/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ARM, azFetch, AzureHttpError, GRAPH } from "../../api/azureFetch";
import { getGroupByName, isGroupMember } from "../../api/azureGraph";
import { getToken } from "../../auth/msal";
import { APP_SCOPES, ARM_SCOPES } from "./azureConfig";
import { getPrivateInstallerAppName } from "../../logic/naming";
import type { AzureAccount } from "../../types";
import { USER_READ_SCOPES, type LocationService } from "./config";
import { installerRedirectUris } from "./verification";

export async function updateInstallerRedirects(account: AzureAccount, appObjectId: string, redirects: string[], tenantId?: string, correlationId?: string): Promise<string[]> {
  const token = await getToken(account, APP_SCOPES, tenantId);
  const path = `/applications/${appObjectId}`;
  const app: { spa?: { redirectUris?: unknown } } = await azFetch(token, GRAPH, `${path}?$select=spa`, { cache: "no-store" }, correlationId);
  const registered = app?.spa?.redirectUris;
  if (!Array.isArray(registered) || !registered.every((uri): uri is string => typeof uri === "string")) {
    throw new Error("Couldn't read the sign-in app's existing redirect URLs");
  }
  const added = redirects.filter((uri) => !registered.includes(uri));
  if (added.length) {
    await azFetch(token, GRAPH, path, {
      method: "PATCH",
      body: JSON.stringify({ spa: { redirectUris: [...registered, ...added] } }),
    }, correlationId);
  }
  return added;
}

// Null when there is no such group.
export async function getResourceGroupLocation(account: AzureAccount, subscriptionId: string, name: string, tenantId?: string): Promise<string | null> {
  const token = await getToken(account, ARM_SCOPES, tenantId);
  try {
    const group: { location?: string } | null = await azFetch(token, ARM, `/subscriptions/${subscriptionId}/resourceGroups/${name}?api-version=2021-04-01`);
    return group?.location ?? null;
  } catch (error) {
    if (error instanceof AzureHttpError && error.status === 404) return null;
    throw error;
  }
}

// The user's country code, null when unset.
export async function getUsageLocation(account: AzureAccount, tenantId?: string): Promise<string | null> {
  const token = await getToken(account, USER_READ_SCOPES, tenantId);
  const user: { usageLocation?: string | null } = await azFetch(token, GRAPH, "/me?$select=usageLocation");
  return user.usageLocation || null;
}

// The signed-in user's object ID, or null for a PrivilegedAccounts member: Create admin users grants that group.
export async function getOperatorToGrant(account: AzureAccount, tenantId?: string): Promise<string | null> {
  const token = await getToken(account, USER_READ_SCOPES, tenantId);
  const user: { id: string } = await azFetch(token, GRAPH, "/me?$select=id");
  const group = await getGroupByName(account, "PrivilegedAccounts", tenantId);
  return group && await isGroupMember(account, group.id, user.id, tenantId) ? null : user.id;
}

// Check the saved client ID itself, rather than assuming a saved ID identifies the expected app.
export async function verifyInstallerRedirects(account: AzureAccount, tenantId: string, clientId: string, siteBaseUrl: string): Promise<boolean> {
  const token = await getToken(account, APP_SCOPES, tenantId);
  const filter = encodeURIComponent(`appId eq '${clientId.replaceAll("'", "''")}'`);
  const data: { value?: { displayName?: string; spa?: { redirectUris?: string[] } }[] } =
    await azFetch(token, GRAPH, `/applications?$filter=${filter}&$select=displayName,spa`);
  if (!Array.isArray(data?.value)) throw new Error("Invalid app registration response");
  const app = data.value[0];
  if (!app || app.displayName !== getPrivateInstallerAppName()) return false;
  const redirectUris = app.spa?.redirectUris;
  if (!Array.isArray(redirectUris)) return false;
  return installerRedirectUris(new URL(siteBaseUrl).origin).every((uri) => redirectUris.includes(uri));
}

// Region names offering the service.
export async function listServiceLocations(account: AzureAccount, subscriptionId: string, service: LocationService, tenantId?: string): Promise<string[]> {
  const token = await getToken(account, ARM_SCOPES, tenantId);
  const providers = `/subscriptions/${subscriptionId}/providers`;
  let found: string[];
  if ("appServiceSku" in service) {
    const data: { value?: { name: string }[] } = await azFetch(token, ARM, `${providers}/Microsoft.Web/geoRegions?sku=${service.appServiceSku}&api-version=2023-12-01`);
    found = (data.value ?? []).map(({ name }) => name);
  } else {
    const [namespace, type] = service.resourceType.split("/");
    const data: { resourceTypes?: { resourceType: string; locations?: string[] }[] } = await azFetch(token, ARM, `${providers}/${namespace}?api-version=2021-04-01`);
    found = data.resourceTypes?.find(({ resourceType }) => resourceType.toLowerCase() === type.toLowerCase())?.locations ?? [];
  }
  return found.map((name) => name.toLowerCase().replaceAll(" ", ""));
}
