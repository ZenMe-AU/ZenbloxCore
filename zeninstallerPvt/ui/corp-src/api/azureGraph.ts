/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { getToken, hasScopeConsent } from "../auth/msal";
import { azFetch as gFetch, ARM, GRAPH } from "./azureFetch";
import {
  APP_SCOPES,
  ARM_SCOPES,
  DOMAIN_SCOPES,
  ORGANIZATION_SCOPES,
  GRANT_CONSENT_SCOPES,
  ACCESS_PASS_SCOPES,
  AUTH_METHODS_POLICY_SCOPES,
  GROUPS_SCOPES,
  ROLE_MANAGEMENT_SCOPES,
  ROLE_READ_SCOPES,
  USER_SCOPES,
  CLAIMS_POLICY_SCOPES,
} from "../config/azureConfig";
import { DIRECTORY_ROLE_IDS, RBAC_ROLE_IDS } from "../config/azureConfig";
import { deterministicUuid } from "../logic/crypto";
import { MissingAccessError } from "../logic/azureAccess";
import type { AzureAccount, AzureTenant } from "../types";

// ── Subscriptions ──────────────────────────────────────────────────────────────

export type Subscription = { id: string; displayName: string; tenantId: string };

/*
 * ARM's /subscriptions returns every subscription the signed-in identity can access —
 * including ones in OTHER tenants (via guest access or Lighthouse cross-tenant delegation)
 * — regardless of which tenant's authority the token was acquired against. Filter to the
 * tenant actually being targeted, so e.g. a guest account doesn't see subscriptions from
 * a different tenant mixed into this one's picker.
 */
export async function listSubscriptions(account: AzureAccount, overrideTenantId?: string): Promise<Subscription[]> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const data = await gFetch(token, ARM, "/subscriptions?api-version=2020-01-01");
  const targetTenantId = overrideTenantId || account.tenantId;
  return (data.value ?? [])
    .filter((s) => s.tenantId === targetTenantId && s.state === "Enabled")
    .map((s) => ({
      id: s.subscriptionId,
      displayName: s.displayName,
      tenantId: s.tenantId,
    }));
}

// ── Tenants ──────────────────────────────────────────────────────────────────────

/*
 * Lists tenants the signed-in identity can access. Needs an ARM token, so it throws
 * MSA_NEEDS_TENANT for personal accounts before a tenant is chosen — callers fall back to
 * the tenant IDs the account already exposes (AzureAccount.tenantProfiles).
 */
export async function listTenants(account: AzureAccount, overrideTenantId?: string): Promise<AzureTenant[]> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const data = await gFetch(token, ARM, "/tenants?api-version=2022-12-01");
  return (data.value ?? []).map((t: { tenantId: string; displayName?: string; defaultDomain?: string }) => ({
    tenantId: t.tenantId,
    displayName: t.displayName || t.defaultDomain || t.tenantId,
    defaultDomain: t.defaultDomain,
  }));
}

// ── App registration ───────────────────────────────────────────────────────────

export async function getExistingApp(account: AzureAccount, displayName: string, overrideTenantId?: string, signal?: AbortSignal): Promise<{ appId: string; id: string } | null> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const data = await gFetch(token, GRAPH, `/applications?$filter=displayName eq '${displayName}'&$select=appId,id`, { signal });
  return data.value?.[0] ? { appId: data.value[0].appId, id: data.value[0].id } : null;
}

// Reverse lookup: resolve an app registration's display name from its client (app) id.
export async function getAppNameByAppId(account: AzureAccount, appId: string, overrideTenantId?: string, signal?: AbortSignal): Promise<string | null> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const data = await gFetch(token, GRAPH, `/applications?$filter=appId eq '${appId}'&$select=displayName`, { signal });
  return data.value?.[0]?.displayName ?? null;
}

export async function createAppRegistration(
  account: AzureAccount,
  displayName: string,
  permissions: readonly string[],
  overrideTenantId?: string
): Promise<{ appId: string; id: string }> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const body: {
    displayName: string;
    signInAudience: string;
    requiredResourceAccess?: Array<{
      resourceAppId: string;
      resourceAccess: Array<{ id: string; type: "Role" }>;
    }>;
  } = {
    displayName,
    signInAudience: "AzureADMyOrg",
  };

  if (permissions.length > 0) {
    body.requiredResourceAccess = [
      {
        resourceAppId: "00000003-0000-0000-c000-000000000000",
        resourceAccess: permissions.map((id) => ({ id, type: "Role" })),
      },
    ];
  }

  const data = await gFetch(token, GRAPH, "/applications", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return { appId: data.appId, id: data.id };
}

/*
 * requiredResourceAccess identifies a permission by guid, and those differ per resource and per
 * cloud — so they are read off each resource's own service principal by name rather than hardcoded.
 */
async function delegatedScopeIds(token: string, resourceAppId: string, scopeNames: readonly string[]) {
  const data = await gFetch(token, GRAPH, `/servicePrincipals?$filter=appId eq '${resourceAppId}'&$select=oauth2PermissionScopes`);
  const published: { id: string; value: string }[] = data.value?.[0]?.oauth2PermissionScopes ?? [];
  return scopeNames.map((wanted) => {
    const scope = published.find((p) => p.value === wanted);
    if (!scope) throw new Error(`${resourceAppId} publishes no delegated scope named "${wanted}"`);
    return { id: scope.id, type: "Scope" as const };
  });
}

// A browser app signing in users: delegated permissions only, and redirect URIs under "spa" so the
// authorization code flow with PKCE is allowed without a client secret.
export async function createSpaAppRegistration(
  account: AzureAccount,
  displayName: string,
  redirectUris: string[],
  delegated: Record<string, readonly string[]>,
  overrideTenantId?: string
): Promise<{ appId: string; id: string }> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const requiredResourceAccess = await Promise.all(
    Object.entries(delegated).map(async ([resourceAppId, scopes]) => ({
      resourceAppId,
      resourceAccess: await delegatedScopeIds(token, resourceAppId, scopes),
    }))
  );

  const data = await gFetch(token, GRAPH, "/applications", {
    method: "POST",
    body: JSON.stringify({
      displayName,
      signInAudience: "AzureADMyOrg",
      api: { requestedAccessTokenVersion: 2 },
      spa: { redirectUris },
      requiredResourceAccess,
    }),
  });
  return { appId: data.appId, id: data.id };
}

// ── Service principal ──────────────────────────────────────────────────────────

// read-only lookup cannot prove write access; Graph authorizes each create, so replace with a safe write check if available.
export async function ensureServicePrincipalAccess(account: AzureAccount, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId, true);
  const data = await gFetch(token, GRAPH, "/servicePrincipals?$top=1&$select=id", { cache: "no-store" });
  if (!data || !Array.isArray(data.value) || data.value.some((principal: { id?: unknown }) => typeof principal?.id !== "string")) {
    throw new Error("Microsoft Graph returned an invalid service-principal access response.");
  }
}

