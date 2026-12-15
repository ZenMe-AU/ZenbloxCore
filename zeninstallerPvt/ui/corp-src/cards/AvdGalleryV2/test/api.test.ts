/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { listServiceLocations } from "../api";

vi.mock("../../../auth/msal", () => ({ getToken: async () => "token" }));

afterEach(() => vi.unstubAllGlobals());

const answer = (body: unknown) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
};
const account = { tenantId: "t" } as AccountInfo;

it("reads a resource type's regions by name, whatever its case", async () => {
  answer({ resourceTypes: [{ resourceType: "workspaces", locations: ["UK South"] }, { resourceType: "hostpools", locations: ["Australia East", "East US 2"] }] });
  await expect(listServiceLocations(account, "s", "Microsoft.DesktopVirtualization/hostPools")).resolves.toEqual(["australiaeast", "eastus2"]);
  await expect(listServiceLocations(account, "s", "Microsoft.DesktopVirtualization/other")).resolves.toEqual([]);
});
