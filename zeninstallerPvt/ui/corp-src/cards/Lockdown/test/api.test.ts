/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { beforeEach, expect, it, vi } from "vitest";
import { AzureHttpError } from "../../../api/azureFetch";
import type { AzureAccount } from "../../../types";
import { closeHost, connectHost, listBreakGlassAccounts, listEnabledPolicyIds, readAlert, readHost, turnOffSecurityDefaults, turnOnPolicy, updateAuthorizationPolicy, writeAlert, type AuthorizationPolicy, type Host } from "../api";
import { friendlyError, restrict } from "../logic";

const { getToken, azFetch } = vi.hoisted(() => ({ getToken: vi.fn(), azFetch: vi.fn() }));
vi.mock("../../../auth/msal", () => ({ getToken }));
vi.mock("../../../api/azureFetch", async (importOriginal) => ({ ...await importOriginal<object>(), azFetch }));

const call = { account: { homeAccountId: "home" } as AzureAccount, tenantId: "tenant", correlationId: "c1" };
const graph = "https://graph.microsoft.com/v1.0";
const GLOBAL_ADMIN = "62e90394-69f5-4237-9190-012177145e10";
const open: AuthorizationPolicy = {
  allowInvitesFrom: "everyone",
  defaultUserRolePermissions: { allowedToCreateApps: true, allowedToCreateSecurityGroups: true, allowedToCreateTenants: true, allowedToReadOtherUsers: true, permissionGrantPoliciesAssigned: ["ManagePermissionGrantsForSelf.x"] },
};