// A second site means a second origin, so the uri is appended rather than replacing what is registered.
export async function ensureSpaRedirectUri(account: AzureAccount, appObjectId: string, redirectUri: string, overrideTenantId?: string): Promise<boolean> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const app = await gFetch(token, GRAPH, `/applications/${appObjectId}?$select=spa`);
  const registered: string[] = app?.spa?.redirectUris ?? [];
  if (registered.includes(redirectUri)) return false;
  await gFetch(token, GRAPH, `/applications/${appObjectId}`, {
    method: "PATCH",
    body: JSON.stringify({ spa: { redirectUris: [...registered, redirectUri] } }),
  });
  return true;
}

export async function getExistingSP(account: AzureAccount, appId: string, overrideTenantId?: string, signal?: AbortSignal): Promise<{ id: string } | null> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const data = await gFetch(token, GRAPH, `/servicePrincipals?$filter=appId eq '${appId}'&$select=id`, { signal });
  return data.value?.[0] ? { id: data.value[0].id } : null;
}

export async function createServicePrincipal(account: AzureAccount, appId: string, overrideTenantId?: string): Promise<{ id: string }> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const res = await fetch(`${GRAPH}/servicePrincipals`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ appId }),
  });
  if (res.status === 409) {
    // SP already exists — fetch it
    const existing = await getExistingSP(account, appId, overrideTenantId);
    if (existing) return existing;
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} /servicePrincipals: ${body}`);
  }
  const data = await res.json();
  return { id: data.id };
}

// ── Federated credentials ──────────────────────────────────────────────────────

// A subject without its owner and repo IDs, e.g. repo:org/repo:environment:test.
const withoutIds = (subject: string) => subject.replace(/@\d+/g, "");

// Resolves to whether a credential was created or repointed; false means one with this subject already existed.
export async function ensureFederatedCredential(
  account: AzureAccount,
  appObjectId: string,
  name: string,
  subject: string,
  overrideTenantId?: string
): Promise<boolean> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const existing = await gFetch(token, GRAPH, `/applications/${appObjectId}/federatedIdentityCredentials`);
  const credentials: { id: string; name: string; subject: string }[] = existing?.value ?? [];
  if (credentials.some((credential) => credential.subject === subject)) return false;
  const sameName = credentials.find((credential) => credential.name === name);
  if (sameName) {
    if (withoutIds(sameName.subject) !== withoutIds(subject)) {
      throw new Error(`The federated credential ${name} already links ${sameName.subject}. Remove or rename it in Entra, then try again.`);
    }
    await gFetch(token, GRAPH, `/applications/${appObjectId}/federatedIdentityCredentials/${sameName.id}`, {
      method: "PATCH",
      body: JSON.stringify({ subject }),
    });
    return true;
  }
  await gFetch(token, GRAPH, `/applications/${appObjectId}/federatedIdentityCredentials`, {
    method: "POST",
    body: JSON.stringify({
      name,
      issuer: "https://token.actions.githubusercontent.com",
      subject,
      audiences: ["api://AzureADTokenExchange"],
    }),
  });
  return true;
}

// ── RBAC roles (ARM) ──────────────────────────────────────────────────────────

// Whether the principal already holds `roleName` on the subscription (read-only check).
export async function hasRbacRole(
  account: AzureAccount,
  subscriptionId: string,
  principalId: string,
  roleName: string,
  overrideTenantId?: string
): Promise<boolean> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const roleId = RBAC_ROLE_IDS[roleName];
  const existing = await gFetch(
    token,
    ARM,
    `/subscriptions/${subscriptionId}/providers/Microsoft.Authorization/roleAssignments?api-version=2022-04-01&$filter=assignedTo('${principalId}')`
  );
  return !!existing?.value?.some((a: { properties: { roleDefinitionId: string } }) =>
    a.properties.roleDefinitionId.toLowerCase().endsWith(roleId.toLowerCase())
  );
}

export async function ensureRbacRole(
  account: AzureAccount,
  subscriptionId: string,
  spObjectId: string,
  roleName: string,
  overrideTenantId?: string
): Promise<void> {
  if (await hasRbacRole(account, subscriptionId, spObjectId, roleName, overrideTenantId)) return;

  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const scope = `/subscriptions/${subscriptionId}`;
  const roleId = RBAC_ROLE_IDS[roleName];
  const assignmentName = await deterministicUuid(scope, roleId, spObjectId);
  await gFetch(token, ARM, `${scope}/providers/Microsoft.Authorization/roleAssignments/${assignmentName}?api-version=2022-04-01`, {
    method: "PUT",
    body: JSON.stringify({
      properties: {
        roleDefinitionId: `/providers/Microsoft.Authorization/roleDefinitions/${roleId}`,
        principalId: spObjectId,
        principalType: "ServicePrincipal",
      },
    }),
  });
}

// ── Admin consent ──────────────────────────────────────────────────────────────

// The Graph application-permission ids already assigned to this service principal.
export async function listAppRoleAssignments(account: AzureAccount, spObjectId: string, overrideTenantId?: string): Promise<string[]> {
  const token = await getToken(account, GRANT_CONSENT_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/servicePrincipals/${spObjectId}/appRoleAssignments?$select=appRoleId`);
  return (data?.value ?? []).map((a: { appRoleId: string }) => a.appRoleId);
}

export async function grantAdminConsent(account: AzureAccount, spObjectId: string, permissions: readonly string[], overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, GRANT_CONSENT_SCOPES, overrideTenantId);

  const graphSP = await gFetch(token, GRAPH, "/servicePrincipals?$filter=appId eq '00000003-0000-0000-c000-000000000000'&$select=id");
  const graphSpId = graphSP?.value?.[0]?.id;
  if (!graphSpId) throw new Error("Microsoft Graph service principal not found in tenant");

  for (const permId of permissions) {
    await gFetch(token, GRAPH, `/servicePrincipals/${spObjectId}/appRoleAssignments`, {
      method: "POST",
      body: JSON.stringify({ principalId: spObjectId, resourceId: graphSpId, appRoleId: permId }),
    }).catch((err: Error) => {
      if (!err.message.includes("already exists") && !err.message.includes("409")) throw err;
    });
  }
}

// ── Revoke delegated permission grants ────────────────────────────────────────

export async function revokeOAuth2Grants(account: AzureAccount, appClientId: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const spRes = await gFetch(token, GRAPH, `/servicePrincipals?$filter=appId eq '${appClientId}'&$select=id`);
  const spId: string | undefined = spRes?.value?.[0]?.id;
  if (!spId) return;
  const grantsRes = await gFetch(token, GRAPH, `/oauth2PermissionGrants?$filter=clientId eq '${spId}'`);
  const ids: string[] = (grantsRes?.value ?? []).map((g: { id: string }) => g.id);
  await Promise.all(ids.map((id) => gFetch(token, GRAPH, `/oauth2PermissionGrants/${id}`, { method: "DELETE" }).catch(() => {})));
}

// ── Entra custom domains ──────────────────────────────────────────────────────
/*
 * All use DOMAIN_SCOPES (incremental consent) — first call may throw
 * interaction_required until the user consents to Domain.ReadWrite.All.
 */

export type EntraDomain = { id: string; isVerified: boolean; isDefault: boolean };
export type VerifiedDomain = { name: string; isDefault: boolean; isInitial: boolean };

