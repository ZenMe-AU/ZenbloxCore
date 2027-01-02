/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@mui/material";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, type AppContext } from "../../../appContext";
import { checkPrerequisites } from "../../../components/baseCard/useBaseCard";
import type { Lifecycle } from "../stateMachine";
import { useAzureLoginV2, type UseAzureLoginV2 } from "../useAzureLoginV2";
import AzureLoginV2 from "../AzureLoginV2";
import { BrowserAuthError, type AccountInfo } from "@azure/msal-browser";
import { collectConsentScopes, type ConsentResult, type ConsentScope } from "../consent";
import theme from "../../../theme";

const { msalMocks, configMocks, boundaryMocks } = vi.hoisted(() => ({
  msalMocks: { getMsal: vi.fn(), getToken: vi.fn(), listTenants: vi.fn(), checkConsent: vi.fn(), stripMsalRedirectHash: vi.fn() },
  configMocks: { clientId: "client-id" as string | undefined },
  boundaryMocks: { failWarning: false },
}));

vi.mock("../../../components/WarningNotice/WarningNotice", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../components/WarningNotice/WarningNotice")>();
  return {
    default: (props: Parameters<typeof original.default>[0]) => {
      if (boundaryMocks.failWarning) throw new Error("sensitive render error");
      return createElement(original.default, props);
    },
  };
});

vi.mock("../../../auth/msal", () => ({
  getMsal: msalMocks.getMsal,
  getToken: msalMocks.getToken,
  stripMsalRedirectHash: msalMocks.stripMsalRedirectHash,
  MSA_TENANT: "msa-tenant",
  bridgeRedirectUri: () => "http://localhost/redirect.html",
  acquireSilent: (msal: { acquireTokenSilent: (request: object) => unknown }, request: object) =>
    msal.acquireTokenSilent({ ...request, redirectUri: "http://localhost/redirect.html" }),
  LOGIN_AUTHORITY: "https://login.microsoftonline.com/common",
  PINNED_TENANT_ID: undefined,
  cleanTenantId: (tenant?: string | null) => tenant?.trim() || undefined,
  isSessionExpired: () => false, // These tests are about consent; msalSession.test covers an expired sign-in.
  reportSessionExpired: vi.fn(),
  renewSession: vi.fn(),
  sessionExpiry: { subscribe: () => () => {}, getSnapshot: () => null, getServerSnapshot: () => null },
}));

vi.mock("../../../api/azureGraph", () => ({ listTenants: msalMocks.listTenants }));
vi.mock("../consent", async (importOriginal) => ({
  ...await importOriginal<typeof import("../consent")>(),
  checkConsent: msalMocks.checkConsent,
}));

vi.mock("../../../config/azureConfig", () => ({
  get AZURE_CLIENT_ID() { return configMocks.clientId; },
  LOGIN_SCOPES: ["login.scope"],
  ARM_SCOPES: ["arm.scope"],
}));

const V2_TENANT_KEY = "zeninstaller_arm_tenant_v2";
const CONSENT_REDIRECT_KEY = "zeninstaller_consent_redirect_v2";
const CONSENT_CONTEXT_KEY = "zeninstaller_consent_context_v2";
const CONSENT_SKIP_KEY = "zeninstaller_consent_skip_v2";
const V1_TENANT_KEY = "zeninstaller_arm_tenant";

const mfaClaims = JSON.stringify({ access_token: { acrs: { essential: true, values: ["p1"] } } });

const homeAccount = {
  username: "org@example.com",
  homeAccountId: "home",
  environment: "login.microsoftonline.com",
  tenantId: "tenant-home",
  localAccountId: "local",
  idToken: "secret-id-token",
  tenantProfiles: new Map([["tenant-1", {}], ["tenant-2", {}]]),
} as AccountInfo;

function createMsal(accounts: AccountInfo[]) {
  return {
    handleRedirectPromise: vi.fn().mockResolvedValue(null),
    getAllAccounts: vi.fn().mockReturnValue(accounts),
    loginRedirect: vi.fn().mockResolvedValue(undefined),
    // By default the silent-first precheck finds nothing granted and pop-ups are blocked, so the redirect paths run.
    acquireTokenSilent: vi.fn(async (request?: { cacheLookupPolicy?: unknown }) => {
      if (request?.cacheLookupPolicy !== undefined) throw new Error("interaction required");
    }),
    acquireTokenRedirect: vi.fn().mockResolvedValue(undefined),
    loginPopup: vi.fn().mockRejectedValue(new BrowserAuthError("popup_window_error")),
    acquireTokenPopup: vi.fn().mockRejectedValue(new BrowserAuthError("popup_window_error")),
    clearCache: vi.fn().mockResolvedValue(undefined),
  };
}

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((resolvePromise, rejectPromise) => { resolve = resolvePromise; reject = rejectPromise; });
  return { promise, resolve, reject };
}

