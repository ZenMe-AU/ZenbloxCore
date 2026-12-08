/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { InteractionRequiredAuthError } from "@azure/msal-browser";
import { beforeEach, expect, it, vi } from "vitest";
import { AzureHttpError } from "../../../api/azureFetch";
import { createAppContext } from "../../../appContext";
import type { AzureAccount } from "../../../types";
import { checkConsent, collectConsentScopes, CONSENT_READ_SCOPE } from "../consent";

const mocks = vi.hoisted(() => ({ getToken: vi.fn(), azFetch: vi.fn() }));
vi.mock("../../../auth/msal", () => ({ getToken: mocks.getToken }));
vi.mock("../../../api/azureFetch", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../../api/azureFetch")>(),
  azFetch: mocks.azFetch,
}));

const account = { homeAccountId: "home", tenantId: "tenant", environment: "login.microsoftonline.com", localAccountId: "local", username: "test@example.com" } as AzureAccount;
const clientId = "11111111-1111-1111-1111-111111111111";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getToken.mockResolvedValue("token");
});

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

it("checks each user scope and only counts tenant-wide grants for the matching resource, including later pages", async () => {
  const scopes = [
    { resource: "https://graph.microsoft.com", name: "User.Read", scope: "https://graph.microsoft.com/User.Read" },
    { resource: "https://storage.azure.com", name: "user_impersonation", scope: "https://storage.azure.com/user_impersonation" },
  ];
  mocks.getToken.mockImplementation(async (_account, requested: string[]) => {
    if (requested[0] === scopes[1].scope) throw new InteractionRequiredAuthError("consent_required", "consent required");
    return "token";
  });
  mocks.azFetch.mockImplementation(async (_token, _base, path: string) => {
    if (path.includes("00000003-0000")) return { id: "graph" };
    if (path.includes("e406a681")) return { id: "storage" };
    if (path.includes("skiptoken")) return { value: [{ consentType: "AllPrincipals", resourceId: "storage", scope: "different" }] };
    return {
      value: [
        { consentType: "Principal", resourceId: "storage", scope: "user_impersonation" },
        { consentType: "AllPrincipals", resourceId: "graph", scope: "User.Read" },
      ],
      "@odata.nextLink": "https://graph.microsoft.com/v1.0/servicePrincipals/test/oauth2PermissionGrants?$skiptoken=next",
    };
  });
  expect(await checkConsent(account, "tenant", clientId, scopes)).toEqual([
    { scope: scopes[0], user: "available", organisation: "granted" },
    { scope: scopes[1], user: "consent-required", organisation: "missing" },
  ]);
  expect(mocks.getToken).toHaveBeenCalledWith(account, [CONSENT_READ_SCOPE], "tenant");
});

it("does not mistake personal consent or missing directory read access for organisation consent", async () => {
  const scope = { resource: "https://graph.microsoft.com", name: "User.Read", scope: "https://graph.microsoft.com/User.Read" };
  mocks.getToken.mockImplementation(async (_account, requested: string[]) => {
    if (requested[0] === CONSENT_READ_SCOPE) throw new InteractionRequiredAuthError("consent_required", "consent required");
    return "token";
  });
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await checkConsent(account, "tenant", clientId, [scope])).toEqual([{ scope, user: "available", organisation: "unverified" }]);
  expect(mocks.azFetch).not.toHaveBeenCalled();
  warning.mockRestore();
});

it("reports insufficient directory role as unverified, but surfaces other Graph errors", async () => {
  const scope = { resource: "https://graph.microsoft.com", name: "User.Read", scope: "https://graph.microsoft.com/User.Read" };
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  mocks.azFetch.mockRejectedValueOnce(new AzureHttpError(403, "denied"));
  expect(await checkConsent(account, "tenant", clientId, [scope])).toEqual([{ scope, user: "available", organisation: "unverified" }]);
  mocks.azFetch.mockRejectedValueOnce(new AzureHttpError(500, "server error"));
  await expect(checkConsent(account, "tenant", clientId, [scope])).rejects.toThrow("server error");
  warning.mockRestore();
});

it("rejects untrusted pagination and malformed grant responses", async () => {
  const scope = { resource: "https://graph.microsoft.com", name: "User.Read", scope: "https://graph.microsoft.com/User.Read" };
  mocks.azFetch.mockResolvedValueOnce({ id: "graph" }).mockResolvedValueOnce({
    value: [], "@odata.nextLink": "https://example.com/v1.0/next",
  });
  await expect(checkConsent(account, "tenant", clientId, [scope])).rejects.toThrow("Invalid delegated consent pagination URL");
  mocks.azFetch.mockResolvedValueOnce({ id: "graph" }).mockResolvedValueOnce({ value: [{ consentType: "AllPrincipals" }] });
  await expect(checkConsent(account, "tenant", clientId, [scope])).rejects.toThrow("Invalid delegated consent grant");
});

it("keeps other interaction requirements and unsupported resources distinct from missing consent", async () => {
  const scope = { resource: "https://example.com", name: "read", scope: "https://example.com/read" };
  mocks.getToken.mockImplementation(async (_account, requested: string[]) => {
    if (requested[0] === scope.scope) throw new InteractionRequiredAuthError("interaction_required", "interaction required");
    return "token";
  });
  mocks.azFetch.mockResolvedValue({ value: [] });
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await checkConsent(account, "tenant", clientId, [scope])).toEqual([
    { scope, user: "interaction-required", organisation: "unverified" },
  ]);
  warning.mockRestore();
});