export async function listVerifiedDomains(account: AzureAccount, overrideTenantId?: string): Promise<VerifiedDomain[]> {
  const token = await getToken(account, DOMAIN_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, "/domains?$select=id,isVerified,isDefault,isInitial");
  return (data?.value ?? [])
    .filter((d: { isVerified: boolean }) => d.isVerified)
    .map((d: { id: string; isDefault: boolean; isInitial: boolean }) => ({
      name: d.id,
      isDefault: d.isDefault,
      isInitial: d.isInitial,
    }));
}

export async function listVerifiedDomainsViaOrganization(account: AzureAccount, overrideTenantId?: string): Promise<VerifiedDomain[]> {
  const token = await getToken(account, ORGANIZATION_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, "/organization?$select=verifiedDomains");
  return data?.value?.[0]?.verifiedDomains ?? [];
}

// P1 allows role-assignable groups; P2 adds PIM. "Warning" is an expired licence still in its grace period.
export type EntraLicence = "none" | "p1" | "p2";
const ENTRA_ID_P1_PLAN = "41781fb2-bc02-4b7c-bd55-b576c07bb09d";
const ENTRA_ID_P2_PLAN = "eec0eb4f-6444-4f95-aba0-50c24d67f998";
export function entraLicenceFromPlans(plans: { servicePlanId: string; capabilityStatus: string }[]): EntraLicence {
  const active = new Set(plans.filter((p) => p.capabilityStatus === "Enabled" || p.capabilityStatus === "Warning").map((p) => p.servicePlanId));
  return active.has(ENTRA_ID_P2_PLAN) ? "p2" : active.has(ENTRA_ID_P1_PLAN) ? "p1" : "none";
}
export async function getEntraLicence(account: AzureAccount, overrideTenantId?: string): Promise<EntraLicence> {
  const token = await getToken(account, ORGANIZATION_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, "/organization?$select=assignedPlans");
  return entraLicenceFromPlans(data?.value?.[0]?.assignedPlans ?? []);
}

export async function getEntraDomain(account: AzureAccount, domainName: string, overrideTenantId?: string): Promise<EntraDomain | null> {
  const token = await getToken(account, DOMAIN_SCOPES, overrideTenantId);
  try {
    const data = await gFetch(token, GRAPH, `/domains/${domainName}`);
    return { id: data.id, isVerified: !!data.isVerified, isDefault: !!data.isDefault };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("404")) return null;
    throw err;
  }
}

export async function createEntraDomain(account: AzureAccount, domainName: string, overrideTenantId?: string): Promise<EntraDomain> {
  const token = await getToken(account, DOMAIN_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, "/domains", { method: "POST", body: JSON.stringify({ id: domainName }) });
  return { id: data.id, isVerified: !!data.isVerified, isDefault: !!data.isDefault };
}

// Returns the TXT verification token (e.g. "MS=ms12345678") for an unverified domain.
export async function getDomainVerificationTxt(account: AzureAccount, domainName: string, overrideTenantId?: string): Promise<string | null> {
  const token = await getToken(account, DOMAIN_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/domains/${domainName}/verificationDnsRecords`);
  const txt = (data.value ?? []).find((r: { recordType?: string; text?: string }) => r.recordType?.toLowerCase() === "txt");
  return txt?.text ?? null;
}

// Triggers domain verification. Throws if the DNS record hasn't propagated yet.
export async function verifyEntraDomain(account: AzureAccount, domainName: string, overrideTenantId?: string): Promise<EntraDomain> {
  const token = await getToken(account, DOMAIN_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/domains/${domainName}/verify`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return { id: data.id, isVerified: !!data.isVerified, isDefault: !!data.isDefault };
}

// Makes the domain the tenant's primary (default) domain. Requires the domain to be verified.
export async function setPrimaryEntraDomain(account: AzureAccount, domainName: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, DOMAIN_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, `/domains/${domainName}`, { method: "PATCH", body: JSON.stringify({ isDefault: true }) });
}

// ── Access Pass ─────────────────────────────────────────────────────────────────

export type EntraUser = { id: string; displayName: string; userPrincipalName: string };
export type SignedInUserMembership = { userType?: string; userPrincipalName?: string };

export function isInternalTenantMember(user: SignedInUserMembership): boolean {
  return user.userType === "Member" && !user.userPrincipalName?.toUpperCase().includes("#EXT#");
}

// Only members without EXT is treated as internal staff.
export async function isSignedInUserInternalMember(account: AzureAccount, overrideTenantId?: string, signal?: AbortSignal): Promise<boolean> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const user: SignedInUserMembership = await gFetch(token, GRAPH, "/me?$select=userType,userPrincipalName", { signal });
  if (!user?.userType || !user.userPrincipalName) throw new Error("Graph did not return the signed-in user's type and user principal name");
  return isInternalTenantMember(user);
}

export type TemporaryAccessPass = {
  id: string;
  temporaryAccessPass: string;
  startDateTime?: string;
  lifetimeInMinutes?: number;
  isUsableOnce?: boolean;
};

export type GraphAuthMethod = {
  id: string;
  "@odata.type"?: string;
};

// List Entra users managed by the signed-in user (direct reports) — populates the Access Pass user picker.
export async function listUsersManagedBySignedInUser(account: AzureAccount, overrideTenantId?: string): Promise<EntraUser[]> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  const users = await gFetch(token, GRAPH, "/me/directReports/microsoft.graph.user?$select=id,displayName,userPrincipalName");

  return (users.value ?? [])
    .map((u: { id: string; displayName?: string; userPrincipalName?: string; mail?: string }) => ({
      id: u.id,
      displayName: u.displayName ?? u.userPrincipalName ?? u.mail ?? u.id,
      userPrincipalName: u.userPrincipalName ?? u.mail ?? "",
    }))
    .sort((a: EntraUser, b: EntraUser) => a.displayName.localeCompare(b.displayName));
}

async function getUniqueAccessPassGroupId(token: string, groupName: string, signal?: AbortSignal): Promise<string> {
  const filter = `displayName eq '${groupName.replace(/'/g, "''")}'`;
  const groups: { value?: { id: string }[]; "@odata.nextLink"?: string } =
    await gFetch(token, GRAPH, `/groups?$filter=${encodeURIComponent(filter)}&$select=id&$top=2`, { signal });
  if (!Array.isArray(groups?.value)) throw new Error("Graph returned an invalid group list");
  if (!groups.value.length) throw new Error(`The ${groupName} group was not found in this tenant.`);
  if (groups.value.length !== 1 || groups["@odata.nextLink"]) throw new Error(`More than one ${groupName} group was found in this tenant.`);
  const groupId = groups.value[0].id;
  if (!groupId) throw new Error(`The ${groupName} group has no ID`);
  return groupId;
}

export async function isSignedInUserInAccessPassGroup(account: AzureAccount, groupName: string, overrideTenantId?: string, signal?: AbortSignal): Promise<boolean> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const groupId = await getUniqueAccessPassGroupId(token, groupName, signal);
  const membership: { value?: string[] } = await gFetch(token, GRAPH, "/me/checkMemberGroups", {
    method: "POST", body: JSON.stringify({ groupIds: [groupId] }), signal,
  });
  if (!Array.isArray(membership?.value)) throw new Error("Graph returned an invalid group membership result");
  return membership.value.includes(groupId);
}

