/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ARM, GRAPH, AzureHttpError, azFetch } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import type { AzureAccount } from "../../types";
import { APP_SCOPES, ARM_SCOPES, DOMAIN_SCOPES, PRIVATE_INSTALLER_DELEGATED, RBAC_ROLE_IDS } from "./azureConfig";
import type { TaskContext } from "./provisioning";

type JsonObject = Record<string, unknown>;
type Target = { subscriptionId: string; tenantId?: string; location: string };

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function object(value: unknown): JsonObject {
  return isObject(value) ? value : {};
}

function items(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function sameId(actual: unknown, expected: string): boolean {
  return typeof actual === "string" && actual.toLowerCase() === expected.toLowerCase();
}

function contains(actual: unknown, expected: readonly string[]): boolean {
  return Array.isArray(actual) && expected.every((value) => actual.includes(value));
}

function locationMatches(resource: JsonObject, location: string): boolean {
  return typeof resource.location === "string" && resource.location.toLowerCase().replaceAll(" ", "") === location.toLowerCase().replaceAll(" ", "");
}

function provisioned(resource: JsonObject): boolean {
  const state = object(resource.properties).provisioningState;
  return state === undefined || state === "Succeeded";
}

function systemAssignedIdentity(resource: JsonObject): boolean {
  const identity = object(resource.identity);
  return typeof identity.principalId === "string" && identity.principalId.length > 0
    && typeof identity.type === "string" && identity.type.split(/\s*,\s*/).includes("SystemAssigned");
}

export function installerRedirectUris(siteUrl: string): string[] {
  const base = new URL(import.meta.env.BASE_URL, siteUrl);
  // redirect.html serves sign-in pop-ups and silent renewal.
  return [...new Set([siteUrl, base.href, new URL("redirect.html", base).href])];
}

// The static website origin is for the private Zeninstaller; the current origin allows deployment from this site.
export function siteStorageOrigins(siteUrl: string): string[] {
  return [...new Set([new URL(siteUrl).origin, window.location.origin])];
}

async function read(account: AzureAccount, tenantId: string | undefined, base: string, path: string, correlationId: string | undefined, scopes: string[], method = "GET"): Promise<JsonObject | null> {
  const token = await getToken(account, scopes, tenantId);
  try {
    const resource: unknown = await azFetch(token, base, path, { method, cache: "no-store", signal: AbortSignal.timeout(30_000) }, correlationId);
    if (!isObject(resource)) throw new Error("Invalid verification response");
    return resource;
  } catch (error) {
    if (error instanceof AzureHttpError && error.status === 404) return null;
    throw error;
  }
}

// Every method reads the configuration its matching update writes, without ensure/create helpers or query caching.
export function coreInfraVerification(target: Target, account: () => AzureAccount) {
  const { subscriptionId, tenantId, location } = target;
  const resourceId = (group: string, type: string, name: string) => `/subscriptions/${subscriptionId}/resourceGroups/${group}/providers/${type}/${name}`;
  const arm = (context: TaskContext, id: string, version: string, method = "GET") =>
    read(account(), tenantId, ARM, `${id}?api-version=${version}`, context.correlationId, ARM_SCOPES, method);
  const graph = (context: TaskContext, path: string, scopes = APP_SCOPES) =>
    read(account(), tenantId, GRAPH, path, context.correlationId, scopes);

  async function resourceGroup(context: TaskContext, group: string): Promise<boolean> {
    const resource = await arm(context, `/subscriptions/${subscriptionId}/resourceGroups/${group}`, "2021-04-01");
    return !!resource && locationMatches(resource, location) && provisioned(resource);
  }

  async function workspace(context: TaskContext, group: string, name: string): Promise<boolean> {
    const resource = await arm(context, resourceId(group, "Microsoft.OperationalInsights/workspaces", name), "2022-10-01");
    const properties = object(resource?.properties);
    return !!resource && locationMatches(resource, location) && provisioned(resource)
      && object(properties.sku).name === "PerGB2018" && properties.retentionInDays === 730;
  }

  async function diagnostics(context: TaskContext, id: string, workspaceId: string, categories: string[]): Promise<boolean> {
    const resource = await arm(context, id, "2021-05-01-preview");
    const properties = object(resource?.properties);
    return !!resource && sameId(properties.workspaceId, workspaceId)
      && categories.every((category) => items(properties.logs).some((log) => object(log).category === category && object(log).enabled === true));
  }

  async function storageAccount(context: TaskContext, group: string, name: string): Promise<boolean> {
    const resource = await arm(context, resourceId(group, "Microsoft.Storage/storageAccounts", name), "2023-01-01");
    return !!resource && locationMatches(resource, location) && provisioned(resource)
      && resource.kind === "StorageV2" && object(resource.sku).name === "Standard_LRS";
  }

  async function container(context: TaskContext, group: string, storage: string, name: string): Promise<boolean> {
    const resource = await arm(context, `${resourceId(group, "Microsoft.Storage/storageAccounts", storage)}/blobServices/default/containers/${name}`, "2023-01-01");
    return !!resource && object(resource.properties).publicAccess === "None";
  }

  async function deleteLock(context: TaskContext, id: string, name: string): Promise<boolean> {
    const resource = await arm(context, `${id}/providers/Microsoft.Authorization/locks/${name}`, "2020-05-01");
    return !!resource && object(resource.properties).level === "CanNotDelete";
  }

  async function dnsZone(context: TaskContext, group: string, name: string): Promise<boolean> {
    const resource = await arm(context, resourceId(group, "Microsoft.Network/dnsZones", name), "2018-05-01");
    return !!resource && locationMatches(resource, "global") && items(object(resource.properties).nameServers).length > 0;
  }

  async function domain(context: TaskContext, name: string, mustBeVerified = false): Promise<boolean> {
    const resource = await graph(context, `/domains/${encodeURIComponent(name)}`, DOMAIN_SCOPES);
    return !!resource && sameId(resource.id, name) && (!mustBeVerified || resource.isVerified === true);
  }

  async function dnsTxt(context: TaskContext, group: string, name: string, value: string): Promise<boolean> {
    const resource = await arm(context, `${resourceId(group, "Microsoft.Network/dnsZones", name)}/TXT/@`, "2018-05-01");
    return !!resource && items(object(resource.properties).TXTRecords).some((record) => items(object(record).value).join("") === value);
  }

  async function staticWebsite(context: TaskContext, group: string, storage: string, origins: string[]): Promise<boolean> {
    const resource = await arm(context, `${resourceId(group, "Microsoft.Storage/storageAccounts", storage)}/blobServices/default`, "2025-08-01");
    const properties = object(resource?.properties);
    const website = object(properties.staticWebsite);
    return !!resource && website.enabled === true && website.indexDocument === "index.html" && website.errorDocument404Path === "index.html"
      && items(object(properties.cors).corsRules).some((value) => {
        const rule = object(value);
        return contains(rule.allowedOrigins, origins) && contains(rule.allowedMethods, ["GET", "HEAD", "OPTIONS", "PUT"])
          && contains(rule.allowedHeaders, ["*"]) && contains(rule.exposedHeaders, ["*"]) && rule.maxAgeInSeconds === 3600;
      });
  }

  async function application(context: TaskContext, clientId: string, name: string, redirects?: string[]): Promise<boolean> {
    const resource = await graph(context, `/applications(appId='${encodeURIComponent(clientId)}')?$select=appId,displayName,signInAudience,api,spa,requiredResourceAccess`);
    if (!resource || resource.appId !== clientId || resource.displayName !== name || resource.signInAudience !== "AzureADMyOrg") return false;
    if (!redirects) return true;
    if (!contains(object(resource.spa).redirectUris, redirects) || object(resource.api).requestedAccessTokenVersion !== 2) return false;
    // The permission IDs are resource-specific; compare them with the scopes published by each resource's SP.
    for (const [resourceAppId, scopes] of Object.entries(PRIVATE_INSTALLER_DELEGATED)) {
      const published = await graph(context, `/servicePrincipals?$filter=appId eq '${resourceAppId}'&$select=oauth2PermissionScopes`);
      if (!published || !Array.isArray(published.value)) throw new Error("Invalid delegated scope response");
      const permissions = object(items(resource.requiredResourceAccess).find((value) => object(value).resourceAppId === resourceAppId));
      const definitions = items(object(published.value[0]).oauth2PermissionScopes);
      const granted = items(permissions.resourceAccess);
      if (!scopes.every((scope) => {
        const definition = object(definitions.find((value) => object(value).value === scope && object(value).isEnabled === true));
        return typeof definition.id === "string" && granted.some((value) => object(value).id === definition.id && object(value).type === "Scope");
      })) return false;
    }
    return true;
  }

  async function installerApplication(context: TaskContext, group: string, storage: string, clientId: string, name: string): Promise<boolean> {
    const resource = await arm(context, resourceId(group, "Microsoft.Storage/storageAccounts", storage), "2023-01-01");
    const endpoint = object(object(resource?.properties).primaryEndpoints).web;
    return typeof endpoint === "string" && application(context, clientId, name, installerRedirectUris(endpoint.replace(/\/+$/, "")));
  }

  async function servicePrincipal(context: TaskContext, clientId: string): Promise<boolean> {
    const resource = await graph(context, `/servicePrincipals?$filter=appId eq '${encodeURIComponent(clientId)}'&$select=id,appId`);
    if (!resource || !Array.isArray(resource.value)) throw new Error("Invalid service principal response");
    return resource.value.some((value) => object(value).appId === clientId && typeof object(value).id === "string");
  }

  async function appInsights(context: TaskContext, group: string, name: string, workspaceId: string): Promise<boolean> {
    const resource = await arm(context, resourceId(group, "Microsoft.Insights/components", name), "2020-02-02");
    const properties = object(resource?.properties);
    return !!resource && locationMatches(resource, location) && provisioned(resource) && resource.kind === "web"
      && properties.Application_Type === "web" && sameId(properties.WorkspaceResourceId, workspaceId) && properties.DisableIpMasking === true;
  }

  async function table(context: TaskContext, group: string, storage: string, name: string): Promise<boolean> {
    const id = `${resourceId(group, "Microsoft.Storage/storageAccounts", storage)}/tableServices/default/tables/${name}`;
    const resource = await arm(context, id, "2023-01-01");
    return !!resource && sameId(resource.id, id);
  }

  async function webPubSub(context: TaskContext, group: string, name: string): Promise<boolean> {
    const resource = await arm(context, resourceId(group, "Microsoft.SignalRService/webPubSub", name), "2023-02-01");
    return !!resource && locationMatches(resource, location) && provisioned(resource) && object(resource.sku).name === "Free_F1" && object(resource.sku).capacity === 1;
  }

  async function hub(context: TaskContext, group: string, name: string, hubName: string): Promise<boolean> {
    const resource = await arm(context, `${resourceId(group, "Microsoft.SignalRService/webPubSub", name)}/hubs/${hubName}`, "2023-02-01");
    return !!resource && object(resource.properties).anonymousConnectPolicy === "deny";
  }

  async function plan(context: TaskContext, group: string, name: string): Promise<boolean> {
    const resource = await arm(context, resourceId(group, "Microsoft.Web/serverfarms", name), "2023-12-01");
    const sku = object(resource?.sku);
    return !!resource && locationMatches(resource, location) && provisioned(resource) && sku.name === "FC1"
      && sku.tier === "FlexConsumption" && object(resource.properties).reserved === true;
  }

  async function functionApp(context: TaskContext, group: string, name: string, planId: string, deploymentUrl: string, settings: Record<string, string>, origins: string[]): Promise<boolean> {
    const id = resourceId(group, "Microsoft.Web/sites", name);
    const resource = await arm(context, id, "2023-12-01");
    if (!resource) return false;
    const properties = object(resource.properties);
    const config = object(properties.functionAppConfig);
    const storage = object(object(config.deployment).storage);
    const runtime = object(config.runtime);
    const scale = object(config.scaleAndConcurrency);
    if (!locationMatches(resource, location) || !provisioned(resource) || resource.kind !== "functionapp,linux"
      || !systemAssignedIdentity(resource)
      || !sameId(properties.serverFarmId, planId) || storage.type !== "blobContainer" || storage.value !== deploymentUrl
      || object(storage.authentication).type !== "SystemAssignedIdentity" || runtime.name !== "node" || runtime.version !== "22"
      || scale.maximumInstanceCount !== 100 || scale.instanceMemoryMB !== 2048) return false;
    const web = await arm(context, `${id}/config/web`, "2023-12-01");
    if (!web || !contains(object(object(web.properties).cors).allowedOrigins, origins)) return false;
    // App settings use a read-only POST list operation, not an update.
    const configured = await arm(context, `${id}/config/appsettings/list`, "2023-12-01", "POST");
    return !!configured && Object.entries(settings).every(([key, value]) => {
      const saved = object(configured.properties)[key];
      return key === "ALLOWED_ORIGINS" ? contains(String(saved).split(","), origins) : saved === value;
    });
  }

  async function role(context: TaskContext, scope: string, principalId: string, roleName: string): Promise<boolean> {
    const roleId = RBAC_ROLE_IDS[roleName];
    if (!roleId || !principalId) throw new Error("Invalid role verification target");
    const token = await getToken(account(), ARM_SCOPES, tenantId);
    let path: string | null = `${scope}/providers/Microsoft.Authorization/roleAssignments?api-version=2022-04-01&$filter=assignedTo('${principalId}')`;
    const visited = new Set<string>();
    while (path) {
      if (visited.has(path)) throw new Error("Looping role verification response");
      visited.add(path);
      const page: unknown = await azFetch(token, ARM, path, { cache: "no-store", signal: AbortSignal.timeout(30_000) }, context.correlationId);
      if (!isObject(page) || !Array.isArray(page.value)) throw new Error("Invalid role verification response");
      if (page.value.some((value) => {
        const properties = object(object(value).properties);
        return sameId(properties.principalId, principalId) && sameId(properties.scope, scope)
          && typeof properties.roleDefinitionId === "string" && properties.roleDefinitionId.toLowerCase().endsWith(`/${roleId.toLowerCase()}`);
      })) return true;
      if (!page.nextLink) return false;
      if (typeof page.nextLink !== "string") throw new Error("Invalid role verification page");
      const next = new URL(page.nextLink, ARM);
      if (next.origin !== ARM) throw new Error("Unexpected role verification URL");
      path = `${next.pathname}${next.search}`;
    }
    return false;
  }

  async function credential(context: TaskContext, appObjectId: string, subject: string): Promise<boolean> {
    const resource = await graph(context, `/applications/${encodeURIComponent(appObjectId)}/federatedIdentityCredentials`);
    if (!resource || !Array.isArray(resource.value)) throw new Error("Invalid credential verification response");
    return resource.value.some((value) => {
      const saved = object(value);
      return saved.subject === subject && saved.issuer === "https://token.actions.githubusercontent.com"
        && contains(saved.audiences, ["api://AzureADTokenExchange"]);
    });
  }

  return { resourceGroup, workspace, diagnostics, storageAccount, container, deleteLock, dnsZone, domain, dnsTxt, staticWebsite,
    application, installerApplication, servicePrincipal, appInsights, table, webPubSub, hub, plan, functionApp, role, credential };
}
