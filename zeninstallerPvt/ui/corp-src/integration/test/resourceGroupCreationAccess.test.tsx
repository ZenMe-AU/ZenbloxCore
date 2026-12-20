/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureManagementAccess, ensureResourceGroupCreationAccess } from "../../api/azureArm";
import { getAzureAccessFailureKind, MissingAzureAccessError } from "../../logic/azureAccessFailure";
import { MissingAccessError } from "../../logic/azureAccess";
import { useSubscriptionAccess, type SubscriptionAccess } from "../../hooks/util/useAzureAccessCheck";
import { useCardResourceAccess, type CardResourceAccess } from "../../hooks/util/useAzureCardAccess";
import { ARM_SCOPES } from "../../config/azureConfig";
import { AZURE_PIM_ACTIVATION_URL } from "../../logic/consoleUrls";
import type { AzureAccount } from "../../types";
import { zeninstallerPvtAccess } from "../../cards/PrivateZeninstallerV2/config";

const mocks = vi.hoisted(() => ({
  getToken: vi.fn(),
  azFetch: vi.fn(),
  ensureScopeConsent: vi.fn(),
  ensureRegistered: vi.fn(),
  ensureResourceGroup: vi.fn(),
}));

vi.mock("../../auth/msal", () => ({
  getToken: mocks.getToken,
  ensureScopeConsent: mocks.ensureScopeConsent,
  hasScopeConsent: async () => true,
}));
vi.mock("../../api/azureFetch", () => ({
  ARM: "https://management.azure.com",
  azFetch: mocks.azFetch,
}));
vi.mock("../../hooks/util/useProviderRegistration", () => ({
  useProviderRegistration: () => ({ ensureRegistered: mocks.ensureRegistered }),
}));
vi.mock("../../api/azureArm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/azureArm")>()),
  ensureResourceGroup: mocks.ensureResourceGroup,
  resourceGroupExists: vi.fn().mockResolvedValue(false),
  listLocations: vi.fn().mockResolvedValue([]),
  findStorageAccountGroup: vi.fn().mockResolvedValue(null),
  findDnsZone: vi.fn().mockResolvedValue(null),
}));
vi.mock("../../api/azureGraph", () => ({
  getExistingSP: vi.fn().mockResolvedValue(null),
  getEntraDomain: vi.fn().mockResolvedValue(null),
  listVerifiedDomains: vi.fn().mockResolvedValue([]),
  ensureEntraActions: vi.fn().mockResolvedValue(undefined), // The card's Entra roles pass; these tests are about ARM access.
}));

const account = { tenantId: "tenant-1", username: "installer" } as AzureAccount;

const writeAction = "Microsoft.Resources/subscriptions/resourceGroups/write";
const permissionsPath = "/subscriptions/sub-1/providers/Microsoft.Authorization/permissions?api-version=2022-04-01";
let root: Root | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  mocks.getToken.mockResolvedValue("arm-token");
  mocks.azFetch.mockReset().mockResolvedValue({ value: [] });
  mocks.ensureScopeConsent.mockResolvedValue(false);
  mocks.ensureRegistered.mockRejectedValue(new Error("Provider registration stopped for test"));
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
});