// Access Pass V2 lists internal normal direct reports and second-level adm_ group members.
export async function listAccessPassManagedUsers(account: AzureAccount, groupName: string, overrideTenantId?: string, signal?: AbortSignal): Promise<EntraUser[]> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const groupId = await getUniqueAccessPassGroupId(token, groupName, signal);

  const directReports = async (path: string): Promise<(EntraUser & SignedInUserMembership)[]> => {
    const users: (EntraUser & SignedInUserMembership)[] = [];
    let next: string | null = path;
    while (next) {
      const page: { value?: { id: string; displayName?: string; userPrincipalName?: string; userType?: string }[]; "@odata.nextLink"?: string } =
        await gFetch(token, GRAPH, next, { signal });
      if (!Array.isArray(page?.value)) throw new Error("Graph returned an invalid direct reports list");
      users.push(...page.value.map((user) => ({
        id: user.id,
        displayName: user.displayName ?? user.userPrincipalName ?? user.id,
        userPrincipalName: user.userPrincipalName ?? "",
        userType: user.userType,
      })));
      const link = page["@odata.nextLink"];
      if (link && !link.startsWith(`${GRAPH}/`)) throw new Error("Graph returned an unexpected direct reports URL");
      next = link ? link.slice(GRAPH.length) : null;
    }
    return users;
  };
  const select = "directReports/microsoft.graph.user?$select=id,displayName,userPrincipalName,userType";
  const managers = await directReports(`/me/${select}`);
  const candidates = new Map<string, EntraUser>();
  const eligible = new Map<string, EntraUser>();
  for (const user of managers) {
    if (user.userPrincipalName && !/^adm_/i.test(user.userPrincipalName) && isInternalTenantMember(user)) eligible.set(user.id, user);
  }
  for (let i = 0; i < managers.length; i += 10) {
    const reports = await Promise.all(managers.slice(i, i + 10).map((manager) => directReports(`/users/${encodeURIComponent(manager.id)}/${select}`)));
    for (const user of reports.flat()) {
      if (/^adm_/i.test(user.userPrincipalName)) candidates.set(user.id, user);
    }
  }
  const users = [...candidates.values()];
  for (let i = 0; i < users.length; i += 10) {
    const batch = users.slice(i, i + 10);
    const memberships = await Promise.all(batch.map((user) => gFetch(token, GRAPH, `/users/${encodeURIComponent(user.id)}/checkMemberGroups`, {
      method: "POST", body: JSON.stringify({ groupIds: [groupId] }), signal,
    })));
    for (const [index, membership] of memberships.entries()) {
      if (!Array.isArray(membership?.value)) throw new Error("Graph returned an invalid group membership result");
      if (membership.value.includes(groupId)) eligible.set(batch[index].id, batch[index]);
    }
  }
  return [...eligible.values()]
    .map(({ id, displayName, userPrincipalName }) => ({ id, displayName, userPrincipalName }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

const TAP_POLICY_PATH = "/policies/authenticationMethodsPolicy/authenticationMethodConfigurations/TemporaryAccessPass";

// Ensures the tenant's authentication methods policy allows Temporary Access Pass, enabling
// it (without touching includeTargets/excludeTargets/lifetime settings) if currently
// disabled. Returns true if it needed to be enabled, false if it already was.
export async function ensureTemporaryAccessPassEnabled(account: AzureAccount, overrideTenantId?: string): Promise<boolean> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, TAP_POLICY_PATH);
  if (data.state === "enabled") return false;
  await gFetch(token, GRAPH, TAP_POLICY_PATH, {
    method: "PATCH",
    body: JSON.stringify({
      "@odata.type": "#microsoft.graph.temporaryAccessPassAuthenticationMethodConfiguration",
      state: "enabled",
    }),
  });
  return true;
}

const FIDO2_POLICY_PATH = "/policies/authenticationMethodsPolicy/authenticationMethodConfigurations/Fido2";

// Lets users register passkeys (FIDO2), enabling the method if it's off; who it targets and which keys it allows stay as they are.
// Returns true if it needed to be enabled, false if it already was.
export async function ensureFido2Enabled(account: AzureAccount, overrideTenantId?: string): Promise<boolean> {
  const token = await getToken(account, AUTH_METHODS_POLICY_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, FIDO2_POLICY_PATH);
  if (data.state === "enabled") return false;
  await gFetch(token, GRAPH, FIDO2_POLICY_PATH, {
    method: "PATCH",
    body: JSON.stringify({ "@odata.type": "#microsoft.graph.fido2AuthenticationMethodConfiguration", state: "enabled" }),
  });
  return true;
}

export async function listUserAuthenticationMethods(account: AzureAccount, userId: string, overrideTenantId?: string): Promise<GraphAuthMethod[]> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  // Do not use @odata.type in $select; Graph rejects it in select/expand expressions.
  const data = await gFetch(token, GRAPH, `/users/${userId}/authentication/methods`);
  return (data?.value ?? []) as GraphAuthMethod[];
}

export async function deleteUserAuthenticationMethod(account: AzureAccount, deletePath: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, deletePath, { method: "DELETE" });
}

