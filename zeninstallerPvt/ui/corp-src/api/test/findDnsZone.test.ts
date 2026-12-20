/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { findDnsZone } from "../azureArm";

vi.mock("../../auth/msal", () => ({ getToken: async () => "token" }));

afterEach(() => vi.unstubAllGlobals());

it("finds a DNS zone whatever the case of the saved domain", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(
    url.includes("/TXT/")
      ? { properties: { TXTRecords: [{ value: ["MS=ms1"] }] } }
      : { value: [{ id: "/zone", name: "luke.example.net", properties: { nameServers: ["ns1.azure-dns.com."] } }] },
  ), { status: 200 })));
  await expect(findDnsZone({ tenantId: "t" } as AccountInfo, "sub", "Luke.example.net"))
    .resolves.toEqual({ nameServers: ["ns1.azure-dns.com."], txtValues: ["MS=ms1"] });
});
