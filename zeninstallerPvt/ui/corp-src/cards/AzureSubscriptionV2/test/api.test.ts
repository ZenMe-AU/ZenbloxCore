/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { beforeEach, expect, it, vi } from "vitest";
import { listSubscriptions } from "../api";

const mocks = vi.hoisted(() => ({ azFetch: vi.fn(), getToken: vi.fn() }));
vi.mock("../../../api/azureFetch", () => ({ azFetch: mocks.azFetch, ARM: "https://management.azure.com" }));
vi.mock("../../../auth/msal", () => ({ getToken: mocks.getToken }));

const account = {
  homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant-1",
  localAccountId: "local", username: "user@example.com",
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getToken.mockResolvedValue("token");
});

it("follows subscription pages and only returns enabled subscriptions in the selected tenant", async () => {
  mocks.azFetch
    .mockResolvedValueOnce({
      value: [{ subscriptionId: "other", displayName: "Other", tenantId: "tenant-2", state: "Enabled" }],
      nextLink: "https://management.azure.com/subscriptions?api-version=2020-01-01&$skiptoken=next",
    })
    .mockResolvedValueOnce({
      value: [
        { subscriptionId: "selected", displayName: "Selected", tenantId: "TENANT-1", state: "Enabled" },
        { subscriptionId: "disabled", displayName: "Disabled", tenantId: "tenant-1", state: "Disabled" },
      ],
    });
  await expect(listSubscriptions(account, "tenant-1")).resolves.toEqual([
    { id: "selected", displayName: "Selected", tenantId: "TENANT-1" },
  ]);
  expect(mocks.azFetch).toHaveBeenCalledTimes(2);
});

it("rejects malformed or untrusted subscription list responses", async () => {
  mocks.azFetch.mockResolvedValueOnce({});
  await expect(listSubscriptions(account, "tenant-1")).rejects.toThrow("invalid subscription list");
  mocks.azFetch.mockResolvedValueOnce({ value: [], nextLink: "https://unexpected.example/subscriptions" });
  await expect(listSubscriptions(account, "tenant-1")).rejects.toThrow("unexpected subscription list URL");
  expect(mocks.azFetch).toHaveBeenCalledTimes(2);
});