export async function resetUserPassword(account: AzureAccount, userId: string, newPassword: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  const maxAttempts = 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await gFetch(token, GRAPH, `/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({
          passwordProfile: {
            password: newPassword,
            forceChangePasswordNextSignIn: false,
            forceChangePasswordNextSignInWithMfa: false,
          },
        }),
      });
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      const retryable = msg.includes("409") && (msg.includes("Directory_ConcurrencyViolation") || msg.includes("concurrent requests"));

      if (!retryable || attempt === maxAttempts) {
        throw err;
      }

      const delayMs = 400 * attempt;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

// Creates a Temporary Access Pass for a user (requires delegated UserAuthenticationMethod.ReadWrite.All).
export async function createTemporaryAccessPassForUser(account: AzureAccount, userId: string, overrideTenantId?: string): Promise<TemporaryAccessPass> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  const maxAttempts = 4;
  let data: {
    id: string;
    temporaryAccessPass: string;
    startDateTime?: string;
    lifetimeInMinutes?: number;
    isUsableOnce?: boolean;
  } | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      data = await gFetch(token, GRAPH, `/users/${userId}/authentication/temporaryAccessPassMethods`, {
        method: "POST",
        body: JSON.stringify({
          isUsableOnce: true,
          lifetimeInMinutes: 60,
        }),
      });
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      const retryable = msg.includes("409") && (msg.toLowerCase().includes("conflict") || msg.includes("concurrent requests"));

      if (!retryable || attempt === maxAttempts) {
        throw err;
      }

      const delayMs = 400 * attempt;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  if (!data) {
    throw new Error("Failed to create Temporary Access Pass");
  }

  return {
    id: data.id,
    temporaryAccessPass: data.temporaryAccessPass,
    startDateTime: data.startDateTime,
    lifetimeInMinutes: data.lifetimeInMinutes,
    isUsableOnce: data.isUsableOnce,
  };
}

// Checks whether a previously-created Temporary Access Pass method still exists for a user.
export async function temporaryAccessPassMethodExists(account: AzureAccount, userId: string, methodId: string, overrideTenantId?: string): Promise<boolean> {
  try {
    const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
    await gFetch(token, GRAPH, `/users/${userId}/authentication/temporaryAccessPassMethods/${methodId}?$select=id`);
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("404")) return false;
    throw err;
  }
}

// ── Entra security groups ──────────────────────────────────────────────────────

export type EntraGroup = { id: string; displayName: string; description: string };

// list — client-side sorted (matches listUsersManagedBySignedInUser's own client-side sort,
// avoids $orderby's ConsistencyLevel:eventual header requirement on directory objects).
export async function listGroups(account: AzureAccount, overrideTenantId?: string): Promise<EntraGroup[]> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, "/groups?$select=id,displayName,description&$top=999");
  return (data.value ?? [])
    .map((g: { id: string; displayName?: string; description?: string }) => ({
      id: g.id,
      displayName: g.displayName ?? g.id,
      description: g.description ?? "",
    }))
    .sort((a: EntraGroup, b: EntraGroup) => a.displayName.localeCompare(b.displayName));
}

// The groups (only, not admin units/directory roles) this group is itself a member of —
// i.e. its PARENT groups. Powers "Member of" without listing every group's members.
export async function getGroupParents(account: AzureAccount, groupId: string, overrideTenantId?: string): Promise<EntraGroup[]> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/groups/${groupId}/memberOf/microsoft.graph.group?$select=id,displayName,description`);
  return (data.value ?? []).map((g: { id: string; displayName?: string; description?: string }) => ({
    id: g.id,
    displayName: g.displayName ?? g.id,
    description: g.description ?? "",
  }));
}

export async function updateGroup(
  account: AzureAccount,
  groupId: string,
  patch: { displayName?: string; description?: string },
  overrideTenantId?: string
): Promise<void> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, `/groups/${groupId}`, { method: "PATCH", body: JSON.stringify(patch) });
}

// Removes a member (user or group) from a group — the inverse of addGroupMember.
export async function removeGroupMember(account: AzureAccount, groupId: string, memberObjectId: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, `/groups/${groupId}/members/${memberObjectId}/$ref`, { method: "DELETE" });
}

// Permanently deletes the group. Irreversible — callers must confirm with the user first.
export async function deleteGroup(account: AzureAccount, groupId: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, `/groups/${groupId}`, { method: "DELETE" });
}

// Group display names aren't unique in Entra, so this — not a POST-and-catch-409 — is the
// only reliable way to avoid creating duplicate groups on a repeat sync.
export async function getGroupByName(account: AzureAccount, displayName: string, overrideTenantId?: string): Promise<EntraGroup | null> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/groups?$filter=displayName eq '${displayName}'&$select=id,displayName,description`);
  const g = data.value?.[0];
  return g ? { id: g.id, displayName: g.displayName, description: g.description ?? "" } : null;
}

export async function createGroup(
  account: AzureAccount,
  // isAssignableToRole cannot be changed later, so a group that may ever hold a directory role
  // has to be born with it. Setting it also requires the caller to be a privileged role admin.
  params: { displayName: string; description: string; mailNickname: string; isAssignableToRole?: boolean },
  overrideTenantId?: string
): Promise<EntraGroup> {
  const token = await getToken(account, params.isAssignableToRole ? [...GROUPS_SCOPES, ...ROLE_MANAGEMENT_SCOPES] : GROUPS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, "/groups", {
    method: "POST",
    body: JSON.stringify({
      displayName: params.displayName,
      description: params.description,
      mailNickname: params.mailNickname,
      mailEnabled: false,
      securityEnabled: true,
      ...(params.isAssignableToRole && { isAssignableToRole: true }),
    }),
  });
  return { id: data.id, displayName: data.displayName, description: data.description ?? params.description };
}

// Works for both a user-in-group and a group-in-group member (both are directoryObjects).
export async function addGroupMember(account: AzureAccount, groupId: string, memberObjectId: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, `/groups/${groupId}/members/$ref`, {
    method: "POST",
    body: JSON.stringify({ "@odata.id": `${GRAPH}/directoryObjects/${memberObjectId}` }),
  });
}

// Uses the checkMemberGroups action (not a members/{id} GET, which Graph doesn't support for
// this navigation property) — the documented way to test membership without listing everyone.
export async function isGroupMember(account: AzureAccount, groupId: string, memberObjectId: string, overrideTenantId?: string): Promise<boolean> {
  const token = await getToken(account, GROUPS_SCOPES, overrideTenantId);
  const data = await gFetch(token, GRAPH, `/directoryObjects/${memberObjectId}/checkMemberGroups`, {
    method: "POST",
    body: JSON.stringify({ groupIds: [groupId] }),
  });
  return !!(data?.value ?? []).includes(groupId);
}

// ── PIM for Entra roles ───────────────────────────────────────────────────────

/*
 * Eligible, not active: members of the group hold nothing until they activate the role, and the
 * activation expires. Reading it back is a plain filter; creating it goes through a request object.
 */
export async function hasRoleEligibility(account: AzureAccount, principalId: string, roleDefinitionId: string, overrideTenantId?: string): Promise<boolean> {
  const token = await getToken(account, ROLE_MANAGEMENT_SCOPES, overrideTenantId);
  const filter = `principalId eq '${principalId}' and roleDefinitionId eq '${roleDefinitionId}'`;
  const data = await gFetch(token, GRAPH, `/roleManagement/directory/roleEligibilitySchedules?$filter=${encodeURIComponent(filter)}`);
  return (data?.value ?? []).length > 0;
}

export async function ensureRoleEligibility(
  account: AzureAccount,
  principalId: string,
  roleDefinitionId: string,
  justification: string,
  overrideTenantId?: string
): Promise<"created" | "exists"> {
  if (await hasRoleEligibility(account, principalId, roleDefinitionId, overrideTenantId)) return "exists";

  const token = await getToken(account, ROLE_MANAGEMENT_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, "/roleManagement/directory/roleEligibilityScheduleRequests", {
    method: "POST",
    body: JSON.stringify({
      action: "adminAssign",
      justification,
      roleDefinitionId,
      principalId,
      directoryScopeId: "/",
      scheduleInfo: { startDateTime: new Date().toISOString(), expiration: { type: "noExpiration" } },
    }),
  });
  return "created";
}

// Active, not eligible: members hold the role without activating it in PIM.
export async function ensureDirectoryRoleAssignment(
  account: AzureAccount,
  principalId: string,
  roleDefinitionId: string,
  overrideTenantId?: string
): Promise<"created" | "exists"> {
  const token = await getToken(account, ROLE_MANAGEMENT_SCOPES, overrideTenantId);
  const filter = `principalId eq '${principalId}' and roleDefinitionId eq '${roleDefinitionId}'`;
  const data = await gFetch(token, GRAPH, `/roleManagement/directory/roleAssignments?$filter=${encodeURIComponent(filter)}`);
  if ((data?.value ?? []).length > 0) return "exists";
  await gFetch(token, GRAPH, "/roleManagement/directory/roleAssignments", {
    method: "POST",
    body: JSON.stringify({ principalId, roleDefinitionId, directoryScopeId: "/" }),
  });
  return "created";
}

// PIM: the principal is eligible and activates the role when needed. Needs Entra ID P2.
export async function ensureDirectoryRoleEligibility(
  account: AzureAccount,
  principalId: string,
  roleDefinitionId: string,
  overrideTenantId?: string
): Promise<"created" | "exists"> {
  const token = await getToken(account, ROLE_MANAGEMENT_SCOPES, overrideTenantId);
  const filter = `principalId eq '${principalId}' and roleDefinitionId eq '${roleDefinitionId}'`;
  const data = await gFetch(token, GRAPH, `/roleManagement/directory/roleEligibilitySchedules?$filter=${encodeURIComponent(filter)}`);
  if ((data?.value ?? []).length > 0) return "exists";
  await gFetch(token, GRAPH, "/roleManagement/directory/roleEligibilityScheduleRequests", {
    method: "POST",
    body: JSON.stringify({
      action: "adminAssign",
      justification: "Set up by ZenInstaller",
      principalId,
      roleDefinitionId,
      directoryScopeId: "/",
      scheduleInfo: { startDateTime: new Date().toISOString(), expiration: { type: "noExpiration" } },
    }),
  });
  return "created";
}

// ── Users ─────────────────────────────────────────────────────────────────────

export type EntraUserRef = { id: string; userPrincipalName: string };

// A filter rather than GET /users/{upn}, so a missing user is null instead of a 404. The name and employee ID tell who it is.
export async function getUserByUpn(account: AzureAccount, upn: string, overrideTenantId?: string): Promise<(EntraUser & { employeeId: string | null }) | null> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  const filter = `userPrincipalName eq '${upn.replace(/'/g, "''")}'`;
  const data = await gFetch(token, GRAPH, `/users?$filter=${encodeURIComponent(filter)}&$select=id,displayName,userPrincipalName,employeeId`);
  const u = data?.value?.[0];
  return u ? { id: u.id, displayName: u.displayName ?? u.userPrincipalName, userPrincipalName: u.userPrincipalName, employeeId: u.employeeId ?? null } : null;
}