// Render the hook with its AppContext store so publication uses the production path.
async function renderCard(store: AppContext) {
  const card: { latest?: UseAzureLoginV2; history: Lifecycle[]; root?: Root } = { history: [] };
  function Harness() {
    const value = useAzureLoginV2(store);
    card.latest = value;
    const lifecycle = value.baseCardContext.stateMachine!.currentState;
    if (card.history.at(-1) !== lifecycle) card.history.push(lifecycle);
    return null;
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  card.root = createRoot(document.createElement("div"));
  await act(async () => card.root!.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  return card as typeof card & { latest: UseAzureLoginV2; root: Root };
}

const downstream = { cardId: "proto_card", title: "Downstream", lifecycle: "loading", prerequisiteIds: ["azure_login_v2"] } as const;

describe("useAzureLoginV2", () => {
  let root: Root | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    configMocks.clientId = "client-id";
    boundaryMocks.failWarning = false;
    sessionStorage.clear();
    msalMocks.getToken.mockResolvedValue("arm-token");
    msalMocks.checkConsent.mockResolvedValue([]);
    msalMocks.listTenants.mockResolvedValue([
      { tenantId: "tenant-1", displayName: "Tenant One" },
      { tenantId: "tenant-2", displayName: "Tenant Two" },
    ]);
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = undefined;
    vi.restoreAllMocks();
  });

  it("does not grant consent when the Azure client ID is missing", async () => {
    configMocks.clientId = undefined;
    msalMocks.getMsal.mockResolvedValue(createMsal([homeAccount]));
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("error");
    expect(card.latest.privateContext.consent.lifecycle).toBe("error");
    expect(msalMocks.checkConsent).not.toHaveBeenCalled();
    expect(msalMocks.stripMsalRedirectHash).toHaveBeenCalled();
  });

  it("reports an unavailable authentication client instead of treating it as a signed-out session", async () => {
    msalMocks.getMsal.mockResolvedValue(null);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;

    expect(card.latest.baseCardContext.lifecycle).toBe("error");
    expect(card.latest.privateContext.loginError).toContain("Azure authentication configuration");
    expect(msalMocks.stripMsalRedirectHash).toHaveBeenCalled();
  });

  it("does not run a consent recheck without a verified tenant", async () => {
    msalMocks.getMsal.mockResolvedValue(createMsal([homeAccount]));
    const card = await renderCard(createAppContext());
    root = card.root;

    await act(async () => card.latest.privateContext.recheckConsent());
    expect(msalMocks.checkConsent).not.toHaveBeenCalled();
    expect(card.latest.privateContext.consentError).toContain("Confirm your Azure account and tenant");
  });

  it("isolates a card hook failure outside the entrypoint", async () => {
    const store = createAppContext();
    vi.spyOn(store, "getSnapshot").mockImplementation(() => { throw new Error("sensitive store failure"); });
    const container = document.createElement("div");
    const caught = vi.fn();
    const queryClient = new QueryClient();
    root = createRoot(container, { onCaughtError: caught });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    await act(async () => root!.render(<QueryClientProvider client={queryClient}><AzureLoginV2 appCtx={store} /></QueryClientProvider>));
    expect(container.textContent).toContain("Couldn't display Azure Login");
    const diagnostic = logged.mock.calls.find(([message]) => message === "Azure Login: section render failed");
    expect(diagnostic?.[1]).toMatchObject({ section: "Azure Login", systemInitiated: true, correlationId: expect.stringMatching(/^[0-9a-f]{32}$/) });
    expect(JSON.stringify(diagnostic)).not.toContain("sensitive store failure");
  });

  it("opens after restoring a sign-in that needs tenant confirmation and respects manual collapse", async () => {
    const redirect = deferred();
    const tenants = deferred();
    const msal = createMsal([homeAccount]);
    msal.handleRedirectPromise.mockReturnValue(redirect.promise);
    msalMocks.getMsal.mockResolvedValue(msal);
    msalMocks.listTenants.mockImplementation(async () => {
      await tenants.promise;
      return [{ tenantId: "tenant-1", displayName: "Tenant One" }];
    });
    const store = createAppContext();
    const container = document.createElement("div");
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(container);
    const render = () => root!.render(<StrictMode><QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><AzureLoginV2 appCtx={store} /></ThemeProvider></QueryClientProvider></StrictMode>);

    await act(async () => render());
    const title = () => container.querySelector<HTMLButtonElement>("#card-title-azure_login_v2 button")!;
    expect(title().getAttribute("aria-expanded")).toBe("false");
    await act(async () => {
      redirect.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container.textContent).toContain("Select a tenant");
    expect(title().getAttribute("aria-expanded")).toBe("false");
    await act(async () => {
      tenants.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await vi.waitFor(() => expect(title().getAttribute("aria-expanded")).toBe("true"));
    expect(container.textContent).toContain("Confirm tenant");

    await act(async () => title().click());
    await act(async () => render());
    expect(title().getAttribute("aria-expanded")).toBe("false");
    await act(async () => root!.unmount());
    root = undefined;
    queryClient.clear();
  });

  it.each(["available", "consent-required", "error"] as const)("waits for automatic tenant and consent checks before opening for %s", async (consent) => {
    const tenants = deferred();
    const confirmation = deferred();
    const consentCheck = deferred();
    const msal = createMsal([homeAccount]);
    msal.acquireTokenSilent.mockImplementationOnce(async () => { await confirmation.promise; });
    msalMocks.getMsal.mockResolvedValue(msal);
    msalMocks.listTenants.mockImplementation(async () => {
      await tenants.promise;
      return [{ tenantId: "tenant-2", displayName: "Tenant Two" }];
    });
    msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) => {
      await consentCheck.promise;
      if (consent === "error") throw new Error("consent check failed");
      return scopes.map((scope) => ({ scope, user: consent }));
    });
    if (consent === "error") vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(container);
    const store = createAppContext({ tenant: "tenant-2" });
    await act(async () => root!.render(<StrictMode><QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><AzureLoginV2 appCtx={store} /></ThemeProvider></QueryClientProvider></StrictMode>));
    const title = () => container.querySelector<HTMLButtonElement>("#card-title-azure_login_v2 button")!;
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    await act(async () => { await settle(); });
    await vi.waitFor(() => expect(msalMocks.listTenants).toHaveBeenCalled());
    expect(title().getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).toContain("Checking session...");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ currentBaseCardStatus: "loading", currentStatus: "loading", azureAccount: null, azureTenantId: null });
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(["azure_login_v2"]);

    await act(async () => { tenants.resolve(); await settle(); });
    await vi.waitFor(() => expect(msal.acquireTokenSilent).toHaveBeenCalledTimes(1));
    expect(title().getAttribute("aria-expanded")).toBe("false");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ currentBaseCardStatus: "loading", currentStatus: "loading" });

    await act(async () => { confirmation.resolve(); await settle(); });
    await vi.waitFor(() => expect(msalMocks.checkConsent).toHaveBeenCalled());
    expect(title().getAttribute("aria-expanded")).toBe("false");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ currentBaseCardStatus: "loading", currentStatus: "loading" });

    await act(async () => { consentCheck.resolve(); await settle(); });
    if (consent === "available") {
      await vi.waitFor(() => expect(store.getSnapshot().cards.azure_login_v2?.currentStatus).toBe("consent-granted"));
    }
    await vi.waitFor(() => expect(title().getAttribute("aria-expanded")).toBe(consent === "available" ? "false" : "true"));
    expect(store.getSnapshot().cards.azure_login_v2?.currentBaseCardStatus).toBe(consent === "available" ? "complete" : "action");
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(consent === "available" ? [] : ["azure_login_v2"]);
    expect(msal.acquireTokenSilent).toHaveBeenCalledTimes(1);
    expect(msal.loginPopup).not.toHaveBeenCalled();
    if (consent !== "available") {
      expect(container.textContent).toContain("Request consent");
      if (consent === "error") expect(container.textContent).toContain("Couldn't check Azure consent.");
      await act(async () => title().click());
      await act(async () => root!.render(<StrictMode><QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><AzureLoginV2 appCtx={store} /></ThemeProvider></QueryClientProvider></StrictMode>));
      expect(title().getAttribute("aria-expanded")).toBe("false");
    }
    await act(async () => root!.unmount());
    root = undefined;
    queryClient.clear();
  });

  it("opens after automatic tenant verification fails", async () => {
    const confirmation = deferred();
    const msal = createMsal([homeAccount]);
    msal.acquireTokenSilent.mockImplementationOnce(async () => { await confirmation.promise; });
    msalMocks.getMsal.mockResolvedValue(msal);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(container);
    const store = createAppContext({ tenant: "tenant-2" });
    await act(async () => root!.render(<QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><AzureLoginV2 appCtx={store} /></ThemeProvider></QueryClientProvider>));
    const title = () => container.querySelector<HTMLButtonElement>("#card-title-azure_login_v2 button")!;
    await vi.waitFor(() => expect(msal.acquireTokenSilent).toHaveBeenCalled());
    expect(title().getAttribute("aria-expanded")).toBe("false");
    expect(store.getSnapshot().cards.azure_login_v2?.currentBaseCardStatus).toBe("loading");
    await act(async () => { confirmation.reject(new Error("interaction required")); await new Promise((resolve) => setTimeout(resolve, 0)); });
    await vi.waitFor(() => expect(title().getAttribute("aria-expanded")).toBe("true"));
    expect(store.getSnapshot().cards.azure_login_v2?.currentBaseCardStatus).toBe("error");
    expect(container.textContent).toContain("Couldn't reach that tenant");
    expect(msal.loginPopup).not.toHaveBeenCalled();
    await act(async () => root!.unmount());
    root = undefined;
    queryClient.clear();
  });

  it.each(["signed out", "tenant already confirmed"] as const)("keeps the card collapsed when %s", async (scenario) => {
    if (scenario === "tenant already confirmed") {
      sessionStorage.setItem(V2_TENANT_KEY, "tenant-1");
      msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) =>
        scopes.map((scope) => ({ scope, user: "available" })),
      );
    }
    msalMocks.getMsal.mockResolvedValue(createMsal(scenario === "signed out" ? [] : [homeAccount]));
    const container = document.createElement("div");
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(container);
    await act(async () => root!.render(<QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><AzureLoginV2 appCtx={createAppContext()} /></ThemeProvider></QueryClientProvider>));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container.querySelector("#card-title-azure_login_v2 button")?.getAttribute("aria-expanded")).toBe("false");
    await act(async () => root!.unmount());
    root = undefined;
    queryClient.clear();
  });

  it("shows its private context in card info without duplicating other contexts", async () => {
    msalMocks.getMsal.mockResolvedValue(createMsal([homeAccount]));
    const container = document.createElement("div");
    document.body.appendChild(container);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(container);
    try {
      await act(async () => root!.render(<QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><AzureLoginV2 appCtx={createAppContext()} /></ThemeProvider></QueryClientProvider>));
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      const title = container.querySelector<HTMLButtonElement>("#card-title-azure_login_v2 button")!;
      if (title.getAttribute("aria-expanded") === "false") await act(async () => title.click());
      await act(async () => container.querySelector("#card-title-azure_login_v2")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true })));
      await act(async () => document.body.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!.click());
      const viewer = container.querySelector('[aria-label="privateContext JSON"]')!;
      expect(viewer.textContent).toContain("signedInUsername");
      expect(viewer.textContent).not.toContain("baseCardContext");
      expect(viewer.textContent).not.toContain("appContext");
      expect(viewer.textContent).not.toContain("secret-id-token");
    } finally {
      await act(async () => root!.unmount());
      root = undefined;
      queryClient.clear();
      container.remove();
    }
  });

  it("derives consent from published permissions and redirects only the requested resource scopes", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const store = createAppContext();
    store.update("access_pass_v2", {
      title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready",
      permissions: { status: "partial", azure: { tokenScopes: ["User.Read", "https://graph.microsoft.com/User.Read", "https://storage.azure.com/user_impersonation"] } },
    });
    const card = await renderCard(store);
    root = card.root;
    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({
      permissions: { status: "partial", azure: { tokenScopes: ["login.scope", "arm.scope"] } },
    });
    expect(card.latest.privateContext.consentScopes).toEqual(expect.arrayContaining([
      expect.objectContaining({ scope: "https://graph.microsoft.com/User.Read" }),
      expect.objectContaining({ scope: "https://storage.azure.com/user_impersonation" }),
    ]));
    expect(msalMocks.checkConsent).toHaveBeenLastCalledWith(homeAccount, "tenant-1", expect.arrayContaining([
      expect.objectContaining({ scope: "https://graph.microsoft.com/User.Read" }),
    ]));

    await act(async () => {
      store.update("access_pass_v2", {
        title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready",
        permissions: { status: "partial", azure: { tokenScopes: [
          "User.Read", "https://graph.microsoft.com/User.Read", "https://graph.microsoft.com/Group.Read.All",
          "https://storage.azure.com/user_impersonation",
        ] } },
      });
    });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.privateContext.consentScopes).toEqual(expect.arrayContaining([
      expect.objectContaining({ scope: "https://graph.microsoft.com/Group.Read.All" }),
    ]));
    expect(msalMocks.checkConsent).toHaveBeenLastCalledWith(homeAccount, "tenant-1", expect.arrayContaining([
      expect.objectContaining({ scope: "https://graph.microsoft.com/Group.Read.All" }),
    ]));

    vi.spyOn(console, "error").mockImplementation(() => {});
    msal.acquireTokenRedirect.mockRejectedValueOnce(new Error("redirect failed"));
    await act(async () => card.latest.privateContext.requestConsent());
    expect(card.latest.privateContext.consentError).toMatch(/Couldn't start the consent request/);
    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBeNull();
    expect(sessionStorage.getItem(CONSENT_REDIRECT_KEY)).toBeNull();

    await act(async () => card.latest.privateContext.requestConsent());
    expect(msal.acquireTokenRedirect).toHaveBeenLastCalledWith(expect.objectContaining({
      account: homeAccount, authority: "https://login.microsoftonline.com/tenant-1",
      scopes: expect.arrayContaining(["https://graph.microsoft.com/User.Read", "https://graph.microsoft.com/Group.Read.All"]),
      extraScopesToConsent: ["https://storage.azure.com/user_impersonation"],
    }));
    const request = msal.acquireTokenRedirect.mock.calls.at(-1)?.[0];
    expect(request).not.toHaveProperty("prompt"); // Entra asks for consent only when something is missing.
    expect(request.scopes.filter((scope: string) => scope === "https://graph.microsoft.com/User.Read")).toHaveLength(1);
    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBe("tenant-1");
    expect(sessionStorage.getItem(CONSENT_REDIRECT_KEY)).toBe("true");
  });

  it("requests combined consent for an explicitly selected tenant", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const store = createAppContext();
    store.update("access_pass_v2", {
      title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready",
      permissions: { status: "partial", azure: { tokenScopes: [
        "https://graph.microsoft.com/Group.Read.All",
        "https://storage.azure.com/user_impersonation",
        "https://management.azure.com/user_impersonation",
      ] } },
    });
    const card = await renderCard(store);
    root = card.root;

    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    expect(msal.loginRedirect).not.toHaveBeenCalled();

    msal.acquireTokenSilent.mockClear();
    msalMocks.checkConsent.mockClear();
    await act(async () => card.latest.privateContext.selectTenant("tenant-2", true));
    expect(msal.loginRedirect).toHaveBeenCalledWith(expect.objectContaining({
      account: homeAccount,
      authority: "https://login.microsoftonline.com/tenant-2",
      scopes: expect.arrayContaining(["https://management.azure.com/user_impersonation"]),
      extraScopesToConsent: expect.arrayContaining([
        "https://graph.microsoft.com/Group.Read.All",
        "https://storage.azure.com/user_impersonation",
      ]),
      claims: mfaClaims,
    }));
    expect(msal.loginRedirect.mock.calls[0][0]).not.toHaveProperty("prompt");
    expect(msal.loginRedirect.mock.calls[0][0].extraScopesToConsent).not.toContain("https://management.azure.com/user_impersonation");
    expect(msal.acquireTokenRedirect).not.toHaveBeenCalled();
    expect(msalMocks.checkConsent).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(CONSENT_REDIRECT_KEY)).toBe("tenant");
  });

  it("confirms an already consented tenant without any Microsoft prompt", async () => {
    const msal = createMsal([homeAccount]);
    msal.acquireTokenSilent.mockResolvedValue(undefined);
    msalMocks.getMsal.mockResolvedValue(msal);
    const store = createAppContext();
    store.update("access_pass_v2", {
      title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready",
      permissions: { status: "partial", azure: { tokenScopes: ["https://graph.microsoft.com/Group.Read.All"] } },
    });
    const card = await renderCard(store);
    root = card.root;

    await act(async () => card.latest.privateContext.selectTenant("tenant-2", true));
    expect(msal.loginPopup).not.toHaveBeenCalled();
    expect(msal.loginRedirect).not.toHaveBeenCalled();
    expect(card.history).toContain("tenant-confirmed");
    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBe("tenant-2");
  });

  it("asks for MFA when an already consented sign-in was made without it", async () => {
    const msal = createMsal([homeAccount]);
    msal.acquireTokenSilent.mockImplementation(async (request?: { claims?: string }) => {
      if (request?.claims) throw new Error("interaction required");
    });
    msal.loginPopup.mockResolvedValue({ account: homeAccount });
    msalMocks.getMsal.mockResolvedValue(msal);
    const card = await renderCard(createAppContext());
    root = card.root;

    await act(async () => card.latest.privateContext.selectTenant("tenant-2", true));
    expect(msal.acquireTokenSilent).toHaveBeenCalledWith(expect.objectContaining({ scopes: ["arm.scope"], claims: mfaClaims }));
    expect(msal.loginPopup).toHaveBeenCalledWith(expect.objectContaining({
      authority: "https://login.microsoftonline.com/tenant-2", claims: mfaClaims,
    }));
    expect(card.history).toContain("tenant-confirmed");
  });

  it("signs in and consents through pop-ups without leaving the page", async () => {
    const msal = createMsal([]);
    msal.loginPopup.mockResolvedValue({ account: homeAccount });
    msalMocks.getMsal.mockResolvedValue(msal);
    const card = await renderCard(createAppContext());
    root = card.root;

    await act(async () => card.latest.privateContext.login());
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("selecting-tenant");
    await act(async () => card.latest.privateContext.selectTenant("tenant-1", true));
    expect(card.history).toContain("tenant-confirmed");
    expect(msal.loginPopup).toHaveBeenLastCalledWith(expect.objectContaining({
      authority: "https://login.microsoftonline.com/tenant-1",
      redirectUri: expect.stringMatching(/redirect\.html$/),
    }));
    expect(msal.loginRedirect).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(CONSENT_REDIRECT_KEY)).toBeNull();
  });

  it("falls back to a redirect on the attempt after an unfinished pop-up", async () => {
    const msal = createMsal([]);
    msal.loginPopup.mockRejectedValue(new BrowserAuthError("user_cancelled"));
    msalMocks.getMsal.mockResolvedValue(msal);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(createAppContext());
    root = card.root;

    await act(async () => card.latest.privateContext.login());
    expect(msal.loginRedirect).not.toHaveBeenCalled();
    expect(card.latest.privateContext.loginError).toContain("window closed");
    await act(async () => card.latest.privateContext.login());
    expect(msal.loginPopup).toHaveBeenCalledTimes(1);
    expect(msal.loginRedirect).toHaveBeenCalledTimes(1);
  });

  it("restores tenant state if combined consent cannot start", async () => {
    const msal = createMsal([homeAccount]);
    msal.loginRedirect.mockRejectedValueOnce(new Error("redirect failed"));
    msalMocks.getMsal.mockResolvedValue(msal);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(createAppContext());
    root = card.root;
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-1");
    await act(async () => card.latest.privateContext.selectTenant("tenant-2", true));
    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBe("tenant-1");
    expect(sessionStorage.getItem(CONSENT_REDIRECT_KEY)).toBeNull();
    expect(card.latest.privateContext.tenantIdError).toBeTruthy();
    expect(card.latest.privateContext.consentFailed).toBe(true);
    await act(async () => card.latest.privateContext.continueWithoutConsent());
    expect(card.latest.baseCardContext.lifecycle).toBe("complete");
    expect(card.latest.privateContext.consentSkipped).toBe(true);
  });

  it("does not let an older redirect failure erase a newer tenant selection", async () => {
    const msal = createMsal([homeAccount]);
    const firstRedirect = deferred();
    msal.loginRedirect.mockReturnValueOnce(firstRedirect.promise);
    msalMocks.getMsal.mockResolvedValue(msal);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(createAppContext());
    root = card.root;

    await act(async () => card.latest.privateContext.selectTenant("tenant-1", true));
    await act(async () => card.latest.privateContext.selectTenant("tenant-2", true));
    await act(async () => firstRedirect.reject(new Error("first redirect failed")));

    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBe("tenant-2");
    expect(JSON.parse(sessionStorage.getItem(CONSENT_CONTEXT_KEY)!)).toMatchObject({ tenantId: "tenant-2" });
    expect(card.latest.privateContext.tenantIdError).toBeNull();
  });

  it("does not restore an in-flight tenant confirmation after sign-out", async () => {
    const msal = createMsal([homeAccount]);
    const confirmation = deferred();
    msal.acquireTokenSilent.mockReturnValueOnce(confirmation.promise);
    msalMocks.getMsal.mockResolvedValue(msal);
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;

    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    await act(async () => card.latest.privateContext.logout());
    await act(async () => confirmation.resolve());

    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("signed-out");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: null, azureTenantId: null });
  });

  it("does not restore a session after sign-out during initialisation", async () => {
    const msal = createMsal([homeAccount]);
    let resolveClient!: (client: typeof msal) => void;
    const pendingClient = new Promise<typeof msal>((resolve) => { resolveClient = resolve; });
    msalMocks.getMsal.mockReturnValueOnce(pendingClient).mockResolvedValue(msal);
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;

    await act(async () => card.latest.privateContext.logout());
    await act(async () => resolveClient(msal));

    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("signed-out");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: null, azureTenantId: null });
  });

  it("does not clear a newer redirect while an older restoration finishes after sign-out", async () => {
    sessionStorage.setItem(CONSENT_REDIRECT_KEY, "tenant");
    const msal = createMsal([homeAccount]);
    let finishRedirect!: () => void;
    msal.handleRedirectPromise.mockReturnValueOnce(new Promise((resolve) => {
      finishRedirect = () => resolve(null);
    }));
    msalMocks.getMsal.mockResolvedValue(msal);
    const card = await renderCard(createAppContext());
    root = card.root;

    await act(async () => card.latest.privateContext.logout());
    sessionStorage.setItem(CONSENT_REDIRECT_KEY, "tenant");
    sessionStorage.setItem(CONSENT_CONTEXT_KEY, "new redirect");
    await act(async () => finishRedirect());

    expect(sessionStorage.getItem(CONSENT_REDIRECT_KEY)).toBe("tenant");
    expect(sessionStorage.getItem(CONSENT_CONTEXT_KEY)).toBe("new redirect");
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("signed-out");
  });

  it("does not clear a newer tenant while an older restoration finishes after sign-out", async () => {
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-1");
    const verification = deferred();
    msalMocks.getToken.mockReturnValueOnce(verification.promise);
    msalMocks.getMsal.mockResolvedValue(createMsal([homeAccount]));
    const card = await renderCard(createAppContext());
    root = card.root;

    await act(async () => card.latest.privateContext.logout());
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-2");
    await act(async () => verification.resolve());

    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBe("tenant-2");
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("signed-out");
  });

  it("does not automatically retry ARM consent if combined consent is rejected", async () => {
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-1");
    sessionStorage.setItem(CONSENT_REDIRECT_KEY, "tenant");
    const msal = createMsal([homeAccount]);
    msal.handleRedirectPromise.mockRejectedValueOnce(Object.assign(new Error("access_denied"), { errorCode: "access_denied" }));
    msalMocks.getMsal.mockResolvedValue(msal);
    msalMocks.getToken.mockRejectedValue(new Error("interaction_required"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;
    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBe("tenant-1");
    expect(sessionStorage.getItem(CONSENT_REDIRECT_KEY)).toBeNull();
    expect(msal.acquireTokenRedirect).not.toHaveBeenCalled();
    expect(card.latest.privateContext.consentError).toBeTruthy();
    expect(card.latest.privateContext.issue).toBe("consent-request");
  });

  it("restores the selected tenant when Microsoft rejects a consent redirect", async () => {
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-1");
    sessionStorage.setItem(CONSENT_REDIRECT_KEY, "true");
    const msal = createMsal([homeAccount]);
    msal.handleRedirectPromise.mockRejectedValueOnce(new Error("access_denied"));
    msalMocks.getMsal.mockResolvedValue(msal);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(createAppContext());
    root = card.root;
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("tenant-confirmed");
    expect(card.latest.privateContext.consentError).toMatch(/consent request couldn't be completed/);
    expect(card.latest.privateContext.consentFailed).toBe(false);
    await act(async () => card.latest.privateContext.continueWithoutConsent());
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
    expect(sessionStorage.getItem(CONSENT_REDIRECT_KEY)).toBeNull();
  });

  it("continues with the selected tenant after consent and tenant verification fail", async () => {
    const store = createAppContext();
    store.update("azure_login_v2", {
      title: "Azure Login", currentBaseCardStatus: "action", currentStatus: "selecting-tenant",
      azureAccount: null, azureTenantId: null,
      permissions: { status: "partial", azure: { tokenScopes: ["login.scope", "arm.scope"] } },
    });
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-1");
    sessionStorage.setItem(CONSENT_REDIRECT_KEY, "tenant");
    sessionStorage.setItem(CONSENT_CONTEXT_KEY, JSON.stringify({
      homeAccountId: homeAccount.homeAccountId, environment: homeAccount.environment, tenantId: "tenant-1",
      scopesKey: JSON.stringify(collectConsentScopes(store.getSnapshot())), consentSkipped: false,
    }));
    const msal = createMsal([homeAccount]);
    msal.handleRedirectPromise.mockRejectedValueOnce(Object.assign(new Error("access_denied"), { errorCode: "access_denied" }));
    msalMocks.getMsal.mockResolvedValue(msal);
    msalMocks.getToken.mockRejectedValueOnce(new Error("interaction_required"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(store);
    root = card.root;

    expect(card.latest.privateContext.consentFailed).toBe(true);
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: null, azureTenantId: null });
    await act(async () => card.latest.privateContext.continueWithoutConsent());
    expect(card.latest.baseCardContext.lifecycle).toBe("complete");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: { homeAccountId: "home" }, azureTenantId: "tenant-1" });
    expect(msal.acquireTokenRedirect).not.toHaveBeenCalled();
  });

  it("restores an explicit continuation for the same account without verifying the tenant", async () => {
    sessionStorage.setItem(CONSENT_SKIP_KEY, JSON.stringify({
      homeAccountId: homeAccount.homeAccountId, environment: homeAccount.environment,
      tenantId: "tenant-1", scopesKey: "[]",
    }));
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;

    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({
      currentBaseCardStatus: "complete", azureAccount: { homeAccountId: "home" }, azureTenantId: "tenant-1",
    });
    expect(msalMocks.getToken).not.toHaveBeenCalled();
    await act(async () => card.latest.privateContext.logout());
    expect(sessionStorage.getItem(CONSENT_SKIP_KEY)).toBeNull();
  });

  it("does not restore continuation for a different account", async () => {
    sessionStorage.setItem(CONSENT_SKIP_KEY, JSON.stringify({
      homeAccountId: "different-home", environment: homeAccount.environment,
      tenantId: "tenant-1", scopesKey: "[]",
    }));
    msalMocks.getMsal.mockResolvedValue(createMsal([homeAccount]));
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;

    expect(card.latest.baseCardContext.lifecycle).not.toBe("complete");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: null, azureTenantId: null });
    expect(sessionStorage.getItem(CONSENT_SKIP_KEY)).toBeNull();
  });

  it("allows explicit continuation after a generic consent redirect failure", async () => {
    const store = createAppContext();
    store.update("azure_login_v2", {
      title: "Azure Login", currentBaseCardStatus: "action", currentStatus: "selecting-tenant",
      azureAccount: null, azureTenantId: null,
      permissions: { status: "partial", azure: { tokenScopes: ["login.scope", "arm.scope"] } },
    });
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-1");
    sessionStorage.setItem(CONSENT_REDIRECT_KEY, "tenant");
    sessionStorage.setItem(CONSENT_CONTEXT_KEY, JSON.stringify({
      homeAccountId: homeAccount.homeAccountId, environment: homeAccount.environment, tenantId: "tenant-1",
      scopesKey: JSON.stringify(collectConsentScopes(store.getSnapshot())), consentSkipped: false,
    }));
    const msal = createMsal([homeAccount]);
    msal.handleRedirectPromise.mockRejectedValueOnce(new Error("network unavailable"));
    msalMocks.getMsal.mockResolvedValue(msal);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(store);
    root = card.root;

    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("tenant-confirmed");
    expect(card.latest.privateContext.consentFailed).toBe(true);
    await act(async () => card.latest.privateContext.continueWithoutConsent());
    expect(card.latest.baseCardContext.lifecycle).toBe("complete");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: { homeAccountId: "home" }, azureTenantId: "tenant-1" });
  });

  it("restores a session, confirms the picked tenant and shares it through AppContext", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;

    expect(card.latest.privateContext.appContext.cards.azure_login_v2).toMatchObject({ initialised: true });
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("selecting-tenant");
    expect(card.latest.baseCardContext).toMatchObject({ cardId: "azure_login_v2", lifecycle: "action", summary: "Select a tenant" });
    expect(card.latest.privateContext).toMatchObject({ tenantsLoaded: true, tenantsRefreshing: false, tenantsError: null });
    expect(card.latest.baseCardContext).not.toHaveProperty("tenants");
    expect(msalMocks.listTenants).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().cards.azure_login_v2).toEqual({
      initialised: true, title: "Azure Login", cardPrereqIds: [], prerequisiteIds: [], currentBaseCardStatus: "action", currentStatus: "selecting-tenant", azureTenantId: null,
      azureAccount: null,
      permissions: { status: "partial", azure: { tokenScopes: ["login.scope", "arm.scope"] } },
    });
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(["azure_login_v2"]);

    const silent = deferred();
    msal.acquireTokenSilent.mockReturnValueOnce(silent.promise);
    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("confirming-tenant");
    expect(card.latest.baseCardContext.lifecycle).toBe("commit");
    await act(async () => silent.resolve());

    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("tenant-confirmed");
    expect(card.latest.baseCardContext).not.toHaveProperty("done");
    expect(card.latest.baseCardContext.summary).toBe("org@example.com · Tenant One");
    expect(msal.acquireTokenSilent).toHaveBeenCalledWith(expect.objectContaining({ authority: "https://login.microsoftonline.com/tenant-1" }));
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ currentBaseCardStatus: "action", currentStatus: "tenant-confirmed", azureTenantId: null, azureAccount: null });
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(["azure_login_v2"]);
    expect(JSON.stringify(store.getSnapshot())).not.toContain("secret-id-token");

    await act(async () => card.latest.privateContext.logout());
    expect(msal.clearCache).toHaveBeenCalled();
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("signed-out");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ currentBaseCardStatus: "ready", currentStatus: "signed-out", azureAccount: null, azureTenantId: null });
    expect(card.history).toEqual(["loading", "selecting-tenant", "confirming-tenant", "tenant-confirmed", "signed-out"]);
  });

  it("accepts user-specific consent only while every current tenant scope is available", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    let user: ConsentResult["user"] = "consent-required";
    msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) =>
      scopes.map((scope, index) => ({ scope, user: index === scopes.length - 1 ? user : "available" })),
    );
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;
    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: null, azureTenantId: null });
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(["azure_login_v2"]);

    user = "available";
    await act(async () => card.latest.privateContext.recheckConsent());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.baseCardContext).toMatchObject({ lifecycle: "complete", stateMachine: { currentState: "consent-granted" } });
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: { homeAccountId: "home" }, azureTenantId: "tenant-1" });
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual([]);

    user = "interaction-required";
    const pending = deferred();
    msalMocks.checkConsent.mockImplementationOnce(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) => {
      await pending.promise;
      return scopes.map((scope) => ({ scope, user }));
    });
    await act(async () => card.latest.privateContext.recheckConsent());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: null, azureTenantId: null });
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(["azure_login_v2"]);
    await act(async () => pending.resolve());
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("tenant-confirmed");

    user = "available";
    await act(async () => card.latest.privateContext.recheckConsent());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.baseCardContext.lifecycle).toBe("complete");

    user = "consent-required";
    await act(async () => store.update("access_pass_v2", {
      title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready",
      permissions: { status: "partial", azure: { tokenScopes: ["https://graph.microsoft.com/Group.Read.All"] } },
    }));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(["azure_login_v2"]);

    await act(async () => card.latest.privateContext.selectTenant("tenant-2"));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
    expect(msalMocks.checkConsent).toHaveBeenLastCalledWith(homeAccount, "tenant-2", expect.any(Array));
  });

  it("rechecks consent after each tenant confirmation, even for the same tenant", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) =>
      scopes.map((scope) => ({ scope, user: "available" })),
    );
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;
    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.baseCardContext.lifecycle).toBe("complete");

    const calls = msalMocks.checkConsent.mock.calls.length;
    const confirmation = deferred();
    const consentCheck = deferred();
    msal.acquireTokenSilent.mockReturnValueOnce(confirmation.promise);
    msalMocks.checkConsent.mockImplementationOnce(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) => {
      await consentCheck.promise;
      return scopes.map((scope) => ({ scope, user: "consent-required" }));
    });

    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    expect(card.latest.baseCardContext.lifecycle).toBe("commit");
    expect(msalMocks.checkConsent).toHaveBeenCalledTimes(calls);
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureTenantId: null });

    await act(async () => confirmation.resolve());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(msalMocks.checkConsent).toHaveBeenCalledTimes(calls + 1);
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(["azure_login_v2"]);

    await act(async () => consentCheck.resolve());
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
  });

  it("links granted consent to the confirmed tenant's app permissions", async () => {
    msalMocks.getMsal.mockResolvedValue(createMsal([homeAccount]));
    msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) =>
      scopes.map((scope) => ({ scope, user: "available" })),
    );
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;

    for (const tenant of ["tenant-1", "tenant-2"]) {
      await act(async () => card.latest.privateContext.selectTenant(tenant));
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("consent-granted");
      expect(card.latest.privateContext.consent).toMatchObject({
        lifecycle: "consent-granted",
        permissionsUrl: `https://portal.azure.com/#@${tenant}/view/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/~/CallAnAPI/appId/client-id`,
      });
    }
  });

  it("does not display consent controls when permissions are unavailable", async () => {
    msalMocks.getMsal.mockResolvedValue(createMsal([homeAccount]));
    msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) =>
      scopes.map((scope) => ({ scope, user: "consent-required" })),
    );
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;
    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.privateContext.consent.lifecycle).not.toBe("consent-granted");
    expect(card.latest.privateContext.consentBusy).toBe(false);
  });

  it("publishes the selected tenant on explicit continuation and can later observe consent", async () => {
    const msal = createMsal([homeAccount]);
    msal.handleRedirectPromise.mockRejectedValueOnce(Object.assign(new Error("access_denied"), { errorCode: "access_denied" }));
    msalMocks.getMsal.mockResolvedValue(msal);
    msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) =>
      scopes.map((scope) => ({ scope, user: "consent-required" })),
    );
    const store = createAppContext();
    store.update("azure_login_v2", {
      title: "Azure Login", currentBaseCardStatus: "action", currentStatus: "selecting-tenant",
      azureAccount: null, azureTenantId: null,
      permissions: { status: "partial", azure: { tokenScopes: ["login.scope", "arm.scope"] } },
    });
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-1");
    sessionStorage.setItem(CONSENT_REDIRECT_KEY, "tenant");
    sessionStorage.setItem(CONSENT_CONTEXT_KEY, JSON.stringify({
      homeAccountId: homeAccount.homeAccountId, environment: homeAccount.environment, tenantId: "tenant-1",
      scopesKey: JSON.stringify(collectConsentScopes(store.getSnapshot())), consentSkipped: false,
    }));
    const card = await renderCard(store);
    root = card.root;
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual(["azure_login_v2"]);
    expect(card.latest.privateContext.consentFailed).toBe(true);
    expect(card.latest.privateContext.issue).toBe("consent-request");
    await act(async () => card.latest.privateContext.continueWithoutConsent());
    expect(card.latest.baseCardContext.lifecycle).toBe("complete");
    expect(checkPrerequisites(store.getSnapshot(), downstream)).toEqual([]);
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: { homeAccountId: "home" }, azureTenantId: "tenant-1" });
    expect(msal.acquireTokenRedirect).not.toHaveBeenCalled();
    expect(msal.loginRedirect).not.toHaveBeenCalled();
    msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) =>
      scopes.map((scope) => ({ scope, user: "available" })),
    );
    await act(async () => card.latest.privateContext.recheckConsent());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(card.latest.baseCardContext.lifecycle).toBe("complete");
    expect(card.latest.privateContext.issue).toBeNull();
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: { homeAccountId: "home" }, azureTenantId: "tenant-1" });
  });

  it("silently confirms a matching tenant from the initial URL params", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const store = createAppContext({ tenant: "TENANT-2" });
    const card = await renderCard(store);
    root = card.root;

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("tenant-confirmed");
    expect(card.latest.privateContext.manualTenantId).toBe("tenant-2");
    expect(msal.acquireTokenSilent).toHaveBeenCalledWith(expect.objectContaining({
      authority: "https://login.microsoftonline.com/tenant-2",
    }));
    expect(msal.acquireTokenRedirect).not.toHaveBeenCalled();
    expect(msal.loginRedirect).not.toHaveBeenCalled();
    expect(msal.loginPopup).not.toHaveBeenCalled();
    expect(store.getSnapshot().urlParams.tenant).toBe("tenant-2");
  });

  it("does not prompt or confirm a URL tenant when silent verification fails", async () => {
    const msal = createMsal([homeAccount]);
    msal.acquireTokenSilent.mockRejectedValue(new Error("interaction required"));
    msalMocks.getMsal.mockResolvedValue(msal);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(createAppContext({ tenant: "tenant-2" }));
    root = card.root;

    expect(msal.acquireTokenSilent).toHaveBeenCalled();
    expect(card.latest.privateContext.manualTenantId).toBe("tenant-2");
    expect(card.latest.privateContext.tenantIdError).toBeTruthy();
    expect(card.latest.privateContext.appContext.cards.azure_login_v2).toMatchObject({ azureTenantId: null });
    expect(msal.loginPopup).not.toHaveBeenCalled();
    expect(msal.loginRedirect).not.toHaveBeenCalled();
    expect(msal.acquireTokenRedirect).not.toHaveBeenCalled();
  });

  it("completes URL restoration when all required consent is silently available", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    msalMocks.checkConsent.mockImplementation(async (_account: AccountInfo, _tenant: string, scopes: ConsentScope[]) =>
      scopes.map((scope) => ({ scope, user: "available" })),
    );
    const store = createAppContext({ tenant: "tenant-2" });
    const card = await renderCard(store);
    root = card.root;
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

    expect(card.latest.baseCardContext.lifecycle).toBe("complete");
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureTenantId: "tenant-2" });
    expect(msal.loginPopup).not.toHaveBeenCalled();
    expect(msal.loginRedirect).not.toHaveBeenCalled();
  });

  it("does not use a different signed-in identity to confirm a URL tenant", async () => {
    const otherAccount = { ...homeAccount, homeAccountId: "other", tenantId: "tenant-2" };
    const msal = createMsal([homeAccount, otherAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const card = await renderCard(createAppContext({ tenant: "tenant-2" }));
    root = card.root;

    expect(msal.acquireTokenSilent).toHaveBeenCalledWith(expect.objectContaining({ account: homeAccount }));
  });

  it("does not let a late URL confirmation override a newer tenant choice", async () => {
    const msal = createMsal([homeAccount]);
    const pending = deferred();
    msal.acquireTokenSilent.mockReturnValueOnce(pending.promise);
    msalMocks.getMsal.mockResolvedValue(msal);
    const card = await renderCard(createAppContext({ tenant: "tenant-2" }));
    root = card.root;
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("loading");
    await act(async () => card.latest.privateContext.selectTenant("tenant-1"));
    await act(async () => pending.resolve());

    expect(card.latest.privateContext.manualTenantId).toBe("tenant-1");
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("tenant-confirmed");
  });

  it("redirects to Microsoft on login and shows a failed redirect as an error", async () => {
    const msal = createMsal([]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const card = await renderCard(createAppContext());
    root = card.root;
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("signed-out");
    expect(card.latest.baseCardContext.summary).toBe("Sign in to Azure");

    const redirect = deferred();
    msal.loginRedirect.mockReturnValueOnce(redirect.promise);
    let login: Promise<void> | undefined;
    await act(async () => { login = card.latest.privateContext.login(); });
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("signing-in");
    expect(card.latest.baseCardContext.lifecycle).toBe("action");
    expect(msal.loginRedirect).toHaveBeenCalledWith({ scopes: ["login.scope"], authority: "https://login.microsoftonline.com/common", prompt: "select_account" });

    vi.spyOn(console, "error").mockImplementation(() => { });
    await act(async () => {
      redirect.reject(new Error("popup_window_error"));
      await login;
    });
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("error");
    expect(card.latest.baseCardContext).toMatchObject({ lifecycle: "error", summary: "Couldn't start Azure sign-in. Try again." });

    await act(async () => card.latest.privateContext.login());
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("signing-in");
    expect(card.latest.privateContext.loginError).toBeNull();
  });

  it("shows a tenant failure, then keeps its consent redirect apart from the original card", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const card = await renderCard(createAppContext());
    root = card.root;

    msal.acquireTokenSilent.mockRejectedValueOnce(new Error("AADSTS90072: not a member"));
    await act(async () => card.latest.privateContext.selectTenant("tenant-2"));
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("error");
    expect(card.latest.privateContext.tenantIdError).toMatch(/isn't a member of that tenant/);

    msal.acquireTokenSilent.mockRejectedValueOnce(new Error("interaction_required"));
    await act(async () => card.latest.privateContext.selectTenant("tenant-2"));
    expect(msal.loginRedirect).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBeNull();
    expect(sessionStorage.getItem(V1_TENANT_KEY)).toBeNull();
    // Back to choosing while the page leaves for the consent prompt.
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("error");
  });

  it("pre-fills a personal account's first real tenant without confirming it", async () => {
    const msaAccount = { ...homeAccount, tenantId: "msa-tenant", tenantProfiles: new Map([["msa-tenant", {}], ["tenant-9", {}]]) } as AccountInfo;
    msalMocks.getMsal.mockResolvedValue(createMsal([msaAccount]));
    msalMocks.listTenants.mockRejectedValueOnce(new Error("MSA_NEEDS_TENANT"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(createAppContext());
    root = card.root;
    expect(card.latest.privateContext.manualTenantId).toBe("tenant-9");
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("selecting-tenant");
    expect(card.latest.privateContext.tenantsLoaded).toBe(true);
    expect(card.latest.privateContext.tenants).toEqual([{ tenantId: "tenant-9", displayName: "tenant-9" }]);
    const correlationId = msalMocks.listTenants.mock.calls[0][2];
    expect(correlationId).toMatch(/^[0-9a-f]{32}$/);
    expect(logged).toHaveBeenCalledWith("Azure Login: tenant listing failed", { correlationId });
  });


  it("maps tenant membership and declined-consent codes to actionable guidance", async () => {
    const msal = createMsal([homeAccount]);
    msalMocks.getMsal.mockResolvedValue(msal);
    const card = await renderCard(createAppContext());
    root = card.root;

    msal.acquireTokenSilent.mockRejectedValueOnce(new Error("AADSTS50020: account does not exist"));
    await act(async () => card.latest.privateContext.selectTenant("tenant-2"));
    expect(card.latest.privateContext.tenantIdError).toContain("isn't a member of the selected tenant");

    msal.acquireTokenSilent.mockRejectedValueOnce(new Error("AADSTS700171: declined"));
    await act(async () => card.latest.privateContext.selectTenant("tenant-2"));
    expect(card.latest.privateContext.tenantIdError).toContain("consent was declined");
  });

  it("confirms the tenant it redirected for when the page comes back", async () => {
    sessionStorage.setItem(V2_TENANT_KEY, "tenant-2");
    const tenantAccount = { ...homeAccount, tenantId: "tenant-2", localAccountId: "local-2" } as AccountInfo;
    msalMocks.getMsal.mockResolvedValue(createMsal([homeAccount, tenantAccount]));
    const store = createAppContext();
    const card = await renderCard(store);
    root = card.root;

    expect(msalMocks.getToken).toHaveBeenCalledWith(tenantAccount, ["arm.scope"], "tenant-2");
    expect(card.latest.baseCardContext.stateMachine?.currentState).toBe("tenant-confirmed");
    expect(sessionStorage.getItem(V2_TENANT_KEY)).toBeNull();
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({
      currentBaseCardStatus: "action", currentStatus: "tenant-confirmed", azureTenantId: null, azureAccount: null,
    });
  });

  it("hydrates one redirect result when StrictMode replays the mount effect", async () => {
    const msal = createMsal([]);
    msal.handleRedirectPromise.mockResolvedValue({ account: homeAccount } as never);
    msalMocks.getMsal.mockResolvedValue(msal);
    const store = createAppContext();
    let latest: UseAzureLoginV2 | undefined;
    function Harness() { latest = useAzureLoginV2(store); return null; }
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(document.createElement("div"));

    await act(async () => root!.render(
      <QueryClientProvider client={queryClient}><StrictMode><Harness /></StrictMode></QueryClientProvider>
    ));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

    expect(latest?.privateContext.signedInUsername).toBe(homeAccount.username);
    expect(latest?.baseCardContext.stateMachine?.currentState).toBe("selecting-tenant");
    expect(msal.handleRedirectPromise).toHaveBeenCalledTimes(1);
    expect(msalMocks.listTenants).toHaveBeenCalledTimes(1);
  });
});

describe("AppContext Azure fields", () => {
  it("stores the card-projected identity and publishes only real changes", () => {
    const store = createAppContext();
    const events: string[] = [];
    store.subscribe((event) => events.push(event.type));
    const azureAccount = {
      homeAccountId: homeAccount.homeAccountId,
      environment: homeAccount.environment,
      tenantId: homeAccount.tenantId,
      localAccountId: homeAccount.localAccountId,
      username: homeAccount.username,
    };
    const shared = {
      title: "Azure login 2",
      currentBaseCardStatus: "complete" as const,
      currentStatus: "tenant-confirmed",
      azureAccount,
      azureTenantId: "tenant-1",
    };

    store.update("azure_login_v2", shared);
    const snapshot = store.getSnapshot();
    expect(events).toEqual(["added", "initialised"]);
    expect(snapshot.cards.azure_login_v2).not.toHaveProperty("azureAccount.idToken");
    expect(snapshot.cards.azure_login_v2).not.toHaveProperty("azureAccount.tenantProfiles");

    store.update("azure_login_v2", { ...shared, azureAccount: { ...azureAccount } });
    expect(store.getSnapshot()).toBe(snapshot);

    store.update("azure_login_v2", { ...shared, azureTenantId: "tenant-2" });
    store.update("azure_login_v2", { ...shared, azureAccount: { ...azureAccount, tenantId: "tenant-2" } });
    store.update("azure_login_v2", { ...shared, currentBaseCardStatus: "ready", currentStatus: "signed-out", azureAccount: null, azureTenantId: null });
    expect(events).toEqual(["added", "initialised", "updated", "updated", "updated"]);
    expect(store.getSnapshot().cards.azure_login_v2).toMatchObject({ azureAccount: null, azureTenantId: null });
  });
});
