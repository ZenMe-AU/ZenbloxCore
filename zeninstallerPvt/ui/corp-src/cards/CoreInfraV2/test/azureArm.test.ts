/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { ensureAppInsights, findDnsZone } from "../azureArm";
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
