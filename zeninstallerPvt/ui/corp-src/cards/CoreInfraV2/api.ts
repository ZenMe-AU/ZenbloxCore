/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ARM, azFetch, AzureHttpError, GRAPH } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import { ARM_SCOPES } from "../../config/azureConfig";
import type { AzureAccount } from "../../types";
import { USER_READ_SCOPES, type LocationService } from "./config";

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
