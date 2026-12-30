/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ensureRbacRoleAtScope, findResourceGroupOf, grantsArmAction, readPermissionsAtScope } from "../../api/azureArm";
import { ARM, AzureHttpError, azFetch } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import { ARM_SCOPES, STORAGE_SCOPES } from "../../config/azureConfig";
import type { AzureAccount } from "../../types";

const API_VERSION = "2021-08-06";
const STORAGE_API = "2023-01-01";
const WEB_CONTAINER = "$web";
const BLOB_WRITE = "Microsoft.Storage/storageAccounts/blobServices/containers/blobs/write";
const ROLE_TIMEOUT_MS = 600_000; // Azure can take ten minutes to apply a role.
const ROLE_POLL_MS = 10_000;

async function blobFetch(account: AzureAccount, accountName: string, path: string, init: RequestInit, overrideTenantId?: string): Promise<Response> {
  const token = await getToken(account, STORAGE_SCOPES, overrideTenantId);
  const res = await fetch(`https://${accountName}.blob.core.windows.net${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "x-ms-version": API_VERSION, ...init.headers },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${path}: ${body.slice(0, 300)}`);
  }
  return res;
}

const CONTENT_TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  map: "application/json; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  ico: "image/x-icon",
  webp: "image/webp",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  txt: "text/plain; charset=utf-8",
  xml: "application/xml",
  webmanifest: "application/manifest+json",
};

function contentTypeFor(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
}

type SiteFile = { path: string; body: Blob };

export async function uploadStaticSite(account: AzureAccount, accountName: string, files: SiteFile[], overrideTenantId?: string, onProgress?: (uploaded: number, total: number) => void): Promise<void> {
  let uploaded = 0;
  for (const file of files) {
    await blobFetch(account, accountName, `/${WEB_CONTAINER}/${file.path.split("/").map(encodeURIComponent).join("/")}`, {
      method: "PUT",
      body: file.body,
      headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": contentTypeFor(file.path) },
    }, overrideTenantId);
    onProgress?.(++uploaded, files.length);
  }
}

export type DeployedSite = { version: string; sha: string; builtAt: number };

export async function recordDeployedSite(account: AzureAccount, accountName: string, site: DeployedSite, overrideTenantId?: string): Promise<void> {
  await blobFetch(account, accountName, `/${WEB_CONTAINER}?restype=container&comp=metadata`, {
    method: "PUT",
    headers: {
      "x-ms-meta-version": site.version,
      "x-ms-meta-sha": site.sha,
      "x-ms-meta-builtat": String(site.builtAt),
    },
  }, overrideTenantId);
}

// Through ARM: the blob endpoint refuses this browser once the site is closed to the internet.
export async function readDeployedSite(account: AzureAccount, subscriptionId: string, accountName: string, overrideTenantId?: string): Promise<DeployedSite | null> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const resourceGroup = await findResourceGroupOf(token, subscriptionId, `Microsoft.Storage/storageAccounts/${accountName}`);
  if (!resourceGroup) return null;
  const path = `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/providers/Microsoft.Storage/storageAccounts/${accountName}/blobServices/default/containers/${WEB_CONTAINER}?api-version=${STORAGE_API}`;
  let container: { properties?: { metadata?: Record<string, string> } } | null;
  try {
    container = await azFetch(token, ARM, path);
  } catch (error) {
    if (error instanceof AzureHttpError && error.status === 404) return null;
    throw error;
  }
  const { version, sha, builtat } = container?.properties?.metadata ?? {};
  if (!version || !sha) return null;
  return { version, sha, builtAt: Number(builtat ?? 0) };
}

// Owner does not reach blob data, so whoever deploys gets the role on the site's storage.
export async function ensureStaticSiteWriteRole(account: AzureAccount, subscriptionId: string, accountName: string, overrideTenantId?: string): Promise<"created" | "exists"> {
  const resource = `Microsoft.Storage/storageAccounts/${accountName}`;
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const resourceGroup = await findResourceGroupOf(token, subscriptionId, resource);
  if (!resourceGroup) throw new Error(`Storage account ${accountName} was not found in this subscription`);
  const scope = `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/providers/${resource}`;
  if (grantsArmAction(await readPermissionsAtScope(account, scope, overrideTenantId), BLOB_WRITE, true)) return "exists";
  return ensureRbacRoleAtScope(account, scope, account.localAccountId, "Storage Blob Data Contributor", overrideTenantId, "User");
}

/** Verify container read access, waiting while a new role is applied; Azure enforces write access during upload. */
export async function ensureStaticSiteDataReadAccess(account: AzureAccount, accountName: string, overrideTenantId?: string): Promise<void> {
  const deadline = Date.now() + ROLE_TIMEOUT_MS;
  while (true) {
    try {
      await blobFetch(account, accountName, `/${WEB_CONTAINER}?restype=container&comp=metadata`, { method: "GET" }, overrideTenantId);
      return;
    } catch (error) {
      // A closed network is also a 403, but waiting won't fix it.
      if (error instanceof Error && error.message.includes("AuthorizationPermissionMismatch") && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, ROLE_POLL_MS));
        continue;
      }
      throw new Error(`Could not read the $web container in ${accountName}. Ensure the hosting environment exists and grant or activate Storage Blob Data Contributor (or equivalent data permissions), then recheck. Details:\n\n ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
  }
}
