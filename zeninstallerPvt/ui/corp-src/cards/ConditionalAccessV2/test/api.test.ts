/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { beforeEach, expect, it, vi } from "vitest";
import type { AzureAccount } from "../../../types";
import { GROUPS_SCOPES, ORGANIZATION_SCOPES } from "../../../config/azureConfig";
import { getEntraLicence, getGroupByName, listGroupUsers, listUserAuthenticationMethods, sendSignInLogs, sendsSignInLogs } from "../api";

const { getToken, azFetch } = vi.hoisted(() => ({ getToken: vi.fn(), azFetch: vi.fn() }));
vi.mock("../../../auth/msal", () => ({ getToken }));
vi.mock("../../../api/azureFetch", async (importOriginal) => ({ ...await importOriginal<object>(), azFetch }));

const account = { homeAccountId: "home" } as AzureAccount;
const graph = "https://graph.microsoft.com/v1.0";

beforeEach(() => {
  vi.resetAllMocks();
  getToken.mockResolvedValue("token");
});

it("reads groups and their users with the existing scopes and mappings", async () => {
  azFetch.mockResolvedValueOnce({ value: [{ id: "group", displayName: "Admins" }] });
  expect(await getGroupByName(account, "Admins", "tenant")).toEqual({ id: "group", displayName: "Admins", description: "" });
  expect(azFetch).toHaveBeenLastCalledWith("token", graph, "/groups?$filter=displayName eq 'Admins'&$select=id,displayName,description");
  azFetch.mockResolvedValueOnce({ value: [{ id: "user", userPrincipalName: "user@example.com" }] });
  expect(await listGroupUsers(account, "group", "tenant")).toEqual([{ id: "user", displayName: "user@example.com", userPrincipalName: "user@example.com" }]);
  expect(azFetch).toHaveBeenLastCalledWith("token", graph, "/groups/group/members/microsoft.graph.user?$select=id,displayName,userPrincipalName&$top=999");
  expect(getToken).toHaveBeenCalledTimes(2);
  expect(getToken).toHaveBeenLastCalledWith(account, GROUPS_SCOPES, "tenant");
});

it("reads authentication methods with the existing permissions", async () => {
  const methods = [{ id: "key", "@odata.type": "#microsoft.graph.fido2AuthenticationMethod" }];
  azFetch.mockResolvedValueOnce({ value: methods });
  expect(await listUserAuthenticationMethods(account, "user", "tenant")).toEqual(methods);
  expect(getToken).toHaveBeenCalledWith(account, [
    "https://graph.microsoft.com/User.ReadWrite.All",
    "https://graph.microsoft.com/User-PasswordProfile.ReadWrite.All",
    "https://graph.microsoft.com/UserAuthenticationMethod.ReadWrite.All",
    "https://graph.microsoft.com/Policy.ReadWrite.AuthenticationMethod",
    "https://graph.microsoft.com/GroupMember.Read.All",
  ], "tenant");
  expect(azFetch).toHaveBeenCalledWith("token", graph, "/users/user/authentication/methods");
});

it("identifies enabled or grace-period Entra licences", async () => {
  azFetch.mockResolvedValueOnce({ value: [{ assignedPlans: [
    { servicePlanId: "41781fb2-bc02-4b7c-bd55-b576c07bb09d", capabilityStatus: "Enabled" },
    { servicePlanId: "eec0eb4f-6444-4f95-aba0-50c24d67f998", capabilityStatus: "Warning" },
  ] }] });
  expect(await getEntraLicence(account, "tenant")).toBe("p2");
  expect(getToken).toHaveBeenCalledWith(account, ORGANIZATION_SCOPES, "tenant");
  expect(azFetch).toHaveBeenCalledWith("token", graph, "/organization?$select=assignedPlans");
  azFetch.mockResolvedValueOnce({ value: [{ assignedPlans: [{ servicePlanId: "41781fb2-bc02-4b7c-bd55-b576c07bb09d", capabilityStatus: "Warning" }] }] });
  expect(await getEntraLicence(account, "tenant")).toBe("p1");
  azFetch.mockResolvedValueOnce({ value: [{ assignedPlans: [{ servicePlanId: "eec0eb4f-6444-4f95-aba0-50c24d67f998", capabilityStatus: "Disabled" }] }] });
  expect(await getEntraLicence(account, "tenant")).toBe("none");
});

it("counts the sign-in logs as sent only when every category goes to a workspace, and sends what no other setting does", async () => {
  const all = ["SignInLogs", "NonInteractiveUserSignInLogs", "ServicePrincipalSignInLogs"];
  const setting = (name: string, categories: string[], workspaceId: string | null = "workspace", enabled = true) =>
    ({ name, properties: { workspaceId, logs: categories.map((category) => ({ category, enabled })) } });
  for (const [found, sent] of [
    [[], false],
    [[setting("theirs", ["AuditLogs"])], false],
    [[setting("theirs", ["SignInLogs"])], false],
    [[setting("theirs", all, "workspace", false)], false],
    [[setting("theirs", all, null)], false],
    [[setting("theirs", all)], true],
    [[setting("theirs", all.slice(0, 1)), setting("zeninstaller-sign-in-logs", all.slice(1))], true],
  ] as const) {
    azFetch.mockResolvedValueOnce({ value: found });
    expect(await sendsSignInLogs(account, "tenant")).toBe(sent);
  }

  const written = async (found: unknown[]) => {
    azFetch.mockResolvedValueOnce({ value: found });
    await sendSignInLogs(account, "workspace", "tenant");
    const [, base, path, request] = azFetch.mock.lastCall!;
    expect([base, path, request.method]).toEqual(["https://management.azure.com", "/providers/microsoft.aadiam/diagnosticSettings/zeninstaller-sign-in-logs?api-version=2017-04-01", "PUT"]);
    return JSON.parse(request.body).properties;
  };
  expect(await written([])).toEqual({ workspaceId: "workspace", logs: all.map((category) => ({ category, enabled: true })) });
  expect((await written([setting("theirs", ["SignInLogs"])])).logs).toEqual(all.slice(1).map((category) => ({ category, enabled: true })));
  // Its own setting is replaced whole, so what it sent stays in.
  expect((await written([setting("zeninstaller-sign-in-logs", ["SignInLogs"])])).logs).toHaveLength(3);
});
