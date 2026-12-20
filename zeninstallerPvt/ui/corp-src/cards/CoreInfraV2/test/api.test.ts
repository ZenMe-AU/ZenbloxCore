/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { getResourceGroupLocation, listServiceLocations, verifyInstallerRedirects, updateInstallerRedirects } from "../api";

vi.mock("../../../auth/msal", () => ({ getToken: async () => "token" }));

afterEach(() => vi.unstubAllGlobals());

it("reads a group's region, null only when there is no such group", async () => {
  const read = (status: number, body: unknown) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
    return getResourceGroupLocation({ tenantId: "t" } as AccountInfo, "sub", "group");
  };
  await expect(read(200, { location: "uksouth" })).resolves.toBe("uksouth");
  await expect(read(404, {})).resolves.toBeNull();
  await expect(read(403, {})).rejects.toThrow("403");
});

const answer = (body: unknown) => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify(body), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
const account = { tenantId: "t" } as AccountInfo;

it("adds missing installer redirects in one update and preserves existing URLs", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(new Response(JSON.stringify({ spa: { redirectUris: ["https://old.example/"] } }), { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  await expect(updateInstallerRedirects(account, "app", ["https://old.example/", "https://private.example/core/"])).resolves.toEqual(["https://private.example/core/"]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][1]).toMatchObject({
    method: "PATCH",
    body: JSON.stringify({ spa: { redirectUris: ["https://old.example/", "https://private.example/core/"] } }),
  });
});

it("checks the saved sign-in app for each required redirect while allowing extras", async () => {
  const app = (redirectUris: string[]) => ({ value: [{ displayName: "Zeninstaller Private", spa: { redirectUris } }] });
  answer(app(["https://private.example/core/", "https://other.example/"]));
  await expect(verifyInstallerRedirects(account, "t", "client", "https://private.example/core/")).resolves.toBe(true);
  answer(app(["https://private.example/"]));
  await expect(verifyInstallerRedirects(account, "t", "client", "https://private.example/core/")).resolves.toBe(false);
  answer(app(["https://private.example/core/"]));
  await expect(verifyInstallerRedirects(account, "t", "client", "https://private.example/other/")).resolves.toBe(false);
  answer(app(["https://private.example/core/", "https://private.example/other/"]));
  await expect(verifyInstallerRedirects(account, "t", "client", "https://private.example/other/")).resolves.toBe(true);
  answer({ value: [{ displayName: "Other", spa: { redirectUris: ["https://private.example/core/"] } }] });
  await expect(verifyInstallerRedirects(account, "t", "client", "https://private.example/core/")).resolves.toBe(false);
});

it("surfaces app registration read failures rather than accepting an unknown configuration", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("denied", { status: 403 })));
  await expect(verifyInstallerRedirects(account, "t", "client", "https://private.example/core/")).rejects.toThrow("403");
  answer({});
  await expect(verifyInstallerRedirects(account, "t", "client", "https://private.example/core/")).rejects.toThrow("Invalid app registration response");
});

it("reads a resource type's regions by name, whatever its case", async () => {
  answer({ resourceTypes: [{ resourceType: "signalR", locations: ["UK South"] }, { resourceType: "webpubsub", locations: ["Australia East", "East US 2"] }] });
  await expect(listServiceLocations(account, "s", { resourceType: "Microsoft.SignalRService/webPubSub" })).resolves.toEqual(["australiaeast", "eastus2"]);
  await expect(listServiceLocations(account, "s", { resourceType: "Microsoft.SignalRService/other" })).resolves.toEqual([]);
});

it("asks App Service for a plan SKU's regions", async () => {
  const fetch = answer({ value: [{ name: "Japan East" }] });
  await expect(listServiceLocations(account, "s", { appServiceSku: "FlexConsumption" })).resolves.toEqual(["japaneast"]);
  expect(fetch.mock.calls[0][0]).toContain("/subscriptions/s/providers/Microsoft.Web/geoRegions?sku=FlexConsumption&");
});
