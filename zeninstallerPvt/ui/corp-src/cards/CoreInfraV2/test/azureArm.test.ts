/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { allowFunctionAppOrigins, ensureAppInsights, findDnsZone } from "../azureArm";
import { azFetch } from "../../../api/azureFetch";

vi.mock("../../../auth/msal", () => ({ getToken: async () => "token" }));
vi.mock("../../../api/azureFetch", () => ({ ARM: "https://management.azure.com", azFetch: vi.fn() }));

const account = { tenantId: "tenant" } as AccountInfo;
const path = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Insights/components/zeninstaller-private-ai?api-version=2020-02-02";

describe("ensureAppInsights", () => {
  beforeEach(() => vi.resetAllMocks());

  it("disables IP masking when creating the component", async () => {
    vi.mocked(azFetch).mockRejectedValueOnce(new Error("404 not found")).mockResolvedValueOnce({});

    await expect(ensureAppInsights(account, "sub", "rg", "zeninstaller-private-ai", "region", "workspace-id")).resolves.toBe("created");
    expect(azFetch).toHaveBeenLastCalledWith("token", "https://management.azure.com", path, {
      method: "PUT",
      body: JSON.stringify({
        location: "region",
        kind: "web",
        properties: { Application_Type: "web", WorkspaceResourceId: "workspace-id", DisableIpMasking: true },
      }),
    });
  });

  it("leaves an existing component unchanged", async () => {
    vi.mocked(azFetch).mockResolvedValueOnce({});

    await expect(ensureAppInsights(account, "sub", "rg", "zeninstaller-private-ai", "region", "workspace-id")).resolves.toBe("exists");
    expect(azFetch).toHaveBeenCalledTimes(1);
  });
});

it("finds a DNS zone whatever the case of the saved domain", async () => {
  vi.mocked(azFetch).mockReset()
    .mockResolvedValueOnce({ value: [{ id: "/zone", name: "luke.example.net", properties: { nameServers: ["ns1.azure-dns.com."] } }] })
    .mockResolvedValueOnce({ properties: { TXTRecords: [{ value: ["MS=ms1"] }] } });

  await expect(findDnsZone(account, "sub", "Luke.example.net")).resolves.toEqual({ nameServers: ["ns1.azure-dns.com."], txtValues: ["MS=ms1"] });
});

describe("allowFunctionAppOrigins", () => {
  beforeEach(() => vi.resetAllMocks());

  const app = { properties: { cors: { allowedOrigins: ["https://old"] } } };
  const settings = { properties: { HUB_NAME: "terminal", ALLOWED_ORIGINS: "https://old" } };
  const writes = () => vi.mocked(azFetch).mock.calls
    .filter(([, , , options]) => options?.method === "PATCH" || options?.method === "PUT")
    .map(([, , , options]) => JSON.parse(options!.body as string).properties);

  it("adds a missing origin and keeps the existing origins and settings", async () => {
    vi.mocked(azFetch).mockImplementation(async (_token, _base, path) => path.includes("/config/web?") ? app : settings);

    await expect(allowFunctionAppOrigins(account, "sub", "rg", "app", ["https://old", "https://site"])).resolves.toBe(true);
    expect(writes()).toEqual([
      { cors: { allowedOrigins: ["https://old", "https://site"] } },
      { HUB_NAME: "terminal", ALLOWED_ORIGINS: "https://old,https://site" },
    ]);
  });

  it("writes nothing when every origin is already allowed", async () => {
    vi.mocked(azFetch).mockImplementation(async (_token, _base, path) => path.includes("/config/web?") ? app : settings);

    await expect(allowFunctionAppOrigins(account, "sub", "rg", "app", ["https://old"])).resolves.toBe(false);
    expect(writes()).toEqual([]);
  });
});
