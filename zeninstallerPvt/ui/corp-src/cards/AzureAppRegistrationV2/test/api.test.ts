/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, it, vi } from "vitest";
import type { AzureAccount } from "../../../types";
import { hasFederatedCredential } from "../api";

const azFetch = vi.hoisted(() => vi.fn());
vi.mock("../../../api/azureFetch", async (importOriginal) => ({ ...await importOriginal<object>(), azFetch }));
vi.mock("../../../auth/msal", () => ({ getToken: vi.fn(async () => "token") }));

const subject = "repo:org@1/repo@2:environment:dev";

it.each([
  ["this repo and environment", [{ subject: "repo:org@1/other@3:environment:dev" }, { subject }], true],
  ["another environment", [{ subject: "repo:org@1/repo@2:environment:prod" }], false],
  ["the old subject format", [{ subject: "repo:org/repo:environment:dev" }], false],
  ["nothing", [], false],
])("finds the app's GitHub link when it holds a credential for %s", async (_case, value, linked) => {
  azFetch.mockResolvedValueOnce({ value });

  await expect(hasFederatedCredential({} as AzureAccount, "client-id", subject, "tenant")).resolves.toBe(linked);

  expect(azFetch.mock.lastCall?.[2]).toBe("/applications(appId='client-id')/federatedIdentityCredentials");
});
