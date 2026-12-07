/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useState } from "react";
import { getAzureAccessFailureKind, type AzureAccessFailureKind } from "../../logic/azureAccessFailure";
import { getToken, hasScopeConsent } from "../../auth/msal";
import {
  armExists, elevateAzureAccess, ensureManagementAccess, ensureResourceGroupCreationAccess, findResourceGroupOf, formatAzureAccessError, getProviderRegistrationState,
  listRoleAssignments, readPermissionsAtScope, readRolePermissions, subscriptionScope, type ArmPermission, type ManagementAccessRequirement,
} from "../../api/azureArm";
import { ARM_SCOPES, RESOURCE_GROUP_ACCESS } from "../../config/azureConfig";
import { MissingAccessError, roleIdsAtScope } from "../../logic/azureAccess";
import type { ArmRole, ArmScope, AzureAccount, AzureTarget, CardResourceAccessRequest } from "../../types";

// TODO: turn status into a state machine.
export type SubscriptionAccess = {
  // warning: the check ran and found something missing; error: it couldn't run.
  status: "idle" | "checking" | "ready" | "warning" | "error";
  error: string | null;
  failureKind?: AzureAccessFailureKind | null;
  retry: () => void;
};

export type ResourceGroupCreationAccess = SubscriptionAccess;

