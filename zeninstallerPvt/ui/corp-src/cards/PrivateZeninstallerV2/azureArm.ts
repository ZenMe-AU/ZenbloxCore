/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { getToken } from "../../auth/msal";
import { azFetch as gFetch, ARM } from "../../api/azureFetch";
import { ARM_SCOPES, BACKEND_VERSION_KEYS } from "../../config/azureConfig";
import { AZURE_PIM_ACTIVATION_URL } from "../../logic/consoleUrls";
import type { AzureAccount } from "../../types";

const WEB_API = "2023-12-01";
const DEPLOY_TIMEOUT_MS = 600_000;

function appSettingsPath(subscriptionId: string, resourceGroup: string, name: string) {
  return `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/providers/Microsoft.Web/sites/${name}/config/appsettings`;
}

async function readFunctionAppSettings(account: AzureAccount, subscriptionId: string, resourceGroup: string, name: string, overrideTenantId?: string): Promise<Record<string, string>> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const path = `${appSettingsPath(subscriptionId, resourceGroup, name)}/list?api-version=${WEB_API}`;
  return (await gFetch(token, ARM, path, { method: "POST" }))?.properties ?? {};
}

export async function updateFunctionAppSettings(account: AzureAccount, subscriptionId: string, resourceGroup: string, name: string, settings: Record<string, string>, overrideTenantId?: string): Promise<void> {
  const current = await readFunctionAppSettings(account, subscriptionId, resourceGroup, name, overrideTenantId);
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  await gFetch(token, ARM, `${appSettingsPath(subscriptionId, resourceGroup, name)}?api-version=${WEB_API}`, {
    method: "PUT",
    body: JSON.stringify({ properties: { ...current, ...settings } }),
  });
}

export type DeployedBackend = { version: string; sha: string; builtAt: number; deployedAt: number | null };

/** Read the deployment history for the completion verdict and live timestamp. */
async function latestDeployment(token: string, subscriptionId: string, resourceGroup: string, name: string): Promise<{ status?: number; message?: string; end_time?: string } | null> {
  const res = await fetch(
    `${ARM}/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/providers/Microsoft.Web/sites/${name}/deployments?api-version=${WEB_API}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    console.warn("[private_zeninstaller_v2] Could not read deployment history", { status: res.status });
    return null;
  }
  const text = await res.text();
  const markup = text.search(/<!DOCTYPE|<html/i);
  let items: { properties?: { status?: number; message?: string; end_time?: string } }[] = [];
  try {
    items = JSON.parse(markup === -1 ? text : text.slice(0, markup))?.value ?? [];
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    console.warn("[private_zeninstaller_v2] Deployment history was not JSON");
    return null;
  }
  return items
    .map((item) => item.properties ?? {})
    .sort((a, b) => Date.parse(b.end_time ?? "") - Date.parse(a.end_time ?? "") || 0)[0] ?? null;
}

export async function fetchDeployedBackend(account: AzureAccount, subscriptionId: string, resourceGroup: string, name: string, overrideTenantId?: string): Promise<DeployedBackend | null> {
  const settings = await readFunctionAppSettings(account, subscriptionId, resourceGroup, name, overrideTenantId);
  const version = settings[BACKEND_VERSION_KEYS.version];
  if (!version) return null;
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const ms = Date.parse((await latestDeployment(token, subscriptionId, resourceGroup, name))?.end_time ?? "");
  return {
    version,
    sha: settings[BACKEND_VERSION_KEYS.sha] ?? "",
    builtAt: Number(settings[BACKEND_VERSION_KEYS.builtAt]) || 0,
    deployedAt: Number.isNaN(ms) ? null : Math.floor(ms / 1000),
  };
}

export async function deployZipToFunctionApp(account: AzureAccount, subscriptionId: string, resourceGroup: string, appName: string, zip: Blob, overrideTenantId?: string, onProgress?: (phase: "uploading" | "deploying") => void): Promise<void> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  onProgress?.("uploading");
  const res = await fetch(`https://${appName}.scm.azurewebsites.net/api/publish?type=zip`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/zip" },
    body: zip,
  });
  if (!res.ok) throw new Error(`Deploying the package failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  onProgress?.("deploying"); // One-deploy accepts the package before unpacking it.
  const startedAt = Date.now();
  const deadline = startedAt + DEPLOY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const latest = await latestDeployment(token, subscriptionId, resourceGroup, appName);
    if (latest?.end_time && Date.parse(latest.end_time) >= startedAt) { // Older deployments can still be listed.
      if (latest.status === 3) throw new Error(`Deployment failed: ${latest.message || "unknown"}`);
      if (latest.status === 4) return;
    }
  }
  throw new Error(`Deployment did not finish within ${DEPLOY_TIMEOUT_MS / 60_000} minutes`);
}

/** Locate the Function App using ARM's resource index rather than the unreliable subscription-wide site list. */
export async function findFunctionAppGroup(account: AzureAccount, subscriptionId: string, name: string, overrideTenantId?: string): Promise<string | null> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const filter = encodeURIComponent(`resourceType eq 'Microsoft.Web/sites' and name eq '${name}'`);
  const visited = new Set<string>();
  let path: string | null = `/subscriptions/${subscriptionId}/resources?$filter=${filter}&api-version=2021-04-01`;
  while (path) {
    if (visited.has(path)) throw new Error("Azure returned a looping resource list URL");
    visited.add(path);
    let page: { value?: { name?: string; id?: string }[]; nextLink?: string } | null;
    try {
      page = await gFetch(token, ARM, path);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("404")) return null;
      throw error;
    }
    if (!page) return null;
    if (!Array.isArray(page.value) || page.value.some((resource) =>
      typeof resource?.name !== "string" || typeof resource?.id !== "string"
    )) throw new Error("Azure returned an invalid resource list response");
    const found = page.value.find((resource) => resource.name?.toLowerCase() === name.toLowerCase());
    if (found) return found.id?.match(/resourceGroups\/([^/]+)/i)?.[1] ?? null;
    if (!page.nextLink) return null;
    const next = new URL(page.nextLink, ARM);
    if (next.origin !== ARM) throw new Error("Azure returned an unexpected resource list URL");
    path = `${next.pathname}${next.search}`;
  }
  return null;
}

export function formatAzureAccessError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const denied = message.match(/\b(401|403) (\/[^:]+):/);
  if (!denied) return message;
  const scope = denied[2].split("?")[0];
  const action = message.match(/perform action '([^']+)'/)?.[1];
  return `Azure denied access to ${scope} (HTTP ${denied[1]})\n\n${action ? ` Missing permissions: ${action}`: ""}\n
Obtain the required access at this scope or activate your eligible role in PIM at ${AZURE_PIM_ACTIVATION_URL} and recheck.
Recent role changes may take time to propagate. If prompted, sign in again.`;
}