// Graph requires a password; nobody is shown it, since the account's first sign-in uses a Temporary Access Pass.
export async function createUser(
  account: AzureAccount,
  params: { userPrincipalName: string; displayName: string; givenName: string; surname: string; mobilePhone?: string; employeeId?: string; mailNickname: string; password: string },
  overrideTenantId?: string
): Promise<EntraUserRef> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  const { password, ...profile } = params;
  const data = await gFetch(token, GRAPH, "/users", {
    method: "POST",
    body: JSON.stringify({ accountEnabled: true, ...profile, passwordProfile: { password, forceChangePasswordNextSignIn: true } }),
  });
  return { id: data.id, userPrincipalName: data.userPrincipalName };
}

// Users whose name or UPN starts with the query, for the manager picker.
export async function searchUsers(account: AzureAccount, query: string, overrideTenantId?: string): Promise<EntraUser[]> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  const q = query.replace(/'/g, "''");
  const filter = `startswith(displayName,'${q}') or startswith(userPrincipalName,'${q}')`;
  const data = await gFetch(token, GRAPH, `/users?$filter=${encodeURIComponent(filter)}&$select=id,displayName,userPrincipalName&$top=10`);
  return (data?.value ?? []).map((u: { id: string; displayName?: string; userPrincipalName: string }) => ({
    id: u.id,
    displayName: u.displayName ?? u.userPrincipalName,
    userPrincipalName: u.userPrincipalName,
  }));
}

// The signed-in user as that tenant sees them; a guest there has its own id.
export async function getSignedInUser(account: AzureAccount, overrideTenantId?: string): Promise<EntraUser> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  const u: { id: string; displayName?: string; userPrincipalName: string } = await gFetch(token, GRAPH, "/me?$select=id,displayName,userPrincipalName");
  return { id: u.id, displayName: u.displayName ?? u.userPrincipalName, userPrincipalName: u.userPrincipalName };
}

export type AdminAccount = EntraUser & { manager: string | null; managerId: string | null; employeeId: string | null }; // manager is the manager's display name.
export type AdminPair = { user: AdminAccount; privileged: AdminAccount };

// Every page of users matching the filter, with their manager's name.
async function listUsersWithManager(token: string, filter: string): Promise<AdminAccount[]> {
  const users: AdminAccount[] = [];
  let path: string | null = `/users?$filter=${encodeURIComponent(filter)}&$select=id,displayName,userPrincipalName,employeeId&$expand=manager($select=id,displayName)&$top=100`;
  while (path) {
    const page: { value?: { id: string; displayName?: string; userPrincipalName: string; employeeId?: string | null; manager?: { id?: string; displayName?: string } }[]; "@odata.nextLink"?: string } =
      await gFetch(token, GRAPH, path);
    for (const u of page?.value ?? []) {
      users.push({ id: u.id, displayName: u.displayName ?? u.userPrincipalName, userPrincipalName: u.userPrincipalName, manager: u.manager?.displayName ?? null, managerId: u.manager?.id ?? null, employeeId: u.employeeId ?? null });
    }
    const next = page?.["@odata.nextLink"];
    if (next && !next.startsWith(`${GRAPH}/`)) throw new Error("Graph returned an unexpected users URL");
    path = next ? next.slice(GRAPH.length) : null;
  }
  return users;
}

// // An adm_ account plus the account with the same UPN minus adm_ is an admin this card made. // Deprecated: admins pair by employee ID and groups now; kept for reference.
// export async function listAdminPairs(account: AzureAccount, overrideTenantId?: string): Promise<AdminPair[]> {
//   const token = await getToken(account, USER_SCOPES, overrideTenantId);
//   const privileged = await listUsersWithManager(token, "startswith(userPrincipalName,'adm_')");
//   const users = new Map<string, AdminAccount>();
//   for (let i = 0; i < privileged.length; i += 15) {
//     // Graph takes at most 15 values in one in().
//     const upns = privileged.slice(i, i + 15).map((p) => `'${p.userPrincipalName.slice(4).replace(/'/g, "''")}'`);
//     for (const u of await listUsersWithManager(token, `userPrincipalName in (${upns.join(",")})`)) users.set(u.userPrincipalName.toLowerCase(), u);
//   }
//   return privileged
//     .flatMap((p) => {
//       const user = users.get(p.userPrincipalName.slice(4).toLowerCase());
//       return user ? [{ user, privileged: p }] : [];
//     })
//     .sort((a, b) => a.user.displayName.localeCompare(b.user.displayName));
// }

