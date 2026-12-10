/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { ensureEntraActions } from "../azureGraph";
import { ROLE_READ_SCOPES } from "../../config/azureConfig";

const consent = vi.hoisted(() => ({ granted: true }));
vi.mock("../../auth/msal", () => ({ getToken: async () => "token", hasScopeConsent: async () => consent.granted }));

const GLOBAL_ADMIN = "62e90394-69f5-4237-9190-012177145e10";
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const account = { tenantId: "t" } as AccountInfo;

// The user holds these role templates; each role grants the listed actions. Other built-in roles can be listed too.
function stubRoles(roles: Record<string, string[]>, others: Record<string, string[]> = {}) {
  const definition = ([templateId, actions]: [string, string[]]) => ({ templateId, displayName: templateId, isBuiltIn: true, rolePermissions: [{ allowedResourceActions: actions }] });
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.includes("transitiveMemberOf")) return json({ value: Object.keys(roles).map((roleTemplateId) => ({ roleTemplateId })) });
    return json({ value: [...Object.entries(roles), ...Object.entries(others)].map(definition) });
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  consent.granted = true;
});

describe("ensureEntraActions", () => {
  it("passes Global Administrator without reading its role definition", async () => {
    stubRoles({ [GLOBAL_ADMIN]: [] });
    await expect(ensureEntraActions(account, ["microsoft.directory/userCredentialPolicies/basic/update"])).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("lets allTasks cover the actions under it, across roles", async () => {
    stubRoles({ a: ["microsoft.directory/users/allProperties/allTasks"], b: ["microsoft.directory/groups/create"] });
    await expect(ensureEntraActions(account, ["microsoft.directory/users/create", "microsoft.directory/groups/create"])).resolves.toBeUndefined();
  });

  it("names every action no role grants", async () => {
    stubRoles({ a: ["microsoft.directory/users/create", "microsoft.directory/groupsX/allTasks"] });
    await expect(ensureEntraActions(account, ["microsoft.directory/users/create", "microsoft.directory/groups/create", "microsoft.directory/domains/allProperties/allTasks"]))
      .rejects.toMatchObject({ name: "MissingAccessError", permissions: ["microsoft.directory/groups/create", "microsoft.directory/domains/allProperties/allTasks"] });
  });

  it("names the smallest built-in role that covers what's missing", async () => {
    stubRoles({}, {
      "Security Administrator": ["microsoft.directory/groups/create", "microsoft.directory/users/create", "microsoft.directory/domains/allProperties/allTasks"],
      "Groups Administrator": ["microsoft.directory/groups/create", "microsoft.directory/groups/delete"],
      "Users Administrator": ["microsoft.directory/users/create"],
    });
    await expect(ensureEntraActions(account, ["microsoft.directory/groups/create"]))
      .rejects.toMatchObject({ permissions: ["microsoft.directory/groups/create"], role: "Groups Administrator" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("asks for consent before reading any roles", async () => {
    consent.granted = false;
    stubRoles({});
    await expect(ensureEntraActions(account, ["microsoft.directory/users/create"]))
      .rejects.toMatchObject({ name: "MissingAccessError", permissions: [...ROLE_READ_SCOPES] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("skips Graph when the stage needs no Entra actions", async () => {
    stubRoles({});
    await ensureEntraActions(account, []);
    expect(fetch).not.toHaveBeenCalled();
  });
});
