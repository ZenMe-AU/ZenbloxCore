/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { ensureCardResourceAccess } from "../useAzureAccessCheck";
import type { ArmRole } from "../../../types";

// Every scope has consent except Mail.Send.
vi.mock("../../../auth/msal", () => ({ getToken: async () => "token", hasScopeConsent: async (_account: unknown, [scope]: string[]) => !scope.endsWith("/Mail.Send") }));

const account = { tenantId: "t" } as AccountInfo;
const NAME_CHECK = "Microsoft.Storage/checkNameAvailability/read";
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const check = (armRoles: ArmRole[]) => ensureCardResourceAccess(account, "s", { resourceProviders: [], appConsent: [], armRoles, entraRoles: [] });

// Every group exists, only the listed resources do, the caller holds nothing, and Function App "fa" sits in rg-old.
function stubAzure(existing: string[]) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/resources")) return json({ value: [{ id: "/subscriptions/s/resourceGroups/rg-old/providers/Microsoft.Web/sites/fa", name: "fa" }] });
    const scope = path.replace(/\/providers\/Microsoft\.Authorization\/permissions$/, "");
    if (scope === path) return json({});
    return scope.includes("/providers/") && !existing.includes(scope) ? new Response("not found", { status: 404 }) : json({ value: [] });
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe("ensureCardResourceAccess scopes", () => {
  const storage: ArmRole = { scope: { resourceGroup: "rg", resource: "Microsoft.Storage/storageAccounts/sa" }, actions: [], createActions: [NAME_CHECK] };

  it("checks createActions at the subscription while the resource is missing", async () => {
    stubAzure([]);
    await expect(check([storage])).resolves.toMatchObject({ missingRoles: [{ principalId: "", requirements: [{ scope: "/subscriptions/s", actions: [NAME_CHECK], dataActions: [] }] }] });
  });

  it("skips createActions once the resource exists", async () => {
    stubAzure(["/subscriptions/s/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sa"]);
    await expect(check([storage])).resolves.toEqual({ missingRoles: [], unregisteredProviders: [], missingConsent: [], needsElevation: false });
  });

  it("checks a missing resource in the group of the resource it locates by", async () => {
    stubAzure([]);
    await expect(check([{ scope: { resourceGroup: "rg", resource: "Microsoft.Web/serverfarms/plan", locate: "Microsoft.Web/sites/fa" }, actions: ["Microsoft.Web/serverfarms/write"] }]))
      .resolves.toMatchObject({ missingRoles: [{ principalId: "", requirements: [{ scope: "/subscriptions/s/resourceGroups/rg-old", actions: ["Microsoft.Web/serverfarms/write"], dataActions: [] }] }] });
  });

  it("doesn't look for a resource elsewhere while its own group isn't there", async () => {
    const fetch = vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === "/subscriptions/s/resourceGroups/rg") return new Response("not found", { status: 404 });
      return json(path.endsWith("/permissions") ? { value: [] } : { value: [] });
    });
    vi.stubGlobal("fetch", fetch);
    await expect(check([{ ...storage, scope: { resourceGroup: "rg", resource: "Microsoft.Storage/storageAccounts/sa", locate: true } }]))
      .resolves.toMatchObject({ missingRoles: [{ requirements: [{ scope: "/subscriptions/s", actions: expect.arrayContaining(["Microsoft.Resources/subscriptions/resourceGroups/write"]) }] }] });
    expect(fetch.mock.calls.filter(([url]) => new URL(url).pathname.endsWith("/resources"))).toEqual([]);
  });

  it("asks Azure for the providers and the scopes at once", async () => {
    let inFlight = 0;
    let most = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      const path = new URL(url).pathname;
      return json(path.endsWith("/permissions") ? { value: [{ actions: ["*"] }] } : { registrationState: "Registered" });
    }));
    const request = { resourceProviders: ["Microsoft.Web", "Microsoft.Storage", "Microsoft.Insights"], appConsent: [], entraRoles: [],
      armRoles: [{ scope: { resourceGroup: "rg-a" }, actions: ["Microsoft.Web/sites/write"] }, { scope: { resourceGroup: "rg-b" }, actions: ["Microsoft.Web/sites/write"] }] };
    await expect(ensureCardResourceAccess(account, "s", request)).resolves.toEqual({ missingRoles: [], unregisteredProviders: [], missingConsent: [], needsElevation: false });
    // Three providers and two groups, none waiting on another.
    expect(most).toBeGreaterThanOrEqual(5);
  });

  it("returns the providers that aren't registered once the caller may register them", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      if (path.endsWith("/permissions")) return json({ value: [{ actions: ["*"] }] });
      return json({ registrationState: path.endsWith("/Microsoft.AAD") ? "NotRegistered" : "Registered" });
    }));
    await expect(ensureCardResourceAccess(account, "s", { resourceProviders: ["Microsoft.Web", "Microsoft.AAD"], appConsent: [], armRoles: [], entraRoles: [] }))
      .resolves.toEqual({ missingRoles: [], unregisteredProviders: ["Microsoft.AAD"], missingConsent: [], needsElevation: false });
  });

  it("returns only the scopes without consent", async () => {
    stubAzure([]);
    const scopes = ["https://graph.microsoft.com/Application.ReadWrite.All", "https://graph.microsoft.com/Mail.Send"];
    await expect(ensureCardResourceAccess(account, "s", { resourceProviders: [], appConsent: scopes, armRoles: [], entraRoles: [] }))
      .resolves.toEqual({ missingRoles: [], unregisteredProviders: [], missingConsent: ["https://graph.microsoft.com/Mail.Send"], needsElevation: false });
  });

  it("reports missing roles, providers and consent together", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      json(new URL(url).pathname.endsWith("/permissions") ? { value: [] } : { registrationState: "NotRegistered" })));
    const request = { resourceProviders: ["Microsoft.AAD"], appConsent: ["https://graph.microsoft.com/Mail.Send"], entraRoles: [],
      armRoles: [{ scope: "subscription" as const, actions: ["Microsoft.Web/sites/write"] }] };
    await expect(ensureCardResourceAccess(account, "s", request)).resolves.toEqual({
      missingRoles: [{ principalId: "", requirements: [{ scope: "/subscriptions/s",
        actions: ["Microsoft.Resources/subscriptions/providers/read", "Microsoft.AAD/register/action", "Microsoft.Web/sites/write"], dataActions: [] }] }],
      unregisteredProviders: ["Microsoft.AAD"],
      missingConsent: ["https://graph.microsoft.com/Mail.Send"],
      needsElevation: false,
    });
  });

  const ROOT = "/providers/Microsoft.Management/managementGroups/t";
  const tenantRole: ArmRole = { scope: "tenant", actions: ["Microsoft.Authorization/roleAssignments/write"] };
  // The caller holds Owner on the subscription only; the root answers as given.
  const stubRoot = (root: () => Response) => vi.stubGlobal("fetch", vi.fn(async (url: string) =>
    new URL(url).pathname.startsWith(ROOT) ? root() : json({ value: [{ actions: ["*"] }] })));

  it("needs elevation when the tenant root is missing, also when Azure denies reading it", async () => {
    for (const root of [() => json({ value: [] }), () => new Response("denied", { status: 403 })]) {
      stubRoot(root);
      await expect(check([{ scope: "subscription", actions: ["Microsoft.Authorization/roleAssignments/write"] }, tenantRole]))
        .resolves.toMatchObject({ missingRoles: [{ principalId: "", requirements: [{ scope: ROOT, actions: ["Microsoft.Authorization/roleAssignments/write"], dataActions: [] }] }], needsElevation: true });
    }
  });

  it("doesn't need elevation when the root is granted or only another scope is missing", async () => {
    stubRoot(() => json({ value: [{ actions: ["Microsoft.Authorization/*"] }] }));
    await expect(check([tenantRole])).resolves.toMatchObject({ missingRoles: [], needsElevation: false });
    vi.stubGlobal("fetch", vi.fn(async () => json({ value: [] })));
    await expect(check([{ scope: "subscription", actions: ["Microsoft.Authorization/roleAssignments/write"] }]))
      .resolves.toMatchObject({ missingRoles: expect.any(Array), needsElevation: false });
  });

  it("preserves principal, scopes and denied actions without diagnostic prose", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      json(new URL(url).pathname.endsWith("/roleAssignments") ? { value: [] } : { value: [{ actions: ["*"] }] })));
    await expect(check([{
      objectId: "function-identity", scope: "subscription", actions: ["Microsoft.Web/sites/write"], dataActions: ["Microsoft.Storage/blobServices/containers/blobs/read"],
    }])).resolves.toMatchObject({
      missingRoles: [{ principalId: "function-identity", requirements: [{
        scope: "/subscriptions/s", actions: ["Microsoft.Web/sites/write"], dataActions: ["Microsoft.Storage/blobServices/containers/blobs/read"],
      }] }],
      needsElevation: false,
    });
  });
});