// An admin this card made: an adm_ account in every privileged group, managed by a user account in every user group, both with the same employee ID.
export async function listAdminPairs(
  account: AzureAccount,
  groups: { user: readonly string[]; privileged: readonly string[] },
  overrideTenantId?: string
): Promise<AdminPair[]> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  const groupIds = new Map(await Promise.all([...groups.user, ...groups.privileged].map(async (name) => [name, (await getGroupByName(account, name, overrideTenantId))?.id] as const)));
  // Nobody is in a group that doesn't exist yet.
  const inGroups = async (u: AdminAccount, names: readonly string[]) =>
    (await Promise.all(names.map((name) => groupIds.get(name)).map((id) => !!id && isGroupMember(account, id, u.id, overrideTenantId)))).every(Boolean);
  const onlyIn = async (users: AdminAccount[], names: readonly string[]) => {
    const keep = await Promise.all(users.map((u) => inGroups(u, names)));
    return users.filter((_, i) => keep[i]);
  };
  const idOf = (u: AdminAccount) => u.employeeId?.trim().toLowerCase() ?? "";

  const privileged = await onlyIn((await listUsersWithManager(token, "startswith(userPrincipalName,'adm_')")).filter(idOf), groups.privileged);
  const privilegedIds = new Set(privileged.map((p) => p.id));
  const found: AdminAccount[] = [];
  for (let i = 0; i < privileged.length; i += 15) {
    // Graph takes at most 15 values in one in().
    const ids = privileged.slice(i, i + 15).map((p) => `'${(p.employeeId ?? "").trim().replace(/'/g, "''")}'`);
    found.push(...(await listUsersWithManager(token, `employeeId in (${ids.join(",")})`)).filter((u) => !privilegedIds.has(u.id)));
  }
  const users = new Map((await onlyIn(found, groups.user)).map((u) => [u.id, u]));
  return privileged
    .flatMap((p) => {
      const user = p.managerId ? users.get(p.managerId) : undefined;
      return user && idOf(user) === idOf(p) ? [{ user, privileged: p }] : [];
    })
    .sort((a, b) => a.user.displayName.localeCompare(b.user.displayName));
}

// Null when the user has no manager.
export async function getUserManagerId(account: AzureAccount, userId: string, overrideTenantId?: string): Promise<string | null> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  try {
    const data = await gFetch(token, GRAPH, `/users/${userId}/manager?$select=id`);
    return data.id;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("404")) return null;
    throw err;
  }
}

export async function setUserManager(account: AzureAccount, userId: string, managerId: string, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, `/users/${userId}/manager/$ref`, {
    method: "PUT",
    body: JSON.stringify({ "@odata.id": `${GRAPH}/users/${managerId}` }),
  });
}

// The users with this employee ID; one admin's user and adm_ accounts share it.
export async function listUsersByEmployeeId(account: AzureAccount, employeeId: string, overrideTenantId?: string): Promise<(EntraUser & { employeeId: string | null })[]> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  const filter = `employeeId eq '${employeeId.replace(/'/g, "''")}'`;
  const data: { value?: { id: string; displayName?: string; userPrincipalName: string; employeeId?: string | null }[] } =
    await gFetch(token, GRAPH, `/users?$filter=${encodeURIComponent(filter)}&$select=id,displayName,userPrincipalName,employeeId`);
  return (data?.value ?? []).map((user) => ({ id: user.id, displayName: user.displayName ?? user.userPrincipalName, userPrincipalName: user.userPrincipalName, employeeId: user.employeeId ?? null }));
}

export async function updateUser(account: AzureAccount, userId: string, patch: { employeeId?: string }, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, USER_SCOPES, overrideTenantId);
  await gFetch(token, GRAPH, `/users/${userId}`, { method: "PATCH", body: JSON.stringify(patch) });
}

// ── AWS console sign-in (SAML) ─────────────────────────────────────────────────
// The Entra side of AWS console sign-in; replaces the AwsEntraSso and AwsEntraSsoP2 stages.

const GRAPH_BETA = "https://graph.microsoft.com/beta";

export type AwsSsoApp = { appObjectId: string; spId: string };

export async function findAwsSsoApp(account: AzureAccount, displayName: string, overrideTenantId?: string): Promise<AwsSsoApp | null> {
  const app = await getExistingApp(account, displayName, overrideTenantId);
  if (!app) return null;
  const sp = await getExistingSP(account, app.appId, overrideTenantId);
  if (!sp) throw new Error(`The ${displayName} app registration has no enterprise app; delete it in Entra and run again`);
  return { appObjectId: app.id, spId: sp.id };
}

// From the "AWS Single-Account Access" gallery template, which brings the msiam_access role.
export async function createAwsSsoApp(account: AzureAccount, displayName: string, overrideTenantId?: string): Promise<AwsSsoApp> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const templates = await gFetch(token, GRAPH, "/applicationTemplates?$filter=displayName eq 'AWS Single-Account Access'&$select=id");
  const templateId = templates.value?.[0]?.id;
  if (!templateId) throw new Error("The AWS Single-Account Access gallery app was not found");
  const data = await gFetch(token, GRAPH, `/applicationTemplates/${templateId}/instantiate`, { method: "POST", body: JSON.stringify({ displayName }) });
  return { appObjectId: data.application.id ?? data.application.objectId, spId: data.servicePrincipal.id ?? data.servicePrincipal.objectId };
}

// A new app takes a few seconds to replicate, so retry on 404.
async function afterReplication<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (err) {
      if (attempt === 10 || !(err instanceof Error && err.message.startsWith("404"))) throw err;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

// SAML sign-in, for assigned people only, with AWS's entity id.
export async function configureAwsSsoApp(account: AzureAccount, app: AwsSsoApp, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  await afterReplication(() =>
    gFetch(token, GRAPH, `/servicePrincipals/${app.spId}`, {
      method: "PATCH",
      body: JSON.stringify({ preferredSingleSignOnMode: "saml", appRoleAssignmentRequired: true }),
    })
  );
  await afterReplication(() =>
    gFetch(token, GRAPH, `/applications/${app.appObjectId}`, {
      method: "PATCH",
      body: JSON.stringify({ identifierUris: [`https://signin.aws.amazon.com/saml#${app.appObjectId}`] }),
    })
  );
}

async function sha1Hex(base64: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-1", Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

// The active SAML signing certificate, base64.
export async function getAwsSsoSigningCertificate(account: AzureAccount, spId: string, overrideTenantId?: string): Promise<string | null> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const sp = await gFetch(token, GRAPH, `/servicePrincipals/${spId}?$select=keyCredentials,preferredTokenSigningKeyThumbprint`);
  const thumbprint = sp.preferredTokenSigningKeyThumbprint?.toLowerCase();
  if (!thumbprint) return null;
  for (const k of sp.keyCredentials ?? []) {
    if (k.usage === "Verify" && k.key && (await sha1Hex(k.key)) === thumbprint) return k.key;
  }
  return null;
}

export async function addAwsSsoSigningCertificate(account: AzureAccount, spId: string, overrideTenantId?: string): Promise<string> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const cert = await gFetch(token, GRAPH, `/servicePrincipals/${spId}/addTokenSigningCertificate`, {
    method: "POST",
    body: JSON.stringify({ displayName: "CN=AWS SSO Signing" }),
  });
  await gFetch(token, GRAPH, `/servicePrincipals/${spId}`, { method: "PATCH", body: JSON.stringify({ preferredTokenSigningKeyThumbprint: cert.thumbprint }) });
  return cert.key;
}