describe("subscription resource-group creation permissions", () => {
  it.each(["*", "Microsoft.Resources/*", writeAction.toUpperCase(), "Microsoft.Resources/subscriptions/*/write"])(
    "accepts effective permission %s",
    async (action) => {
      mocks.azFetch.mockResolvedValue({ value: [{ actions: [action], notActions: [] }] });
      await expect(ensureResourceGroupCreationAccess(account, "sub-1", "target-tenant")).resolves.toBeUndefined();
      expect(mocks.getToken).toHaveBeenCalledWith(account, ARM_SCOPES, "target-tenant", true);
      expect(mocks.azFetch).toHaveBeenCalledWith("arm-token", "https://management.azure.com", permissionsPath, { cache: "no-store" });
    }
  );

  it.each([
    [],
    [{ actions: ["*/read"], notActions: [] }],
    [{ actions: ["*"], notActions: [writeAction] }],
    [{ actions: ["*"], notActions: ["Microsoft.Resources/*"] }],
    [{ actions: ["MicrosoftXResources/*"], notActions: [] }],
    [{ actions: [], dataActions: ["*"] }],
  ].map((value) => ({ value })))("rejects permissions without subscription resource-group write access: $value", async ({ value }) => {
    mocks.azFetch.mockResolvedValue({ value });
    await expect(ensureResourceGroupCreationAccess(account, "sub-1")).rejects.toThrow(
      /Contributor access.*selected subscription sub-1.*individual resource group is not sufficient/s
    );
  });

  it("allows another grant to restore an action excluded by NotActions", async () => {
    mocks.azFetch.mockResolvedValue({
      value: [{ actions: ["*"], notActions: [writeAction] }, { actions: [writeAction] }],
    });

    await expect(ensureResourceGroupCreationAccess(account, "sub-1")).resolves.toBeUndefined();
  });

  it("includes the PIM activation link when access is denied or cannot be verified", async () => {
    await expect(ensureResourceGroupCreationAccess(account, "sub-1")).rejects.toThrow(AZURE_PIM_ACTIVATION_URL);
    mocks.azFetch.mockRejectedValueOnce(new Error("403 AuthorizationFailed"));
    await expect(ensureResourceGroupCreationAccess(account, "sub-1")).rejects.toThrow(AZURE_PIM_ACTIVATION_URL);
  });

  it("follows permission pages before rejecting access", async () => {
    mocks.azFetch
      .mockResolvedValueOnce({ value: [], nextLink: `https://management.azure.com${permissionsPath}&$skiptoken=next` })
      .mockResolvedValueOnce({ value: [{ actions: [writeAction] }] });
    await expect(ensureResourceGroupCreationAccess(account, "sub-1")).resolves.toBeUndefined();
    expect(mocks.azFetch).toHaveBeenLastCalledWith("arm-token", "https://management.azure.com", `${permissionsPath}&$skiptoken=next`, { cache: "no-store" });
  });

  it.each(["403 AuthorizationFailed", "Network unavailable", "AADSTS65001 consent_required"])(
    "fails closed and preserves verification errors: %s",
    async (message) => {
      mocks.azFetch.mockRejectedValue(new Error(message));
      await expect(ensureResourceGroupCreationAccess(account, "sub-1")).rejects.toThrow(
        `Could not verify resource-group creation access. You need Contributor access`
      );
      await expect(ensureResourceGroupCreationAccess(account, "sub-1")).rejects.toThrow(message);
    }
  );

  it("does not mistake token acquisition failure for verified access", async () => {
    mocks.getToken.mockRejectedValueOnce(new Error("Sign in again"));
    await expect(ensureResourceGroupCreationAccess(account, "sub-1")).rejects.toThrow("Sign in again");
    expect(mocks.azFetch).not.toHaveBeenCalled();
  });

  it("rejects a malformed permission response", async () => {
    mocks.azFetch.mockResolvedValue({});
    await expect(ensureResourceGroupCreationAccess(account, "sub-1")).rejects.toThrow("invalid subscription permissions response");
  });

  it("never sends the ARM token to an unexpected pagination host", async () => {
    mocks.azFetch.mockResolvedValue({ value: [], nextLink: "https://unexpected.example/permissions" });
    await expect(ensureResourceGroupCreationAccess(account, "sub-1")).rejects.toThrow("unexpected subscription permissions URL");
    expect(mocks.azFetch).toHaveBeenCalledTimes(1);
  });
});
describe("deployment access failure classification", () => {
  it("distinguishes confirmed missing grants from an unsuccessful permission lookup", async () => {
    const requirements = [{ scope: "/subscriptions/sub-1", actions: [writeAction] }];
    await expect(ensureManagementAccess(account, requirements)).rejects.toBeInstanceOf(MissingAccessError);
    const denied = new Error("403 /subscriptions/sub-1: AuthorizationFailed");
    mocks.azFetch.mockRejectedValueOnce(denied);
    await expect(ensureManagementAccess(account, requirements)).rejects.toMatchObject({ cause: denied });
  });

  it.each([
    { error: new MissingAzureAccessError("Missing grants"), kind: "permission" },
    { error: new Error("401 /subscriptions/sub-1: Unauthorized"), kind: "authentication" },
    { error: new Error("403 /subscriptions/sub-1: Forbidden"), kind: "permission" },
    { error: new Error("Storage read failed", { cause: new Error("403 /$web: Forbidden") }), kind: "permission" },
    { error: { status: 403 }, kind: "permission" },
    { error: { errorCode: "interaction_required" }, kind: "authentication" },
    { error: new Error("503 /subscriptions/sub-1: Unavailable"), kind: "request" },
    { error: new Error("Network unavailable"), kind: "request" },
    { error: new Error("Azure returned an invalid subscription permissions response"), kind: "request" },
    { error: new Error("Missing permissions guidance alone is not proof of denial"), kind: "request" },
  ])("classifies $kind without relying on remediation text: $error", ({ error, kind }) => {
    expect(getAzureAccessFailureKind(error)).toBe(kind);
  });

  it("preserves reported card failures and clears them on retry or target change", async () => {
    let access!: CardResourceAccess;
    function Harness({ subscriptionId = "sub-1" }) {
      access = useCardResourceAccess({ azureAccount: account, subscriptionId }, zeninstallerPvtAccess("site", "app", "zp-test-rg"));
      return null;
    }
    root = createRoot(document.createElement("div"));
    await act(async () => root!.render(<Harness />));
    expect(access).toMatchObject({ status: "warning", failureKind: null });
    await act(async () => access.reportFailure(new Error("401 /subscriptions/sub-1: Unauthorized")));
    expect(access).toMatchObject({ status: "error", failureKind: "authentication" });
    mocks.azFetch.mockImplementation(async (_token: string, _origin: string, path: string) =>
      path.includes("/permissions?") ? { value: [{ actions: ["*"], dataActions: ["*"] }] } : { value: [] }
    );
    await act(async () => access.retry());
    expect(access).toMatchObject({ status: "ready", failureKind: null, error: null });
    const requestFailure = new Error("Network unavailable");
    await act(async () => access.reportFailure(requestFailure));
    expect(access).toMatchObject({ status: "error", failureKind: "request", error: "Network unavailable" });
    mocks.getToken.mockImplementation(() => new Promise<string>(() => { }));
    await act(async () => root!.render(<Harness subscriptionId="sub-2" />));
    expect(access).toMatchObject({ status: "checking", failureKind: null, error: null });
  });

  it("preserves classification before formatting and clears it on retry or target change", async () => {
    const check = vi.fn().mockRejectedValue(new MissingAzureAccessError("Missing grants"));
    const format = () => "Formatted access details";
    let access!: SubscriptionAccess;
    function Harness({ subscriptionId = "sub-1" }) {
      access = useSubscriptionAccess({ azureAccount: account, subscriptionId }, check, format);
      return null;
    }
    root = createRoot(document.createElement("div"));
    await act(async () => root!.render(<Harness />));
    expect(access).toMatchObject({ status: "error", failureKind: "permission", error: "Formatted access details" });
    check.mockImplementation(() => new Promise<void>(() => { }));
    await act(async () => access.retry());
    expect(access).toMatchObject({ status: "checking", failureKind: null, error: null });
    check.mockResolvedValue(undefined);
    await act(async () => access.retry());
    expect(access).toMatchObject({ status: "ready", failureKind: null, error: null });
    check.mockImplementation(() => new Promise<void>(() => { }));
    await act(async () => root!.render(<Harness subscriptionId="sub-2" />));
    expect(access).toMatchObject({ status: "checking", failureKind: null, error: null });
  });
});