export function useSubscriptionAccess(
  { azureAccount, subscriptionId, tenantId }: AzureTarget,
  checkAccess: typeof ensureResourceGroupCreationAccess,
  formatError: (error: unknown) => string = formatAzureAccessError
): SubscriptionAccess {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    account: AzureAccount;
    subscriptionId: string;
    tenantId: string | undefined;
    checkAccess: typeof checkAccess;
    attempt: number;
    error: string | null;
    failureKind: AzureAccessFailureKind | null;
  } | null>(null);

  useEffect(() => {
    if (!azureAccount || !subscriptionId) return;
    let cancelled = false;
    const check = async () => {
      let error: string | null = null;
      let failureKind: AzureAccessFailureKind | null = null;
      try {
        await checkAccess(azureAccount, subscriptionId, tenantId);
      } catch (err) {
        failureKind = getAzureAccessFailureKind(err);
        error = formatError(err) || "Could not verify subscription access. Recheck subscription access before creating resources.";
      }
      if (!cancelled) setResult({ account: azureAccount, subscriptionId, tenantId, checkAccess, attempt, error, failureKind });
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, [azureAccount, subscriptionId, tenantId, attempt, checkAccess, formatError]);

  const current =
    result?.account === azureAccount && result?.subscriptionId === subscriptionId && result?.tenantId === tenantId &&
    result?.checkAccess === checkAccess && result?.attempt === attempt;
  const error = current ? result.error : null;
  const status = !azureAccount || !subscriptionId ? "idle" : !current ? "checking" : error ? "error" : "ready";
  return { status, error, failureKind: current ? result.failureKind : null, retry: () => setAttempt((previous) => previous + 1) };
}

// Only a Global Administrator may elevate; anyone else needs a role assigned at the root.
function formatElevationError(error: unknown): string {
  const details = error instanceof Error ? error.message : String(error);
  if (!/^403\b/.test(details)) return formatAzureAccessError(error);
  return `Azure didn't elevate your access. Only a Global Administrator can. Otherwise, ask someone with Owner or User Access Administrator on the tenant root management group to assign you a role there, then recheck.\n\nDetails: ${details}`;
}

// The Elevate access button for a check that found the tenant root missing; the access hooks of both card generations share it.
export function useAccessElevation(
  { azureAccount, tenantId }: Pick<AzureTarget, "azureAccount" | "tenantId">,
  rerun: () => void,
  reportFailure: (error: unknown, format: (error: unknown) => string) => void,
) {
  // Kept per account and tenant, so the button doesn't come back while Azure applies the elevation.
  const [elevatedFor, setElevatedFor] = useState<string | null>(null);
  const [elevating, setElevating] = useState(false);
  const elevated = elevatedFor === `${azureAccount?.homeAccountId}|${tenantId}`;
  // A click: elevating changes the caller's Azure access tenant-wide, so it never runs on its own. Rechecks once it's done.
  const elevateAccess = async () => {
    if (!azureAccount) return;
    setElevating(true);
    try {
      await elevateAzureAccess(azureAccount, tenantId);
      setElevatedFor(`${azureAccount.homeAccountId}|${tenantId}`);
      rerun();
    } catch (error) {
      reportFailure(error, formatElevationError);
    } finally {
      setElevating(false);
    }
  };
  return { elevated, elevating, elevateAccess };
}

export function useAzureAccessCheck(target: AzureTarget): ResourceGroupCreationAccess {
  return useSubscriptionAccess(target, ensureResourceGroupCreationAccess);
}
type CardAccessCheck = {
  account: AzureAccount;
  subscriptionId: string;
  overrideTenantId?: string;
  sub: string;
  lookups: Map<string, Promise<unknown>>;
};

// What the checks found missing, all at once: roles (the message per principal), providers to register, scopes to consent to.
// needsElevation: the signed-in user is missing access at the tenant root management group, which a Global Administrator gets by elevating.
export type CardAccessGaps = { missingRoles: string | null; unregisteredProviders: string[]; missingConsent: string[]; needsElevation: boolean };

// Missing resources are checked at their existing parent; missing groups need subscription access.
export async function ensureCardResourceAccess(
  account: AzureAccount, subscriptionId: string, request: CardResourceAccessRequest, overrideTenantId?: string
): Promise<CardAccessGaps> {
  const check: CardAccessCheck = { account, subscriptionId, overrideTenantId, sub: subscriptionScope(subscriptionId), lookups: new Map() };
  // Providers, every role's scope and consent don't wait on each other; a lookup they share still runs once.
  const [providers, roles, consented] = await Promise.all([
    requireProviders(check, request.resourceProviders),
    Promise.all(request.armRoles.flatMap(withChildren).map(async ({ scope, objectId = "", actions, dataActions, createActions }) => {
      const requirements: ManagementAccessRequirement[] = [];
      const at = await resolveScope(check, scope, requirements);
      requirements.push({ scope: at, actions, dataActions });
      if (createActions && typeof scope !== "string" && !at.endsWith(`/providers/${scope.resource}`)) requirements.push({ scope: check.sub, actions: createActions });
      return { objectId, requirements };
    })),
    // One scope at a time, so the list names exactly the ones without consent.
    Promise.all(request.appConsent.map((scope) => hasScopeConsent(account, [scope], overrideTenantId))),
  ]);
  // Requirements per principal, in the request's order: "" is the signed-in user, else an Entra object id.
  const byPrincipal = new Map([["", providers.requirements]]);
  for (const { objectId, requirements } of roles) byPrincipal.set(objectId, [...byPrincipal.get(objectId) ?? [], ...requirements]);
  const root = tenantRootScope(check);
  // Azure may deny reading your permissions at the root when you hold no role there; that means none.
  const read = (scope: string, objectId: string) => permissionsAt(check, scope, objectId).catch((err: unknown) => {
    if (!objectId && scope === root && err instanceof Error && err.message.startsWith("403")) return [];
    throw err;
  });
  // Missing roles are kept, not thrown, so providers and consent are still reported; a check that can't run still throws.
  const gaps = (await Promise.all([...byPrincipal].map(([objectId, requirements]) =>
    ensureManagementAccess(account, requirements, overrideTenantId, (scope) => read(scope, objectId), objectId
      ? `Principal ${objectId} needs these. Assign it a role that includes them at the listed scopes in Access control (IAM), then recheck.`
      : undefined
    ).then(() => null, (err: unknown) => {
      if (!(err instanceof MissingAccessError)) throw err;
      return { objectId, error: err };
    })
  ))).filter((gap) => gap !== null);
  return {
    missingRoles: gaps.map((gap) => gap.error.message).join("\n\n") || null,
    unregisteredProviders: providers.unregistered,
    missingConsent: request.appConsent.filter((_, index) => !consented[index]),
    needsElevation: gaps.some((gap) => !gap.objectId && gap.error.permissions.includes(root)),
  };
}

// A provider that isn't Registered needs its register action; also returns the ones Azure says aren't registered.
async function requireProviders(check: CardAccessCheck, providers: readonly string[]): Promise<{ requirements: ManagementAccessRequirement[]; unregistered: string[] }> {
  if (!providers.length) return { requirements: [], unregistered: [] };
  const states = await Promise.all(providers.map((namespace) =>
    getProviderRegistrationState(check.account, check.subscriptionId, namespace, check.overrideTenantId)));
  return {
    requirements: [
      { scope: check.sub, actions: ["Microsoft.Resources/subscriptions/providers/read"] },
      ...providers.filter((_, index) => states[index] !== "Registered").map((namespace) => ({ scope: check.sub, actions: [`${namespace}/register/action`] })),
    ],
    unregistered: providers.filter((_, index) => states[index] === "NotRegistered" || states[index] === "Unregistered"),
  };
}

// Each lookup runs once per check.
function cached<T>(check: CardAccessCheck, key: string, load: () => Promise<T>): Promise<T> {
  if (!check.lookups.has(key)) check.lookups.set(key, load());
  return check.lookups.get(key) as Promise<T>;
}

// Grants at a scope: the signed-in user's from the Permissions API, which answers only for the caller and 404s for a missing resource;
// another principal's (by Entra object id) from its role assignments there or above (groups included), expanded to their role definitions.
// Notice: deny assignments and role assignment conditions aren't evaluated for another principal; Azure's own check still applies when it runs.
const permissionsAt = (check: CardAccessCheck, scope: string, objectId = ""): Promise<ArmPermission[]> =>
  cached(check, `permissions ${objectId} ${scope}`, async () => {
    if (!objectId) return readPermissionsAtScope(check.account, scope, check.overrideTenantId);
    const token = await armToken(check);
    const roleIds = roleIdsAtScope(await listRoleAssignments(token, objectId, scope), scope);
    const roles = await Promise.all(roleIds.map((id) => cached(check, `role ${id}`, () => readRolePermissions(token, id))));
    return roles.flat();
  });

// PIM activation/deactivation can leave the previously cached access token stale.
const armToken = (check: CardAccessCheck) => cached(check, "token", () => getToken(check.account, ARM_SCOPES, check.overrideTenantId, true));

const groupExists = (check: CardAccessCheck, group: string) =>
  cached(check, `group ${group}`, async () => armExists(await armToken(check), `${group}?api-version=2021-04-01`));

// The group Azure already has the top-level resource in; looked up once per resource.
const locateGroup = (check: CardAccessCheck, resource: string) =>
  cached(check, `locate ${resource.split("/").slice(0, 3).join("/")}`, async () => findResourceGroupOf(await armToken(check), check.subscriptionId, resource));

// The tenant root management group, which shares the tenant's id.
const tenantRootScope = (check: CardAccessCheck) => `/providers/Microsoft.Management/managementGroups/${check.overrideTenantId || check.account.tenantId}`;

// Children are checked like roles of their own, under the parent resource.
function withChildren({ children = [], ...role }: ArmRole): ArmRole[] {
  const { scope } = role;
  if (!children.length) return [role];
  if (typeof scope === "string" || !scope.resource) throw new Error("Only a resource scope can have children.");
  return [role, ...children.flatMap(({ path, ...child }) => withChildren({ ...child, objectId: role.objectId, scope: { ...scope, resource: `${scope.resource}/${path}` } }))];
}

// Where a role's actions are checked: the resource, else its nearest existing parent, else the subscription that creates the group.
// Creating the group adds its own requirement to requirements.
async function resolveScope(check: CardAccessCheck, scope: ArmScope, requirements: ManagementAccessRequirement[]): Promise<string> {
  if (scope === "subscription") return check.sub;
  if (scope === "tenant") return tenantRootScope(check);
  const { resource, mustExist } = scope;
  const missing = (path: string) => new Error(`Azure resource ${path} does not exist. Run its environment setup card first.`);
  const ownGroup = `${check.sub}/resourceGroups/${scope.resourceGroup}`;
  // Its own group isn't there yet, so neither is anything the card put in it: the resource isn't looked for elsewhere.
  // A resource of that name already in another group of this subscription goes unnoticed until the run.
  if (!await groupExists(check, ownGroup)) {
    if (mustExist) throw missing(resource ? `${ownGroup}/providers/${resource}` : ownGroup);
    requirements.push({ scope: check.sub, actions: RESOURCE_GROUP_ACCESS });
    return check.sub;
  }
  const locateBy = scope.locate === true ? resource : scope.locate;
  const located = locateBy && await locateGroup(check, locateBy);
  const group = located ? `${check.sub}/resourceGroups/${located}` : ownGroup;
  // Azure answers 404 for a resource it doesn't have, so reading permissions doubles as the existence probe.
  for (let path = resource; path && path.split("/").length >= 3; path = path.replace(/\/[^/]+\/[^/]+$/, "")) {
    const target = `${group}/providers/${path}`;
    try {
      await permissionsAt(check, target);
      return target;
    } catch (err) {
      if (!(err instanceof Error && err.message.startsWith("404"))) throw err;
      if (mustExist) throw missing(target);
    }
  }
  return group;
}