// False if the group was already assigned.
export async function ensureAwsSsoGroupAssignment(account: AzureAccount, spId: string, groupId: string, overrideTenantId?: string): Promise<boolean> {
  const token = await getToken(account, APP_SCOPES, overrideTenantId);
  const sp = await gFetch(token, GRAPH, `/servicePrincipals/${spId}?$select=appRoles`);
  const role = (sp.appRoles ?? []).find((r: { displayName: string }) => r.displayName === "msiam_access");
  if (!role) throw new Error("The AWS app has no msiam_access role");
  const assigned = await gFetch(token, GRAPH, `/servicePrincipals/${spId}/appRoleAssignedTo?$select=principalId,appRoleId`);
  if ((assigned.value ?? []).some((a: { principalId: string; appRoleId: string }) => a.principalId === groupId && a.appRoleId === role.id)) return false;
  await gFetch(token, GRAPH, `/servicePrincipals/${spId}/appRoleAssignedTo`, {
    method: "POST",
    body: JSON.stringify({ principalId: groupId, resourceId: spId, appRoleId: role.id }),
  });
  return true;
}

// Role claim values: "<role ARN>,<SAML provider ARN>".
export type AwsSsoRoleClaims = { readOnly: string; admin: string; adminGroupIds: string[] };

const userAttribute = (id: string) => ({ "@odata.type": "#microsoft.graph.sourcedAttribute", id, source: "user", isExtensionAttribute: false });
const fixedValue = (value: string) => ({ "@odata.type": "#microsoft.graph.valueBasedAttribute", value });
const samlClaim = (namespace: string, name: string, configurations: { attribute: object; condition?: object }[]) => ({
  "@odata.type": "#microsoft.graph.customClaim",
  name,
  namespace,
  tokenFormat: ["saml"],
  samlAttributeNameFormat: null,
  configurations: configurations.map((c) => ({ condition: null, transformations: [], ...c })),
});
const XMLSOAP_CLAIMS = "http://schemas.xmlsoap.org/ws/2005/05/identity/claims";
const AWS_SAML_ATTRIBUTES = "https://aws.amazon.com/SAML/Attributes";

// Same claims as AwsEntraSsoP2/policy.tf.
export async function setAwsSsoClaims(account: AzureAccount, spId: string, roles: AwsSsoRoleClaims, overrideTenantId?: string): Promise<void> {
  const token = await getToken(account, [...APP_SCOPES, ...CLAIMS_POLICY_SCOPES], overrideTenantId);
  await gFetch(token, GRAPH_BETA, `/servicePrincipals/${spId}/claimsPolicy`, {
    method: "PUT",
    body: JSON.stringify({
      includeBasicClaimSet: true,
      includeApplicationIdInIssuer: false,
      audienceOverride: null,
      groupFilter: null,
      claims: [
        {
          "@odata.type": "#microsoft.graph.samlNameIdClaim",
          serviceProviderNameQualifier: null,
          nameIdFormat: "emailAddress",
          configurations: [{ condition: null, attribute: userAttribute("userprincipalname"), transformations: [] }],
        },
        samlClaim(XMLSOAP_CLAIMS, "givenname", [{ attribute: userAttribute("givenname") }]),
        samlClaim(XMLSOAP_CLAIMS, "surname", [{ attribute: userAttribute("surname") }]),
        samlClaim(XMLSOAP_CLAIMS, "emailaddress", [{ attribute: userAttribute("mail") }]),
        samlClaim(XMLSOAP_CLAIMS, "name", [{ attribute: userAttribute("userprincipalname") }]),
        samlClaim(AWS_SAML_ATTRIBUTES, "RoleSessionName", [{ attribute: userAttribute("mail") }]),
        samlClaim(AWS_SAML_ATTRIBUTES, "SessionDuration", [{ attribute: fixedValue("900") }]),
        samlClaim(AWS_SAML_ATTRIBUTES, "Role", [
          { attribute: fixedValue(roles.readOnly) },
          {
            condition: { "@odata.type": "#microsoft.graph.customClaimCondition", userType: "members", memberOf: roles.adminGroupIds.map((id) => `oid:${id}`) },
            attribute: fixedValue(roles.admin),
          },
        ]),
      ],
    }),
  });
}

// Whether the claims policy already sends these roles, the admin one to every one of these groups (what setAwsSsoClaims writes).
export async function hasAwsSsoRoleClaim(account: AzureAccount, spId: string, roles: AwsSsoRoleClaims, overrideTenantId?: string): Promise<boolean> {
  const token = await getToken(account, [...APP_SCOPES, ...CLAIMS_POLICY_SCOPES], overrideTenantId);
  const policy = await gFetch(token, GRAPH_BETA, `/servicePrincipals/${spId}/claimsPolicy`).catch(() => null);
  const text = JSON.stringify(policy ?? {});
  return [roles.readOnly, roles.admin, ...roles.adminGroupIds.map((id) => `oid:${id}`)].every((value) => text.includes(value));
}

// ── Entra role actions ────────────────────────────────────────────────────────

// A role action ending in allTasks covers everything under it, e.g. users/allProperties/allTasks covers users/create.
const coversEntraAction = (granted: string, needed: string) =>
  granted === needed || (granted.endsWith("/allTasks") && needed.startsWith(granted.replace(/(\/allProperties)?\/allTasks$/, "/")));

// Global Administrator passes outright: its action list leaves out some it can do, such as userCredentialPolicies.
// ponytail: only built-in roles held tenant-wide count (directly, through a group, or activated in PIM); custom and admin-unit roles need roleAssignments.
export async function ensureEntraActions(account: AzureAccount, actions: readonly string[], overrideTenantId?: string): Promise<void> {
  if (!actions.length) return;
  if (!(await hasScopeConsent(account, ROLE_READ_SCOPES, overrideTenantId))) {
    throw new MissingAccessError("Missing required Microsoft Entra permissions.", ROLE_READ_SCOPES);
  }
  const token = await getToken(account, ROLE_READ_SCOPES, overrideTenantId);
  const roles: { value?: { roleTemplateId: string }[] } = await gFetch(token, GRAPH, "/me/transitiveMemberOf/microsoft.graph.directoryRole?$select=roleTemplateId");
  const templateIds = (roles?.value ?? []).map((role) => role.roleTemplateId);
  if (templateIds.includes(DIRECTORY_ROLE_IDS["Global Administrator"])) return;
  const definitions: { rolePermissions: { allowedResourceActions: string[] }[] }[] = await Promise.all(
    templateIds.map((id) => gFetch(token, GRAPH, `/roleManagement/directory/roleDefinitions/${id}?$select=rolePermissions`))
  );
  const granted = definitions.flatMap((definition) => definition.rolePermissions.flatMap((permission) => permission.allowedResourceActions));
  const missing = actions.filter((needed) => !granted.some((action) => coversEntraAction(action, needed)));
  if (missing.length) {
    throw new MissingAccessError("Missing required Microsoft Entra permissions.", missing);
  }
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
