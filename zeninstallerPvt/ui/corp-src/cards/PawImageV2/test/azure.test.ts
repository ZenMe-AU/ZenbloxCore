/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, it, vi } from "vitest";
import { azFetch } from "../../../api/azureFetch";
import { listBuildGroups, listTrustedLaunchVmSizes } from "../azure";

vi.mock("../../../auth/msal", async (importOriginal) => ({ ...await importOriginal<object>(), getToken: vi.fn(async () => "token") }));
vi.mock("../../../api/azureFetch", async (importOriginal) => ({ ...await importOriginal<object>(), azFetch: vi.fn() }));

const sku = (name: string, capabilities: Record<string, string>, restrictions: { type: string }[] = []) => ({
  resourceType: "virtualMachines",
  name,
  capabilities: Object.entries(capabilities).map(([key, value]) => ({ name: key, value })),
  restrictions,
});

it("keeps the region's x64 generation 2 sizes that allow Trusted Launch and aren't restricted, smallest first", async () => {
  vi.mocked(azFetch).mockResolvedValue({
    value: [
      sku("Standard_D8s_v5", { vCPUs: "8", MemoryGB: "32", HyperVGenerations: "V1,V2" }),
      sku("Standard_B4ms", { vCPUs: "4", MemoryGB: "16", HyperVGenerations: "V1,V2" }),
      sku("Standard_A1_v2", { vCPUs: "1", MemoryGB: "2", HyperVGenerations: "V1" }),
      sku("Standard_D2pls_v5", { vCPUs: "2", MemoryGB: "4", HyperVGenerations: "V2", CpuArchitectureType: "Arm64" }),
      sku("Standard_NoTl", { vCPUs: "2", MemoryGB: "4", HyperVGenerations: "V2", TrustedLaunchDisabled: "True" }),
      sku("Standard_Blocked", { vCPUs: "2", MemoryGB: "8", HyperVGenerations: "V2" }, [{ type: "Location" }]),
      sku("Standard_ZoneOnly", { vCPUs: "2", MemoryGB: "8", HyperVGenerations: "V2" }, [{ type: "Zone" }]),
      { ...sku("Premium_LRS", {}), resourceType: "disks" },
    ],
  });
  const account = { homeAccountId: "home", environment: "env", tenantId: "tenant", localAccountId: "local", username: "user" };
  expect(await listTrustedLaunchVmSizes(account, "sub", "australiaeast", "tenant")).toEqual([
    { name: "Standard_ZoneOnly", vCpus: 2, memoryGb: 8 },
    { name: "Standard_B4ms", vCpus: 4, memoryGb: 16 },
    { name: "Standard_D8s_v5", vCpus: 8, memoryGb: 32 },
  ]);
  expect(vi.mocked(azFetch).mock.lastCall![2]).toBe(
    "/subscriptions/sub/providers/Microsoft.Compute/skus?api-version=2021-07-01&$filter=location%20eq%20'australiaeast'",
  );
});

it("finds the PAW image's build groups, leaving out other images' and ones being deleted", async () => {
  const group = (name: string, purpose: string, provisioningState = "Succeeded") => ({ id: `/subscriptions/sub/resourceGroups/${name}`, name, tags: { builtBy: "packer", purpose }, properties: { provisioningState } });
  vi.mocked(azFetch).mockResolvedValue({ value: [group("left", "paw-golden-image"), group("going", "paw-golden-image", "Deleting"), group("speedify", "speedify-server-golden-image")] });
  expect(await listBuildGroups("token", "sub")).toEqual([{ id: "/subscriptions/sub/resourceGroups/left", name: "left" }]);
  expect(decodeURIComponent(vi.mocked(azFetch).mock.lastCall![2])).toBe(
    "/subscriptions/sub/resourcegroups?api-version=2021-04-01&$filter=tagName eq 'builtBy' and tagValue eq 'packer'",
  );
});
