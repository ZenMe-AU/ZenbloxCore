/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { InteractionRequiredAuthError } from "@azure/msal-browser";
import { azFetch, AzureHttpError, GRAPH } from "../../api/azureFetch";
import type { AppContext } from "../../appContext";
import { getToken } from "../../auth/msal";
import type { AzureAccount } from "../../types";

export const CONSENT_READ_SCOPE = "https://graph.microsoft.com/Directory.Read.All";

const RESOURCES: Readonly<Record<string, string>> = {
  "https://graph.microsoft.com": "00000003-0000-0000-c000-000000000000",
  "https://management.azure.com": "797f4846-ba00-4fd7-ba43-dac1f8f63013",
  "https://storage.azure.com": "e406a681-f3d4-42a8-90b6-c2b029497af1",
};
const GRAPH_RESOURCE = "https://graph.microsoft.com";
const OIDC_SCOPES = new Set(["openid", "profile", "email", "offline_access"]);

export type ConsentScope = Readonly<{ scope: string; resource: string; name: string }>;
type UserConsent = "available" | "consent-required" | "interaction-required";
type OrganisationConsent = "granted" | "missing" | "unverified";
export type ConsentResult = Readonly<{ scope: ConsentScope; user: UserConsent; organisation: OrganisationConsent }>;

export function collectConsentScopes(snapshot: ReturnType<AppContext["getSnapshot"]>): ConsentScope[] {
  const found = new Map<string, ConsentScope>();
  for (const card of Object.values(snapshot.cards)) {
    if (!card?.initialised) continue;
    const azure = card.permissions.azure;
    for (const raw of [...(azure?.tokenScopes ?? []), ...(azure?.resourceAccess?.appConsent ?? [])]) {
      if (OIDC_SCOPES.has(raw.toLowerCase())) continue;
      const full = raw.includes("://") ? raw : `${GRAPH_RESOURCE}/${raw}`;
      const url = new URL(full);
      if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !url.pathname.slice(1)) {
        throw new Error(`Invalid Azure delegated scope: ${raw}`);
      }
      const resource = url.origin.toLowerCase();
      const scope = `${resource}${url.pathname}`;
      found.set(scope.toLowerCase(), { scope, resource, name: url.pathname.slice(1) });
    }
  }
  return [...found.values()].sort((a, b) => a.scope.localeCompare(b.scope));
}

function consentRequired(error: InteractionRequiredAuthError): boolean {
  return error.errorCode === "consent_required" || error.subError === "consent_required"
    || error.errorMessage.includes("AADSTS65001");
}

async function userConsent(account: AzureAccount, tenantId: string, scope: string): Promise<UserConsent> {
  try {
    await getToken(account, [scope], tenantId);
    return "available";
  } catch (error) {
    if (!(error instanceof InteractionRequiredAuthError)) throw error;
    return consentRequired(error) ? "consent-required" : "interaction-required";
  }
}

type Grant = { consentType: string; resourceId: string; scope: string };

async function organisationGrants(account: AzureAccount, tenantId: string, clientId: string, resources: readonly string[]): Promise<Map<string, Set<string>> | null> {
  let token: string;
  try {
    token = await getToken(account, [CONSENT_READ_SCOPE], tenantId);
  } catch (error) {
    if (!(error instanceof InteractionRequiredAuthError)) throw error;
    console.warn("Organisation consent verification requires directory-read access.", error);
    return null;
  }
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(clientId)) throw new Error("Invalid Azure client ID");
  try {
    const resourceIds = new Map<string, string>();
    for (const resource of resources) {
      const appId = RESOURCES[resource];
      if (!appId) {
        console.warn(`Organisation consent cannot be verified for resource: ${resource}`);
        continue;
      }
      try {
        const principal = await azFetch(token, GRAPH, `/servicePrincipals(appId='${appId}')?$select=id`);
        if (typeof principal?.id !== "string") throw new Error(`Invalid service principal for ${resource}`);
        resourceIds.set(principal.id, resource);
      } catch (error) {
        if (!(error instanceof AzureHttpError) || error.status !== 404) throw error;
      }
    }

    const granted = new Map<string, Set<string>>();
    let path: string | null = `/servicePrincipals(appId='${clientId}')/oauth2PermissionGrants`;
    const visited = new Set<string>();
    while (path) {
      if (visited.has(path)) throw new Error("Repeated delegated consent pagination URL");
      visited.add(path);
      const page = await azFetch(token, GRAPH, path);
      if (!Array.isArray(page?.value)) throw new Error("Invalid delegated consent response");
      for (const grant of page.value as Grant[]) {
        if (typeof grant?.consentType !== "string" || typeof grant.resourceId !== "string" || typeof grant.scope !== "string") {
          throw new Error("Invalid delegated consent grant");
        }
        const resource = resourceIds.get(grant.resourceId);
        if (grant.consentType !== "AllPrincipals" || !resource) continue;
        const scopes = granted.get(resource) ?? new Set<string>();
        grant.scope.split(/\s+/).filter(Boolean).forEach((scope) => scopes.add(scope.toLowerCase()));
        granted.set(resource, scopes);
      }
      const next = page["@odata.nextLink"];
      if (next === undefined) path = null;
      else {
        if (typeof next !== "string") throw new Error("Invalid delegated consent pagination");
        const url = new URL(next);
        if (url.origin !== "https://graph.microsoft.com" || !url.pathname.startsWith("/v1.0/")) {
          throw new Error("Invalid delegated consent pagination URL");
        }
        path = `${url.pathname.slice("/v1.0".length)}${url.search}`;
      }
    }
    return granted;
  } catch (error) {
    if (!(error instanceof AzureHttpError) || error.status !== 403) throw error;
    console.warn("The signed-in user cannot verify organisation consent.", error);
    return null;
  }
}

export async function checkConsent(account: AzureAccount, tenantId: string, clientId: string, scopes: readonly ConsentScope[]): Promise<ConsentResult[]> {
  const [user, grants] = await Promise.all([
    Promise.all(scopes.map(({ scope }) => userConsent(account, tenantId, scope))),
    organisationGrants(account, tenantId, clientId, [...new Set(scopes.map(({ resource }) => resource))]),
  ]);
  return scopes.map((scope, index) => ({
    scope,
    user: user[index],
    organisation: !grants || !RESOURCES[scope.resource] ? "unverified" : grants.get(scope.resource)?.has(scope.name.toLowerCase()) ? "granted" : "missing",
  }));
}
