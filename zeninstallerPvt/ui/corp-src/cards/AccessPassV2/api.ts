/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { azFetch as gFetch, GRAPH } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import type { AzureAccount } from "../../types";
import { ACCESS_PASS_SCOPES, SIGNED_IN_USER_SCOPES } from "./config";

// ── Access Pass ─────────────────────────────────────────────────────────────────

export type EntraUser = { id: string; displayName: string; userPrincipalName: string };
export type SignedInUserMembership = { userType?: string; userPrincipalName?: string };

export function isInternalTenantMember(user: SignedInUserMembership): boolean {
  return user.userType === "Member" && !user.userPrincipalName?.toUpperCase().includes("#EXT#");
}

// Only members without EXT is treated as internal staff.
export async function isSignedInUserInternalMember(account: AzureAccount, overrideTenantId?: string, signal?: AbortSignal): Promise<boolean> {
  const token = await getToken(account, SIGNED_IN_USER_SCOPES, overrideTenantId);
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

// Access Pass V2 lists privileged accounts managed by the signed-in user's direct reports.
export async function listSecondLevelPrivilegedUsers(account: AzureAccount, groupName: string, overrideTenantId?: string, signal?: AbortSignal): Promise<EntraUser[]> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const groupId = await getUniqueAccessPassGroupId(token, groupName, signal);

  const directReports = async (path: string): Promise<EntraUser[]> => {
    const users: EntraUser[] = [];
    let next: string | null = path;
    while (next) {
      const page: { value?: { id: string; displayName?: string; userPrincipalName?: string }[]; "@odata.nextLink"?: string } =
        await gFetch(token, GRAPH, next, { signal });
      if (!Array.isArray(page?.value)) throw new Error("Graph returned an invalid direct reports list");
      users.push(...page.value.map((user) => ({
        id: user.id,
        displayName: user.displayName ?? user.userPrincipalName ?? user.id,
        userPrincipalName: user.userPrincipalName ?? "",
      })));
      const link = page["@odata.nextLink"];
      if (link && !link.startsWith(`${GRAPH}/`)) throw new Error("Graph returned an unexpected direct reports URL");
      next = link ? link.slice(GRAPH.length) : null;
    }
    return users;
  };
  const select = "directReports/microsoft.graph.user?$select=id,displayName,userPrincipalName";
  const managers = await directReports(`/me/${select}`);
  const candidates = new Map<string, EntraUser>();
  for (let i = 0; i < managers.length; i += 10) {
    const reports = await Promise.all(managers.slice(i, i + 10).map((manager) => directReports(`/users/${encodeURIComponent(manager.id)}/${select}`)));
    for (const user of reports.flat()) {
      if (/^adm_/i.test(user.userPrincipalName)) candidates.set(user.id, user);
    }
  }
  const users = [...candidates.values()];
  const eligible: EntraUser[] = [];
  for (let i = 0; i < users.length; i += 10) {
    const batch = users.slice(i, i + 10);
    const memberships = await Promise.all(batch.map((user) => gFetch(token, GRAPH, `/users/${encodeURIComponent(user.id)}/checkMemberGroups`, {
      method: "POST", body: JSON.stringify({ groupIds: [groupId] }), signal,
    })));
    for (const [index, membership] of memberships.entries()) {
      if (!Array.isArray(membership?.value)) throw new Error("Graph returned an invalid group membership result");
      if (membership.value.includes(groupId)) eligible.push(batch[index]);
    }
  }
  return eligible.sort((a, b) => a.displayName.localeCompare(b.displayName));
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

