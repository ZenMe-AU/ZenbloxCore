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

export async function listAccessPassUsers(account: AzureAccount, overrideTenantId?: string, signal?: AbortSignal): Promise<EntraUser[]> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const users = new Map<string, EntraUser>();
  let next: string | null = "/users?$select=id,displayName,userPrincipalName";
  while (next) {
    const page: { value?: { id: string; displayName?: string; userPrincipalName?: string }[]; "@odata.nextLink"?: string } =
      await gFetch(token, GRAPH, next, { signal });
    if (!Array.isArray(page?.value)) throw new Error("Graph returned an invalid user list");
    for (const user of page.value) {
      users.set(user.id, {
        id: user.id,
        displayName: user.displayName ?? user.userPrincipalName ?? user.id,
        userPrincipalName: user.userPrincipalName ?? "",
      });
    }
    const link = page["@odata.nextLink"];
    if (link && !link.startsWith(`${GRAPH}/users?`)) throw new Error("Graph returned an unexpected user list URL");
    next = link ? link.slice(GRAPH.length) : null;
  }
  return [...users.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
}

const TAP_POLICY_PATH = "/policies/authenticationMethodsPolicy/authenticationMethodConfigurations/TemporaryAccessPass";

export async function getTemporaryAccessPassPolicyState(account: AzureAccount, overrideTenantId?: string, signal?: AbortSignal): Promise<"enabled" | "disabled"> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  const data = await gFetch(token, GRAPH, TAP_POLICY_PATH, { signal });
  signal?.throwIfAborted();
  if (data?.state !== "enabled" && data?.state !== "disabled") throw new Error("Graph returned an invalid Temporary Access Pass policy state");
  return data.state;
}

// Ensures the tenant's authentication methods policy allows Temporary Access Pass, enabling
// it (without touching includeTargets/excludeTargets/lifetime settings) if currently
// disabled. Returns true if it needed to be enabled, false if it already was.
export async function ensureTemporaryAccessPassEnabled(account: AzureAccount, overrideTenantId?: string, signal?: AbortSignal): Promise<boolean> {
  if (await getTemporaryAccessPassPolicyState(account, overrideTenantId, signal) === "enabled") return false;
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  await gFetch(token, GRAPH, TAP_POLICY_PATH, {
    method: "PATCH",
    signal,
    body: JSON.stringify({
      "@odata.type": "#microsoft.graph.temporaryAccessPassAuthenticationMethodConfiguration",
      state: "enabled",
    }),
  });
  return true;
}

export async function listUserAuthenticationMethods(account: AzureAccount, userId: string, overrideTenantId?: string, signal?: AbortSignal): Promise<GraphAuthMethod[]> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  // Do not use @odata.type in $select; Graph rejects it in select/expand expressions.
  const data = await gFetch(token, GRAPH, `/users/${userId}/authentication/methods`, { signal });
  return (data?.value ?? []) as GraphAuthMethod[];
}

export async function deleteUserAuthenticationMethod(account: AzureAccount, deletePath: string, overrideTenantId?: string, signal?: AbortSignal): Promise<void> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  signal?.throwIfAborted();
  await gFetch(token, GRAPH, deletePath, { method: "DELETE", signal });
}

export async function resetUserPassword(account: AzureAccount, userId: string, newPassword: string, overrideTenantId?: string, signal?: AbortSignal): Promise<void> {
  const token = await getToken(account, ACCESS_PASS_SCOPES, overrideTenantId);
  const maxAttempts = 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    signal?.throwIfAborted();
    try {
      await gFetch(token, GRAPH, `/users/${userId}`, {
        method: "PATCH",
        signal,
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
export async function createTemporaryAccessPassForUser(account: AzureAccount, userId: string, overrideTenantId?: string, signal?: AbortSignal): Promise<TemporaryAccessPass> {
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
    signal?.throwIfAborted();
    try {
      data = await gFetch(token, GRAPH, `/users/${userId}/authentication/temporaryAccessPassMethods`, {
        method: "POST",
        signal,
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

