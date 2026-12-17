/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import type { AzureAccount } from "../../types";
import { ARM, azFetch } from "../azureFetch";
import { listTenants } from "../azureGraph";

vi.mock("../../auth/msal", () => ({ getToken: vi.fn(async () => "token"), hasScopeConsent: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

it("propagates the tenant lookup correlation ID to ARM without discarding request headers", async () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ value: [] })));
  vi.stubGlobal("fetch", fetchMock);
  const correlationId = "0123456789abcdef0123456789abcdef";
  await listTenants({ tenantId: "tenant" } as AzureAccount, undefined, correlationId);

  const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
  expect(headers.get("authorization")).toBe("Bearer token");
  expect(headers.get("client-request-id")).toBe("01234567-89ab-cdef-0123-456789abcdef");
  expect(headers.get("traceparent")).toMatch(/^00-0123456789abcdef0123456789abcdef-(?!0{16})[0-9a-f]{16}-01$/);
});

it("preserves supplied headers and rejects invalid trace IDs before sending", async () => {
  const fetchMock = vi.fn(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  await azFetch("token", ARM, "/test", { headers: new Headers({ "x-example": "value" }) }, "0123456789abcdef0123456789abcdef");
  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("x-example")).toBe("value");
  await expect(azFetch("token", ARM, "/test", undefined, "00000000000000000000000000000000")).rejects.toThrow("Invalid W3C correlation ID");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
