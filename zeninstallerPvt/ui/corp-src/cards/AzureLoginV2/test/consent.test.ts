/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { InteractionRequiredAuthError } from "@azure/msal-browser";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { createAppContext } from "../../../appContext";
import { checkConsent, collectConsentScopes } from "../consent";

const mocks = vi.hoisted(() => ({ getToken: vi.fn(), azFetch: vi.fn() }));
vi.mock("../../../auth/msal", () => ({ getToken: mocks.getToken }));
vi.mock("../../../api/azureFetch", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../../api/azureFetch")>(),
  azFetch: mocks.azFetch,
}));

const account = { homeAccountId: "home", tenantId: "tenant", environment: "login.microsoftonline.com", localAccountId: "local", username: "test@example.com" } as AccountInfo;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getToken.mockResolvedValue("token");
});

afterEach(() => vi.restoreAllMocks());

it("collects and deduplicates delegated scopes without including OIDC or pipeline application roles", () => {
  const store = createAppContext();
  store.update("access_pass_v2", {
    title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready",
    permissions: { status: "partial", azure: { tokenScopes: ["openid", "profile", "User.Read", "https://graph.microsoft.com/User.Read", "https://storage.azure.com/user_impersonation"], planApplicationGraphPermissions: ["pipeline-role-id"] } },
  });
  store.update("azure_app_registration_v2", {
    title: "App", currentBaseCardStatus: "ready", currentStatus: "ready", azureClientId: null, planClientId: null,
    permissions: { status: "partial", azure: { resourceAccess: {
      appConsent: ["https://graph.microsoft.com/User.Read", "https://graph.microsoft.com/Group.ReadWrite.All"],
      resourceProviders: [], armRoles: [], entraRoles: [],
    } } },
  });
  expect(collectConsentScopes(store.getSnapshot()).map(({ scope }) => scope)).toEqual([
    "https://graph.microsoft.com/Group.ReadWrite.All",
    "https://graph.microsoft.com/User.Read",
    "https://storage.azure.com/user_impersonation",
  ]);
});

it("checks each requested scope for the selected user and tenant without inspecting organisation grants", async () => {
  const scopes = [
    { resource: "https://graph.microsoft.com", name: "User.Read", scope: "https://graph.microsoft.com/User.Read" },
    { resource: "https://storage.azure.com", name: "user_impersonation", scope: "https://storage.azure.com/user_impersonation" },
  ];
  expect(await checkConsent(account, "selected-tenant", scopes)).toEqual([
    { scope: scopes[0], user: "available" },
    { scope: scopes[1], user: "available" },
  ]);
  expect(mocks.getToken.mock.calls).toEqual(scopes.map(({ scope }) => [account, [scope], "selected-tenant"]));
  expect(mocks.azFetch).not.toHaveBeenCalled();
});

it.each([
  [new InteractionRequiredAuthError("consent_required", "consent required"), "consent-required"],
  [new InteractionRequiredAuthError("invalid_grant", undefined, "AADSTS65001", "consent_required"), "consent-required"],
  [new InteractionRequiredAuthError("interaction_required", "interaction required"), "interaction-required"],
])("distinguishes missing consent from other interaction requirements (%s)", async (error, expected) => {
  const scope = { resource: "https://graph.microsoft.com", name: "User.Read", scope: "https://graph.microsoft.com/User.Read" };
  mocks.getToken.mockRejectedValue(error);
  expect(await checkConsent(account, "tenant", [scope])).toEqual([{ scope, user: expected }]);
  expect(mocks.azFetch).not.toHaveBeenCalled();
});

it("surfaces unexpected token errors instead of treating them as consent", async () => {
  const scope = { resource: "https://graph.microsoft.com", name: "User.Read", scope: "https://graph.microsoft.com/User.Read" };
  mocks.getToken.mockRejectedValueOnce(new Error("network unavailable"));
  await expect(checkConsent(account, "tenant", [scope])).rejects.toThrow("network unavailable");
});