beforeEach(() => {
  vi.resetAllMocks();
  getToken.mockResolvedValue("token");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it("writes only what each call is for", async () => {
  azFetch.mockResolvedValue(null);
  await turnOffSecurityDefaults(call);
  expect(azFetch).toHaveBeenLastCalledWith("token", graph, "/policies/identitySecurityDefaultsEnforcementPolicy", { method: "PATCH", body: '{"isEnabled":false}' }, "c1");
  await turnOnPolicy(call, "p1");
  expect(azFetch).toHaveBeenLastCalledWith("token", graph, "/identity/conditionalAccess/policies/p1", { method: "PATCH", body: '{"state":"enabled"}' }, "c1");
  await updateAuthorizationPolicy(call, open);
  expect(azFetch).toHaveBeenLastCalledWith("token", graph, "/policies/authorizationPolicy", { method: "PATCH", body: JSON.stringify(open) }, "c1");
});

it("doesn't count a report-only policy as on", async () => {
  azFetch.mockResolvedValue({ value: [{ id: "a", state: "enabled" }, { id: "b", state: "enabledForReportingButNotEnforced" }, { id: "c", state: "disabled" }] });
  expect(await listEnabledPolicyIds(call)).toEqual(["a"]);
});

it("counts only break-glass accounts that can sign in, and whether they can undo the lock", async () => {
  azFetch.mockImplementation(async (_token, _base, path: string) => {
    if (path.startsWith("/groups?")) return { value: [{ id: "g" }] };
    if (path.startsWith("/groups/g/")) return { value: [
      { id: "1", userPrincipalName: "max@corp.com", mail: "max@mail.com", accountEnabled: true },
      { id: "2", userPrincipalName: "off@corp.com", accountEnabled: false },
      { id: "3", userPrincipalName: "plain@corp.com", accountEnabled: true },
      { id: "4", userPrincipalName: "unread@corp.com", accountEnabled: true },
    ] };
    if (path.startsWith("/users/1/")) return { value: [{ roleTemplateId: GLOBAL_ADMIN }] };
    if (path.startsWith("/users/3/")) return { value: [] };
    throw new AzureHttpError(403, "denied");
  });
  expect(await listBreakGlassAccounts(call)).toEqual([
    { id: "1", userPrincipalName: "max@corp.com", mail: "max@mail.com", globalAdministrator: true },
    { id: "3", userPrincipalName: "plain@corp.com", mail: null, globalAdministrator: false },
    { id: "4", userPrincipalName: "unread@corp.com", mail: null, globalAdministrator: null },
  ]);
  azFetch.mockReset().mockResolvedValue({ value: [] });
  expect(await listBreakGlassAccounts(call)).toEqual([]); // No such group.
});

it("restricts one thing and sends the rest back as it was", () => {
  expect(restrict(open, "allowedToCreateApps")).toEqual({ ...open, defaultUserRolePermissions: { ...open.defaultUserRolePermissions, allowedToCreateApps: false } });
  expect(restrict(open, "allowInvitesFrom")).toEqual({ ...open, allowInvitesFrom: "adminsAndGuestInviters" });
});

it("explains a refusal without the raw response", () => {
  const denied = friendlyError(new AzureHttpError(403, "403 raw"), "restrict", "c1") as AzureHttpError;
  expect(denied).toMatchObject({ status: 403 });
  expect(denied.message).toContain("Privileged Role Administrator");
  expect(denied.message).not.toContain("raw");
});

const azure = { ...call, subscriptionId: "sub", hostPool: "corp-paw" };
const group = "/subscriptions/sub/resourceGroups";
const siteId = `${group}/zp-corp-rg/providers/Microsoft.Storage/storageAccounts/corpsite`;
const apiId = `${group}/zp-corp-rg/providers/Microsoft.Web/sites/corpapi`;
const vnetId = `${group}/corp-paw-rg/providers/Microsoft.Network/virtualNetworks/corp-paw-vnet`;

// Azure as a map of paths: a PUT stores, a PATCH merges properties.
function fakeAzure(resources: Record<string, object>, { status = "Approved", ignorePatch = false } = {}) {
  const writes: { method: string; path: string; body: Record<string, never> }[] = [];
  azFetch.mockImplementation(async (_token, _base, url: string, options?: RequestInit) => {
    const [path, query] = url.split("?");
    if (path.endsWith("/resources")) {
      const name = decodeURIComponent(query).match(/name eq '([^']+)'/)![1];
      return { value: Object.keys(resources).filter((id) => id.endsWith(`/${name}`)).map((id) => ({ id, name })) };
    }
    const stored = resources[path] as { properties?: Record<string, unknown> } | undefined;
    if (options?.method) {
      const body = JSON.parse(String(options.body));
      writes.push({ method: options.method, path, body });
      if (options.method === "PATCH") {
        if (!ignorePatch) resources[path] = { ...stored, properties: { ...stored?.properties, ...body.properties } };
      } else {
        for (const connection of body.properties?.privateLinkServiceConnections ?? []) connection.properties.privateLinkServiceConnectionState = { status };
        resources[path] = { ...body, properties: { ...body.properties, provisioningState: "Succeeded" } };
      }
      return resources[path];
    }
    if (!stored) throw new AzureHttpError(404, "404");
    return stored;
  });
  return writes;
}
const azureResources = () => ({ [siteId]: { properties: { publicNetworkAccess: "Enabled" } }, [apiId]: { properties: {} }, [vnetId]: { id: vnetId, location: "eastus2" } });

it("puts a private endpoint for the frontend in the PAW's subnet, with its DNS", async () => {
  const writes = fakeAzure(azureResources());
  const host = await readHost(azure, "site", "corpsite");
  expect(host).toEqual({ key: "site", name: "corpsite", id: siteId, connected: false, closed: false });

  await connectHost(azure, host);
  expect(writes.map(({ path }) => path.replace(`${group}/corp-paw-rg/providers/Microsoft.Network/`, ""))).toEqual([
    "privateDnsZones/privatelink.web.core.windows.net",
    "privateDnsZones/privatelink.web.core.windows.net/virtualNetworkLinks/corp-paw-vnet",
    "privateEndpoints/zeninstaller-frontend-pe",
    "privateEndpoints/zeninstaller-frontend-pe/privateDnsZoneGroups/default",
  ]);
  expect(writes[2].body).toMatchObject({
    location: "eastus2", // The network's region, not the site's.
    properties: { subnet: { id: `${vnetId}/subnets/private-endpoints` }, privateLinkServiceConnections: [{ properties: { privateLinkServiceId: siteId, groupIds: ["web"] } }] },
  });
  expect(await readHost(azure, "site", "corpsite")).toMatchObject({ connected: true, closed: false });

  writes.length = 0;
  await connectHost(azure, host); // What is there stays as it is.
  expect(writes).toEqual([]);
});

it("doesn't count an unapproved private endpoint as a way in", async () => {
  fakeAzure(azureResources(), { status: "Pending" });
  const host = await readHost(azure, "api", "corpapi");
  await expect(connectHost(azure, host)).rejects.toThrow("isn't approved");
  expect(await readHost(azure, "api", "corpapi")).toMatchObject({ connected: false });
});

it("closes the backend, and says so when Azure kept it open", async () => {
  const host: Host = { key: "api", name: "corpapi", id: apiId, connected: true, closed: false };
  const writes = fakeAzure(azureResources());
  await closeHost(azure, host);
  expect(writes).toEqual([{ method: "PATCH", path: apiId, body: { properties: { publicNetworkAccess: "Disabled", siteConfig: { publicNetworkAccess: "Disabled" } } } }]);
  expect(await readHost(azure, "api", "corpapi")).toMatchObject({ closed: true });

  fakeAzure(azureResources(), { ignorePatch: true });
  await expect(closeHost(azure, host)).rejects.toThrow("still accepts public traffic");
});

it("names a frontend or network that isn't there", async () => {
  fakeAzure({ [siteId]: {} });
  await expect(readHost(azure, "api", "corpapi")).rejects.toThrow("Backend corpapi isn't in this subscription");
  await expect(connectHost(azure, await readHost(azure, "site", "corpsite"))).rejects.toThrow("The PAW's network wasn't found");
});

it("creates the alert turned on, over the workspace that gets the sign-ins", async () => {
  const insights = `${group}/zbcore-corp-rg/providers/Microsoft.Insights`;
  const alertCall = { ...azure, coreGroup: "zbcore-corp-rg" };
  const alert = { query: "SigninLogs", recipients: ["ann@corp.com"] };
  const logs = (category: string) => ({ "/providers/microsoft.aadiam/diagnosticSettings": { value: [{ properties: { workspaceId: "/law", logs: [{ category, enabled: true }] } }] }, "/law": { location: "eastasia" } });

  const none = fakeAzure(logs("AuditLogs"));
  expect(await readAlert(alertCall)).toBeNull();
  await expect(writeAlert(alertCall, alert)).rejects.toThrow("sign-in logs");
  expect(none).toEqual([]);

  const writes = fakeAzure(logs("SignInLogs"));
  await writeAlert(alertCall, alert);
  expect(writes.map(({ path }) => path)).toEqual([`${insights}/actionGroups/zeninstaller-break-glass-sign-in`, `${insights}/scheduledQueryRules/zeninstaller-break-glass-sign-in`]);
  expect(writes[1].body).toMatchObject({ location: "eastasia", properties: { enabled: true, scopes: ["/law"], actions: { actionGroups: [writes[0].path] } } });
  expect(await readAlert(alertCall)).toEqual({ ...alert, enabled: true });
});
