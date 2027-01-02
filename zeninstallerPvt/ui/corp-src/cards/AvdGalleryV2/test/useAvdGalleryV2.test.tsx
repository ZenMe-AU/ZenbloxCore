/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken } from "../../../appContext";
import theme from "../../../theme";
import AvdGalleryV2 from "../AvdGalleryV2";
import { /* avdGalleryAccess, */ PRIVAVD_GALLERY_RESOURCES } from "../config";
import { savedVariableKeys, useAvdGalleryV2 } from "../useAvdGalleryV2";
import { coreInfraCardId, initialCardContext, initialState, reducer, repoCardId } from "../stateMachine";
import { checkPrerequisites } from "../../../components/baseCard/useBaseCard";

const { fetchDeployReports, fetchActiveRun, fetchCurrentStep, armExists, terminal, terminalInput, variablesHook, accessHook } = vi.hoisted(() => ({
  fetchDeployReports: vi.fn(),
  fetchActiveRun: vi.fn(),
  fetchCurrentStep: vi.fn(),
  armExists: vi.fn(),
  terminal: { start: vi.fn(), stop: vi.fn(), clear: vi.fn(), status: "idle", stage: null, runnerJoined: false, loggedIn: [], error: null, outcome: null, terminal: null, canStop: false, hasOutput: true, deviceCode: null },
  terminalInput: vi.fn(),
  variablesHook: vi.fn(),
  accessHook: vi.fn(),
}));

const { getArmResource, listLocations, listServiceLocations, getUsageLocation } = vi.hoisted(() => ({ getArmResource: vi.fn(), listLocations: vi.fn(), listServiceLocations: vi.fn(), getUsageLocation: vi.fn() }));
vi.mock("../../../api/azureArm", async (importOriginal) => ({ ...(await importOriginal<object>()), getArmResource, listLocations, armExists }));
vi.mock("../../../auth/msal", async (importOriginal) => ({ ...(await importOriginal<object>()), getToken: vi.fn(async () => "token") }));
vi.mock("../api", async (importOriginal) => ({ ...(await importOriginal<object>()), fetchDeployReports, fetchActiveRun, fetchCurrentStep, getUsageLocation, listServiceLocations }));

vi.mock("../../../hooks/util/useAzureCardAccessV2", () => ({
  useCardResourceAccessV2: accessHook,
}));

// The deploy itself runs for real, over fake GitHub, Azure and terminal calls.
vi.mock("../../../components/RemoteTerminal/useRemoteTerminal", () => ({ useRemoteTerminal: (input: unknown) => { terminalInput(input); return terminal; } }));

vi.mock("../../../components/RemoteTerminal/RemoteTerminal", () => ({
  default: ({ session }: { session: { terminal: unknown; hasOutput: boolean; deviceCode: unknown } }) =>
    session.terminal && (session.hasOutput || session.deviceCode) ? <div data-testid="remote-terminal" /> : null,
}));

// TanStack Query hands results to React on a timer.
const settle = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 10));
});
const deployed = { stage: { stage: "initImageGallery", deployStatus: "success", deployRunId: "42" }, createdAt: 1 };

// The card looks the subscription's regions up with TanStack Query.
const withQueryClient = (node: ReactNode, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) => (
  <QueryClientProvider client={client}>{node}</QueryClientProvider>
);

async function renderCard(appStore: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const render = async () => {
    await act(async () => root.render(withQueryClient(<ThemeProvider theme={theme}><AvdGalleryV2 appCtx={appStore} /></ThemeProvider>, client)));
    await settle();
  };
  await render();
  const button = (text: string) => [...container.querySelectorAll("button")].find((element) => element.textContent?.includes(text));
  return {
    container,
    button,
    rerender: render,
    refresh: async () => {
      // The button shows only while the card is open.
      await act(async () => container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
      await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Refresh"]')!.click());
      await settle();
    },
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

const setAzureLogin = (appStore: ReturnType<typeof createAppContext>) => {
  listLocations.mockResolvedValue([{ name: "australiaeast", displayName: "Australia East" }]);
  listServiceLocations.mockResolvedValue(["australiaeast"]);
  getUsageLocation.mockResolvedValue(null);
  appStore.update("azure_login_v2", {
    title: "Azure Login", currentBaseCardStatus: "complete", currentStatus: "complete", azureTenantId: "tenant",
    azureAccount: { homeAccountId: "home", environment: "login.windows.net", tenantId: "tenant", localAccountId: "local", username: "user@example.com" },
  });
};

const setCoreInfra = (appStore: ReturnType<typeof createAppContext>, status: "ready" | "complete") =>
  appStore.update(coreInfraCardId, { title: "Private hosting environment 2", currentBaseCardStatus: status, currentStatus: status });

vi.mock("../../../hooks/useGithubVariablesV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/useGithubVariablesV2")>()),
  useGithubVariablesV2: variablesHook,
}));

describe("AvdGalleryV2", () => {
  let appStore: ReturnType<typeof createAppContext>;

  // Winget-Repo was removed; nothing uses this account.
  // it("requests storage-account lifecycle and key access for gallery provisioning", () => {
  //   const access = avdGalleryAccess("paw_gallery", { resourceGroup: "state-rg", storageAccount: "state-sa" });
  //   const galleryRole = access.armRoles.find(({ scope }) => typeof scope === "object" && scope.resourceGroup === "paw_gallery");
  //
  //   expect(access.resourceProviders).toContain("Microsoft.Storage");
  //   expect(galleryRole?.actions).toEqual(expect.arrayContaining([
  //     "Microsoft.Storage/storageAccounts/read",
  //     "Microsoft.Storage/storageAccounts/write",
  //     "Microsoft.Storage/storageAccounts/delete",
  //     "Microsoft.Storage/storageAccounts/listKeys/action",
  //   ]));
  // });

  beforeEach(() => {
    getArmResource.mockResolvedValue(null);
    accessHook.mockReturnValue({ status: "ready" });
    fetchDeployReports.mockReset().mockResolvedValue([]);
    fetchActiveRun.mockReset().mockResolvedValue(null);
    fetchCurrentStep.mockReset().mockResolvedValue(null);
    armExists.mockReset().mockResolvedValue(false);
    terminal.start.mockReset().mockResolvedValue(true);
    terminal.stop.mockReset();
    terminal.clear.mockReset();
    Object.assign(terminal, { status: "idle", stage: null, runnerJoined: false, loggedIn: [], error: null, outcome: null, terminal: null, canStop: false, hasOutput: true, deviceCode: null });
    variablesHook.mockReturnValue({
      values: { TF_VAR_PAW_LOCATION: "australiaeast" }, // Saved, so the card is past configure.
      loading: false,
      refreshing: false,
      error: false,
      onRefresh: vi.fn(),
      onConfirmed: vi.fn(),
      api: null,
      target: null,
    });
    appStore = createAppContext();
    appStore.update("github_login_v2", {
      title: "GitHub Login 2",
      currentBaseCardStatus: "complete",
      currentStatus: "signed-in",
      githubAccount: { login: "example" },
      githubToken: new SensitiveToken("token"),
      githubMode: "direct",
    });
    appStore.update(repoCardId, {
      title: "Repository & environment 2",
      prerequisiteIds: ["github_login_v2"],
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
      githubRepository: {
        account: { id: 1, login: "example", type: "User", htmlUrl: "https://github.com/example" },
        repository: { id: 2, name: "repo", htmlUrl: "https://github.com/example/repo" },
        environment: { id: 3, name: "prod", settingsUrl: "https://github.com/example/repo/settings/environments/1" },
      },
    });
    appStore.update(coreInfraCardId, {
      title: "Private hosting environment 2",
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
      apiUrl: "https://core.example",
    });
  });

  it("returns only the BaseCard and private contexts", async () => {
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(Object.keys(card ?? {})).toEqual(["baseCardContext", "privateContext"]);
    expect(card?.baseCardContext).toMatchObject({ cardId: "avd_gallery_v2", lifecycle: "ready" });
    expect(card?.baseCardContext.done).toBe(false);
    expect(terminalInput).toHaveBeenCalledWith(expect.objectContaining({ apiUrl: "https://core.example" }));
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({
      initialised: true,
      currentBaseCardStatus: "ready",
    });

    await act(async () => root.unmount());
  });

  it("renders terminal feedback in the card, including a failure before a terminal exists", async () => {
    Object.assign(terminal, { status: "connected", runnerJoined: true, stage: "azure-login" });
    const card = await renderCard(appStore);
    try {
      await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
      expect(card.container.textContent).toContain("Azure Login");
      Object.assign(terminal, { runnerJoined: false });
      await card.rerender();
      expect(card.container.textContent).toContain("Connected — waiting for the runner");
      Object.assign(terminal, { runnerJoined: true });
      Object.assign(terminal, { stage: "future-stage" });
      await card.rerender();
      expect(card.container.textContent).toContain("Connected");
      expect(card.container.textContent).not.toContain("future-stage");
      Object.assign(terminal, { stage: "done", loggedIn: ["azure"] });
      await card.rerender();
      expect(card.container.textContent).toContain("Azure sign-in completed.");
      Object.assign(terminal, { loggedIn: ["azure", "aws"] });
      await card.rerender();
      expect(card.container.textContent).toContain("Azure and AWS sign-in completed.");
      Object.assign(terminal, { status: "error", error: { kind: "login-failed", cloud: "azure", exitCode: 7 }, outcome: "failed" });
      await card.rerender();
      expect(card.container.querySelector('[role="alert"]')?.textContent).toContain("Azure login failed (exit 7)");
      Object.assign(terminal, { error: null });
      Object.assign(terminal, { status: "closed", outcome: "stopped" });
      await card.rerender();
      expect(card.container.textContent).not.toContain("Deploy succeeded");
      Object.assign(terminal, { outcome: "completed" });
      await card.rerender();
      expect(card.container.textContent).not.toContain("Deploy succeeded");
      Object.assign(terminal, { status: "error", error: { kind: "api-url-unavailable" }, terminal: null });
      await card.rerender();
      expect(card.container.querySelector('[role="alert"]')?.textContent).toContain("Core Infra API URL is unavailable.");
    } finally {
      await card.unmount();
    }
  });

  it("hides the terminal after a successful login while the workflow continues", async () => {
    fetchActiveRun.mockResolvedValue({ id: "43", createdAt: Date.now() });
    fetchCurrentStep.mockResolvedValue("Install Terraform");
    Object.assign(terminal, { terminal: {}, status: "connected", runnerJoined: true, stage: "done", loggedIn: ["azure"] });
    const card = await renderCard(appStore);
    try {
      await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
      expect(card.container.textContent).toContain("Current step: Install Terraform");
      const message = "Azure sign-in completed. The workflow will continue on its own.";
      const instruction = "Runs with your own Azure permissions. Once the runner connects, open the sign-in link in the terminal below and enter its code.";
      const instructionShown = () => [...card.container.querySelectorAll("p")].some((element) => element.textContent === instruction);
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
      expect(card.container.textContent).not.toContain(message);
      expect(instructionShown()).toBe(true);

      Object.assign(terminal, { status: "closed", outcome: "stopped" });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
      expect(card.container.textContent).not.toContain(message);

      Object.assign(terminal, { status: "error", outcome: "failed", error: { kind: "session-failed" } });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
      expect(card.container.textContent).not.toContain(message);

      Object.assign(terminal, { status: "closed", outcome: "completed", error: null, loggedIn: [] });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
      expect(card.container.textContent).not.toContain(message);

      Object.assign(terminal, { loggedIn: ["azure"], error: { kind: "connection-error" } });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
      expect(card.container.textContent).not.toContain(message);

      Object.assign(terminal, { status: "closed", outcome: "completed", error: null });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).toBeNull();
      expect(card.container.textContent).toContain(message);
      expect(card.container.textContent).not.toContain("Deploy succeeded");
      expect(instructionShown()).toBe(false);

      fetchActiveRun.mockResolvedValue(null);
      await card.refresh();
      expect(card.container.textContent).not.toContain(message);
      expect(card.container.textContent).toContain("Azure sign-in completed.");

      Object.assign(terminal, { status: "registering", outcome: null, loggedIn: [] });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
      expect(card.container.textContent).not.toContain(message);
      expect(instructionShown()).toBe(true);
    } finally {
      await card.unmount();
    }
  });

  it("offers End session outside the terminal before output arrives", async () => {
    Object.assign(terminal, { terminal: {}, status: "connecting", canStop: true, hasOutput: false });
    const card = await renderCard(appStore);
    try {
      await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
      const end = card.container.querySelector<HTMLButtonElement>('[aria-label="End terminal session"]')!;
      expect(end).toBeTruthy();
      expect(end.classList.contains("remote-terminal-end")).toBe(true);
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).toBeNull();
      await act(async () => end.click());
      expect(terminal.stop).toHaveBeenCalledOnce();
      Object.assign(terminal, { hasOutput: true });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')?.contains(end)).toBe(false);
      Object.assign(terminal, { canStop: false, status: "closed" });
      await card.rerender();
      expect(card.container.querySelector('[aria-label="End terminal session"]')).toBeNull();
    } finally {
      await card.unmount();
    }
  });

  it("publishes the declared resource requirements when settings change", async () => {
    function Harness() { useAvdGalleryV2(appStore); return null; }
    const root = createRoot(document.createElement("div"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const render = () => act(async () => root.render(withQueryClient(<Harness />, client)));
    await render();
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({
      permissions: { status: "partial", azure: { resourceAccess: { armRoles: expect.arrayContaining([
        expect.objectContaining({ scope: { resourceGroup: "paw_gallery" } }),
      ]) } } },
    });
    variablesHook.mockReturnValue({
      values: { TF_VAR_IMAGE_GALLERY_NAME: "new-gallery" }, loading: false, refreshing: false, error: false,
      onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null,
    });
    await render();
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({
      permissions: { azure: { resourceAccess: { armRoles: expect.arrayContaining([
        expect.objectContaining({ scope: { resourceGroup: "new-gallery" } }),
      ]) } } },
    });
    await act(async () => root.unmount());
  });

  it("shows action lifecycle while a re-deploy is running", async () => {
    fetchActiveRun.mockResolvedValue({ id: "43", createdAt: Date.now() });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(card?.baseCardContext).toMatchObject({
      lifecycle: "action",
      summary: "Deploying...",
    });
    await act(async () => root.unmount());
  });

  it("shows loading lifecycle while deployment variables load", async () => {
    variablesHook.mockReturnValue({
      values: {},
      loading: true,
      refreshing: false,
      error: false,
      onRefresh: vi.fn(),
      onConfirmed: vi.fn(),
      api: null,
      target: null,
    });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(card?.baseCardContext).toMatchObject({
      lifecycle: "loading",
      summary: "Loading deployment status...",
    });
    await act(async () => root.unmount());
  });

  it("shows an error lifecycle when GitHub variables fail to load", async () => {
    variablesHook.mockReturnValue({
      values: {},
      loading: false,
      refreshing: false,
      error: true,
      onRefresh: vi.fn(),
      onConfirmed: vi.fn(),
      api: null,
      target: null,
    });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(card?.baseCardContext).toMatchObject({
      lifecycle: "error",
      summary: "Couldn't load GitHub variables",
      done: false,
    });
    await act(async () => root.unmount());
  });

  it("uses the shared blocked lifecycle for unmet prerequisites", async () => {
    appStore.update(repoCardId, {
      title: "Repository & environment 2",
      prerequisiteIds: ["github_login_v2"],
      currentBaseCardStatus: "ready",
      currentStatus: "idle",
      githubRepository: null,
    });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(card?.baseCardContext.lifecycle).toBe("blocked");
    expect(card?.baseCardContext.unmetCardPrerequisites).toContain(repoCardId);
    await act(async () => root.unmount());
  });

  it("reads nothing from the picked repository until every prerequisite is complete", async () => {
    appStore.update(coreInfraCardId, {
      title: "Private hosting environment 2",
      currentBaseCardStatus: "ready",
      currentStatus: "ready",
    });
    function Harness() {
      useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(fetchDeployReports).not.toHaveBeenCalled();
    expect(variablesHook).toHaveBeenLastCalledWith(expect.objectContaining({ target: null }));

    await act(async () => appStore.update(coreInfraCardId, {
      title: "Private hosting environment 2",
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
    }));
    expect(fetchDeployReports).toHaveBeenCalledWith("token", expect.objectContaining({ login: "example" }), "repo", "prod", 1, 1);
    expect(variablesHook).toHaveBeenLastCalledWith(expect.objectContaining({ target: expect.objectContaining({ repository: expect.objectContaining({ name: "repo" }) }) }));
    await act(async () => root.unmount());
  });

  it("checks gallery access only after subscription and Terraform state settings load", async () => {
    const azureAccount = { homeAccountId: "home", environment: "login", tenantId: "home-tenant", localAccountId: "local", username: "user@example.com" };
    appStore.update("azure_login_v2", { title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "complete", azureAccount, azureTenantId: "picked-tenant" });
    const values = { AZURE_SUBSCRIPTION_ID: "sub" };
    variablesHook.mockReturnValue({ values, loading: true, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    function Harness() {
      useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(accessHook).toHaveBeenLastCalledWith(expect.objectContaining({ subscriptionId: "" }), expect.anything());

    variablesHook.mockReturnValue({ values, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(accessHook).toHaveBeenLastCalledWith(expect.objectContaining({ subscriptionId: "" }), expect.anything());

    const readyValues = { ...values, TF_STATE_RESOURCE_GROUP: "state-rg", TF_STATE_STORAGE_ACCOUNT: "statestore" };
    variablesHook.mockReturnValue({ values: readyValues, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(accessHook).toHaveBeenLastCalledWith({ azureAccount, subscriptionId: "sub", tenantId: "picked-tenant" }, expect.objectContaining({
      armRoles: [
        expect.objectContaining({ scope: { resourceGroup: "paw_gallery" } }),
      ],
    }));
    await act(async () => root.unmount());
  });

  it("shows loading while the Azure access check runs", async () => {
    accessHook.mockReturnValue({ status: "checking" });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
    await settle();
    expect(card?.baseCardContext.lifecycle).toBe("loading");
    await act(async () => root.unmount());
  });

  it("shows its intro and the force unlock while blocked; force unlocking shows the content but leaves the card blocked", async () => {
    setCoreInfra(appStore, "ready");
    const card = await renderCard(appStore);
    expect(card.container.textContent).toContain("Create the Azure Gallery using Terraform on GitHub Actions.");
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => card.button("click here to force unlock this card.")!.click());
    expect(card.container.textContent).toContain("This card is force-unlocked");
    expect(card.container.textContent).toContain("Resources");
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({ currentBaseCardStatus: "blocked" });
    await card.unmount();
  });

  it("shows its content once its prerequisite completes in AppContext, holding Deploy back while Azure access is missing", async () => {
    setCoreInfra(appStore, "ready");
    accessHook.mockReturnValue({ status: "warning", missingRoles: "Missing Microsoft.Compute/galleries/write", retry: vi.fn() });
    const card = await renderCard(appStore);
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => setCoreInfra(appStore, "complete"));
    await settle();
    expect(card.container.textContent).toContain("Create the Azure Gallery using Terraform on GitHub Actions.");
    expect(card.container.textContent).toContain("Resources");
    expect(card.container.textContent).toContain("Missing Microsoft.Compute/galleries/write");
    expect(card.button("Deploy")!.disabled).toBe(true);

    accessHook.mockReturnValue({ status: "ready" });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);
    await card.unmount();
  });

  it("links its header action to the deploy workflow, then to the last deploy run, or the current one while deploying", async () => {
    const target = appStore.getSnapshot().cards.repo_v2;
    variablesHook.mockReturnValue({ values: { TF_VAR_PAW_LOCATION: "australiaeast" }, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: { createVariable: vi.fn(async () => {}), updateVariable: vi.fn(async () => {}) }, target: target?.initialised ? target.githubRepository : null });
    const card = await renderCard(appStore);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[href*="/actions/"]')?.href;
    await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");

    fetchDeployReports.mockResolvedValue([deployed]);
    await card.refresh();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/42");

    // Not the last run while the new one has no id yet.
    await act(async () => card.button("Re-deploy")!.click());
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");
    const onDispatched = terminal.start.mock.lastCall![1] as (runId: string) => void;
    await act(async () => onDispatched("43"));
    expect(link()).toBe("https://github.com/example/repo/actions/runs/43");
    await card.unmount();
  });

  it("hides the previous deploy from the start of a new deploy until its result arrives", async () => {
    setAzureLogin(appStore);
    fetchDeployReports.mockResolvedValue([{ stage: { stage: "initImageGallery", deployStatus: "failed", deployFailedStep: "user_login" }, createdAt: 1 }]);
    let rejectSave!: (error: Error) => void;
    const createVariable = vi.fn()
      .mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectSave = reject; }))
      .mockResolvedValue(undefined);
    const target = appStore.getSnapshot().cards.repo_v2;
    variablesHook.mockReturnValue({
      ...variablesHook(), api: { createVariable, updateVariable: vi.fn() },
      target: target?.initialised ? target.githubRepository : null,
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await renderCard(appStore);
    try {
      await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
      await vi.waitFor(() => expect(card.container.textContent).toContain("Azure sign-in failed"));
      expect(card.container.textContent).toContain("Last Deploy");

      await act(async () => card.button("Deploy")!.click());
      expect(card.button("Deploying...")!.disabled).toBe(true);
      expect(card.container.textContent).not.toContain("Last Deploy");
      expect(card.container.textContent).not.toContain("Azure sign-in failed");

      await act(async () => rejectSave(new Error("save failed")));
      expect(card.container.textContent).toContain("Couldn't save the variables to GitHub");
      expect(card.container.textContent).toContain("Azure sign-in failed");

      await act(async () => card.button("Deploy")!.click());
      expect(card.container.textContent).not.toContain("Last Deploy");
      expect(card.container.textContent).not.toContain("Azure sign-in failed");
      fetchDeployReports.mockResolvedValue([{ stage: { stage: "initImageGallery", deployStatus: "success" }, createdAt: Date.now() + 1_000 }]);
      await card.refresh();
      expect(card.container.textContent).toContain("Last Deploy");
      expect(card.container.textContent).toContain("Deploy succeeded");
      expect(card.container.textContent).not.toContain("Azure sign-in failed");
    } finally {
      error.mockRestore();
      await card.unmount();
    }
  });

  it("hides the previous deploy when a running deploy is discovered on load", async () => {
    setAzureLogin(appStore);
    fetchActiveRun.mockResolvedValue({ id: "43", createdAt: Date.now() });
    fetchDeployReports.mockResolvedValue([{ stage: { stage: "initImageGallery", deployStatus: "failed", deployFailedStep: "user_login" }, createdAt: 1 }]);
    const card = await renderCard(appStore);
    try {
      await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
      await vi.waitFor(() => expect(card.button("Deploying...")).toBeTruthy());
      expect(card.container.textContent).not.toContain("Last Deploy");
      expect(card.container.textContent).not.toContain("Azure sign-in failed");
    } finally {
      await card.unmount();
    }
  });

  it("waits in configure until the PAW location is saved to GitHub, its row open in the Prerequisites table above Deploy", async () => {
    const target = appStore.getSnapshot().cards.repo_v2;
    variablesHook.mockReturnValue({ values: {}, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: target?.initialised ? target.githubRepository : null });
    const card = await renderCard(appStore);
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({ currentStatus: "configure", currentBaseCardStatus: "ready" });
    expect(card.container.textContent).toContain("Set Deployment Location");
    expect(card.container.querySelector('label[for="variable-TF_VAR_PAW_LOCATION"]')?.textContent).toBe("Deployment Location");
    // Exact, as the card header now says "Deployment" too.
    expect([...card.container.querySelectorAll("button")].find((element) => element.textContent === "Deploy")!.disabled).toBe(true);
    // Unsaved, it starts at the default region, still to be saved.
    await vi.waitFor(() => expect(card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_PAW_LOCATION")?.value).toBe("australiaeast"));
    const text = card.container.textContent ?? "";
    expect(text.indexOf("TF_VAR_PAW_LOCATION")).toBeLessThan(text.indexOf("Deploy"));
    expect(text.indexOf("Deploy")).toBeLessThan(text.indexOf("Resources to be created"));

    // A run started from GitHub is found on refresh.
    fetchActiveRun.mockResolvedValue({ id: "43", createdAt: Date.now() });
    await card.refresh();
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({ currentStatus: "action" });
    await card.unmount();
  });

  it("fills the PAW location with the region for the signed-in user's country", async () => {
    listLocations.mockResolvedValue([{ name: "australiaeast", displayName: "Australia East" }, { name: "japaneast", displayName: "Japan East" }, { name: "francecentral", displayName: "France Central" }]);
    listServiceLocations.mockResolvedValue(["australiaeast", "japaneast"]);
    let answer = (country: string) => void country;
    getUsageLocation.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    appStore.update("azure_login_v2", {
      title: "Azure Login", currentBaseCardStatus: "complete", currentStatus: "complete", azureTenantId: "tenant",
      azureAccount: { homeAccountId: "home", environment: "login.windows.net", tenantId: "tenant", localAccountId: "local", username: "user@example.com" },
    });
    const target = appStore.getSnapshot().cards.repo_v2;
    variablesHook.mockReturnValue({ values: { AZURE_SUBSCRIPTION_ID: "sub" }, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: target?.initialised ? target.githubRepository : null });
    const card = await renderCard(appStore);
    const field = () => card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_PAW_LOCATION");
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({ currentStatus: "loading" });
    expect(field()).toBeNull();
    await act(async () => answer("JP"));
    await vi.waitFor(() => expect(field()?.value).toMatch(/japan ?east/i));
    // France Central has no host pools.
    expect(listServiceLocations).toHaveBeenCalledWith(expect.anything(), "sub", "Microsoft.DesktopVirtualization/hostPools", "tenant");
    await act(async () => card.container.querySelector<HTMLButtonElement>('button[aria-label="Open"]')!.click());
    const offered = [...document.querySelectorAll('[role="option"]')].map((option) => option.textContent);
    expect(offered).toEqual(["Australia East (australiaeast)", "Japan East (japaneast)"]);
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({ currentStatus: "configure" }); // Still the user's to save.
    await card.unmount();
  });

  it("warns when the existing gallery group is in another region, without holding Deploy back", async () => {
    listLocations.mockResolvedValue([{ name: "australiaeast", displayName: "Australia East" }, { name: "eastasia", displayName: "East Asia" }]);
    listServiceLocations.mockResolvedValue([]);
    getUsageLocation.mockResolvedValue(null);
    getArmResource.mockResolvedValue({ location: "australiaeast" });
    appStore.update("azure_login_v2", {
      title: "Azure Login", currentBaseCardStatus: "complete", currentStatus: "complete", azureTenantId: "tenant",
      azureAccount: { homeAccountId: "home", environment: "login.windows.net", tenantId: "tenant", localAccountId: "local", username: "user@example.com" },
    });
    const repo = appStore.getSnapshot().cards.repo_v2;
    const setLocation = (location: string) => variablesHook.mockReturnValue({
      values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: location },
      loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: repo?.initialised ? repo.githubRepository : null,
    });
    setLocation("eastasia");
    const card = await renderCard(appStore);
    await vi.waitFor(() => expect(card.container.textContent).toContain("The existing resource group paw_gallery is in Australia East, but Location is East Asia."));
    expect(getArmResource).toHaveBeenCalledWith("token", "/subscriptions/sub/resourceGroups/paw_gallery?api-version=2021-04-01");
    expect(card.button("Deploy")!.disabled).toBe(false);
    const notice = [...card.container.querySelectorAll('[role="status"]')].find((element) => element.textContent?.includes("The existing resource group"))!;
    const prerequisites = card.container.querySelector('[role="region"][aria-label="Prerequisites"]')!;
    expect(prerequisites.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(notice.compareDocumentPosition(card.button("Deploy")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    setLocation("Australia East");
    await card.rerender();
    expect(card.container.textContent).not.toContain("The existing resource group");
    await card.unmount();
  });

  it("refreshes variables, resources, and deployment from a single ribbon button", async () => {
    const refreshVariables = vi.fn();
    setAzureLogin(appStore);
    const repo = appStore.getSnapshot().cards.repo_v2;
    variablesHook.mockReturnValue({
      values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: "australiaeast" },
      loading: false,
      refreshing: false,
      error: false,
      onRefresh: refreshVariables,
      target: repo?.initialised ? repo.githubRepository : null,
    });
    const card = await renderCard(appStore);
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
    await act(async () => card.container.querySelector<HTMLButtonElement>('button[aria-label="View results"]')!.click());
    const refreshButtons = card.container.querySelectorAll<HTMLButtonElement>('button[aria-label="Refresh"]');
    expect(refreshButtons).toHaveLength(1);
    expect(refreshButtons[0].closest('[role="region"]')).toBeNull();
    const lookups = armExists.mock.calls.length;
    expect(lookups).toBeGreaterThan(0);
    expect(fetchDeployReports).toHaveBeenCalledTimes(1);
    await card.refresh();
    expect(refreshVariables).toHaveBeenCalledTimes(1);
    expect(armExists).toHaveBeenCalledTimes(lookups * 2);
    expect(fetchDeployReports).toHaveBeenCalledTimes(2);
    expect(terminal.clear).toHaveBeenCalledTimes(1);
    await card.unmount();
  });

  it("shows Deploy, then the resource table", async () => {
    const card = await renderCard(appStore);
    const text = card.container.textContent ?? "";
    // The table of Private hosting environment 2: the group heads it, each resource is a row with its status.
    const table = card.container.querySelector('section[aria-label="Resources to be created"]');
    expect(table?.textContent).toContain("paw_gallery");
    expect(table?.textContent).toContain("Compute gallery");
    expect(table?.textContent).toContain("Not created");
    // Publisher, offer and SKU are saved for the workflow but not shown.
    expect(text).not.toContain("Publisher");
    await card.unmount();
  });

  it("looks the gallery's resources up in Azure and links the ones it finds", async () => {
    setAzureLogin(appStore);
    variablesHook.mockReturnValue({ values: { AZURE_SUBSCRIPTION_ID: "sub" }, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    const card = await renderCard(appStore);
    const links = () => [...card.container.querySelectorAll<HTMLAnchorElement>('a[href*="portal.azure.com"]')].map((anchor) => anchor.href);
    expect(armExists.mock.calls.map(([, path]) => path)).toEqual([
      "/subscriptions/sub/resourceGroups/paw_gallery?api-version=2021-04-01",
      "/subscriptions/sub/resourceGroups/paw_gallery/providers/Microsoft.Compute/galleries/paw_gallery?api-version=2023-07-03",
      "/subscriptions/sub/resourceGroups/paw_gallery/providers/Microsoft.Compute/galleries/paw_gallery/images/PrivilegedWorkstation?api-version=2023-07-03",
    ]);
    expect(links()).toEqual([]);

    // No deploy report is needed: whatever Azure has is linked and marked as existing.
    armExists.mockResolvedValue(true);
    await card.refresh();
    // Still what Deploy creates until the card's deploy is done.
    expect(card.container.querySelector('section[aria-label="Resources to be created"]')?.textContent).toContain("Exists");
    expect(links()).toEqual([
      "https://portal.azure.com/#@tenant/resource/subscriptions/sub/resourceGroups/paw_gallery/overview",
      "https://portal.azure.com/#@tenant/resource/subscriptions/sub/resourceGroups/paw_gallery/providers/Microsoft.Compute/galleries/paw_gallery/overview",
      "https://portal.azure.com/#@tenant/resource/subscriptions/sub/resourceGroups/paw_gallery/providers/Microsoft.Compute/galleries/paw_gallery/images/PrivilegedWorkstation/overview",
    ]);
    fetchDeployReports.mockResolvedValue([deployed]);
    await card.refresh();
    expect(card.container.querySelector('section[aria-label="Resources"]')?.textContent).toContain("Exists");
    await card.unmount();
  });

  it("leaves the PAW location, shown in Prerequisites, out of Results saved to GitHub", () => {
    expect(savedVariableKeys(PRIVAVD_GALLERY_RESOURCES)).not.toContain("TF_VAR_PAW_LOCATION");
    expect(savedVariableKeys(PRIVAVD_GALLERY_RESOURCES)).toContain("TF_VAR_IMAGE_GALLERY_NAME");
  });

  it("waits for Private hosting environment 2 in AppContext", () => {
    appStore.update(coreInfraCardId, {
      title: "Private hosting environment 2",
      currentBaseCardStatus: "ready",
      currentStatus: "ready",
    });
    expect(checkPrerequisites(appStore.getSnapshot(), initialCardContext)).toEqual([coreInfraCardId]);
  });

  it("syncs prerequisite state without losing its public context", () => {
    const blocked = reducer(initialState, {
      type: "sync",
      lifecycle: "blocked",
      unmetCardPrerequisites: ["repo_v2"],
    });
    expect(blocked.lifecycle).toBe("blocked");
    expect(blocked.baseCardContext.unmetCardPrerequisites).toEqual(["repo_v2"]);

    const ready = reducer(blocked, {
      type: "sync",
      lifecycle: "ready",
      unmetCardPrerequisites: [],
    });
    expect(ready.lifecycle).toBe("ready");
    expect(ready.baseCardContext.prerequisiteIds).toEqual(["github_login_v2", "repo_v2", "core_infra_v2"]);
  });

  describe("deploy", () => {
    const failed = { stage: { stage: "initImageGallery", deployStatus: "failed", deployRunId: "42" }, createdAt: 2 };
    const deployedAt = (createdAt: number) => ({ ...deployed, createdAt });
    const account = expect.objectContaining({ login: "example" });
    // The latest report alone, then the earlier ones the card looks back through.
    const reportHistory = (latest: object, earlier: object[]) =>
      fetchDeployReports.mockImplementation(async (_token, _account, _repo, _env, perPage) => (perPage === 1 ? [latest] : earlier));

    async function renderDeploy() {
      let card: ReturnType<typeof useAvdGalleryV2> | undefined;
      function Harness() {
        card = useAvdGalleryV2(appStore);
        return null;
      }
      const root = createRoot(document.createElement("div"));
      const client = new QueryClient();
      await act(async () => root.render(<QueryClientProvider client={client}><Harness /></QueryClientProvider>));
      return {
        deployment: () => card!.privateContext.deployment,
        base: () => card!.baseCardContext,
        deploy: () => act(async () => void card!.privateContext.deployment.deploy()),
        refresh: async () => {
          await act(async () => card!.privateContext.deployment.refresh());
          await settle();
        },
        unmount: () => act(async () => root.unmount()),
      };
    }
    // A poll's timer restarts once its read resolves, so the next one is a little over a minute away.
    const waitAMinute = () => act(async () => vi.advanceTimersByTimeAsync(61_000));

    beforeEach(() => {
      setAzureLogin(appStore);
      variablesHook.mockReturnValue({ ...variablesHook(), values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: "australiaeast" } });
      terminal.start.mockImplementation(async (_isCurrent, onDispatched) => {
        onDispatched("43");
        return true;
      });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("reads the last deploy with GitHub Login 2's client and dispatches with its session and the Azure sign-in", async () => {
      const card = await renderDeploy();
      await settle();
      expect(fetchDeployReports).toHaveBeenCalledWith("token", account, "repo", "prod", 1, 1);
      expect(terminalInput).toHaveBeenLastCalledWith(expect.objectContaining({
        workflowId: "deployPrivAvd.yml", dir: "initImageGallery", githubSession: expect.objectContaining({ mode: "direct" }), getAzureToken: expect.any(Function),
      }));
      await card.unmount();
    });

    it("reads nothing until GitHub Login 2 signs in", async () => {
      appStore.update("github_login_v2", { title: "GitHub Login 2", currentBaseCardStatus: "ready", currentStatus: "signed-out", githubAccount: undefined, githubToken: undefined });
      const card = await renderDeploy();
      await settle();
      expect(fetchDeployReports).not.toHaveBeenCalled();
      expect(fetchActiveRun).not.toHaveBeenCalled();
      await card.unmount();
    });

    it("reads the deploy result again on refresh, e.g. after a run started in GitHub Actions", async () => {
      const card = await renderDeploy();
      await settle();
      expect(card.base()).toMatchObject({ lifecycle: "ready", done: false });
      fetchDeployReports.mockResolvedValue([deployed]);
      await card.refresh();
      expect(fetchDeployReports).toHaveBeenCalledTimes(2);
      expect(card.base()).toMatchObject({ lifecycle: "complete", done: true });
      await card.unmount();
    });

    it("links a failed deploy to its first failed step in GitHub Actions", async () => {
      reportHistory(failed, []);
      const jobs = {
        jobs: [{
          html_url: "https://github.com/example/repo/actions/runs/42/job/9",
          steps: [{ number: 1, conclusion: "success" }, { number: 8, conclusion: "failure" }, { number: 9, conclusion: "skipped" }],
        }],
      };
      const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify(jobs)));
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.deployment().failedStepUrl).toBe("https://github.com/example/repo/actions/runs/42/job/9#step:8:1"));
      expect(fetchMock).toHaveBeenCalledWith("https://api.github.com/repos/example/repo/actions/runs/42/jobs", expect.anything());
      fetchMock.mockRestore();
      await card.unmount();
    });

    it("after a failure, looks back page by page for the latest success", async () => {
      armExists.mockResolvedValue(true);
      fetchDeployReports.mockImplementation(async (_token, _account, _repo, _env, perPage, page) =>
        (perPage === 1 ? [failed] : page === 1 ? Array(100).fill(failed) : [failed, deployed]));
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base().done).toBe(true));
      expect(fetchDeployReports).toHaveBeenLastCalledWith("token", account, "repo", "prod", 100, 2);
      await card.unmount();
    });

    it("doesn't look back after a success", async () => {
      fetchDeployReports.mockResolvedValue([deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base().done).toBe(true));
      expect(fetchDeployReports).toHaveBeenCalledOnce();
      await card.unmount();
    });

    it("polls every minute until a report newer than the deploy comes in", async () => {
      vi.useFakeTimers();
      const card = await renderDeploy();
      await act(async () => vi.advanceTimersByTimeAsync(10));
      await card.deploy();
      expect(card.deployment()).toMatchObject({ deploying: true, runningRunId: "43" });

      await waitAMinute();
      expect(card.deployment().deploying).toBe(true);
      fetchDeployReports.mockResolvedValue([deployedAt(Date.now() + 1)]);
      await waitAMinute();
      expect(card.deployment()).toMatchObject({ deploying: false, runningRunId: null, done: true, error: null });

      fetchDeployReports.mockClear();
      await waitAMinute();
      expect(fetchDeployReports).not.toHaveBeenCalled();
      await card.unmount();
    });

    it("picks up a run started before the page loaded, until its report comes in", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(2_000);
      fetchActiveRun.mockResolvedValue({ id: "51", createdAt: 1_000 });
      fetchDeployReports.mockResolvedValue([deployedAt(500)]); // The deploy before it.
      const card = await renderDeploy();
      await act(async () => vi.advanceTimersByTimeAsync(10));
      expect(fetchActiveRun).toHaveBeenCalledWith("token", account, "repo", "deployPrivAvd.yml", "Priv Run PrivAVD/init.ps1 @ prod");
      expect(terminalInput).toHaveBeenLastCalledWith(expect.objectContaining({ activeRunId: "51" }));
      expect(card.deployment()).toMatchObject({ deploying: true, runningRunId: "51" });
      expect(card.base().lifecycle).toBe("action");

      fetchDeployReports.mockResolvedValue([deployedAt(3_000)]);
      await waitAMinute();
      expect(card.deployment()).toMatchObject({ deploying: false, runningRunId: null, done: true });
      await card.unmount();
    });

    it("follows the step a running deploy is on, and drops it once the deploy ends", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(2_000);
      fetchActiveRun.mockResolvedValue({ id: "51", createdAt: 1_000 });
      fetchCurrentStep.mockResolvedValue("Install Terraform");
      const card = await renderDeploy();
      await act(async () => vi.advanceTimersByTimeAsync(10));
      expect(fetchCurrentStep).toHaveBeenCalledWith("token", account, "repo", "51");
      expect(card.deployment()?.currentStep).toBe("Install Terraform");
      fetchCurrentStep.mockResolvedValue("Run the stage script");
      await act(async () => vi.advanceTimersByTimeAsync(10_000));
      expect(card.deployment()?.currentStep).toBe("Run the stage script");
      fetchCurrentStep.mockRejectedValue(new Error("offline"));
      await act(async () => vi.advanceTimersByTimeAsync(10_000));
      expect(card.deployment()?.currentStep).toBeNull();

      fetchCurrentStep.mockResolvedValue("Record the deployment");
      fetchDeployReports.mockResolvedValue([deployedAt(3_000)]);
      await waitAMinute();
      expect(card.deployment()).toMatchObject({ deploying: false, currentStep: null });
      await card.unmount();
    });

    it("finds a run started elsewhere on refresh, and drops one that ended without a report", async () => {
      const card = await renderDeploy();
      await settle();
      fetchActiveRun.mockResolvedValue({ id: "51", createdAt: Date.now() });
      await card.refresh();
      expect(card.deployment()).toMatchObject({ deploying: true, runningRunId: "51" });
      fetchActiveRun.mockResolvedValue(null);
      await card.refresh();
      expect(card.deployment().deploying).toBe(false);
      expect(card.base().lifecycle).toBe("ready");
      await card.unmount();
    });

    it("still shows the last deploy when running ones can't be read", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      fetchActiveRun.mockRejectedValue(new Error("403"));
      fetchDeployReports.mockResolvedValue([deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base().lifecycle).toBe("complete"));
      expect(card.deployment()).toMatchObject({ deploying: false, done: true, error: null });
      warn.mockRestore();
      await card.unmount();
    });

    it("stops waiting on a deploy once another environment is picked, and after unmounting", async () => {
      vi.useFakeTimers();
      const card = await renderDeploy();
      await act(async () => vi.advanceTimersByTimeAsync(10));
      await card.deploy();
      expect(card.deployment().deploying).toBe(true);

      const repository = appStore.getSnapshot().cards.repo_v2!.githubRepository!;
      await act(async () => appStore.update("repo_v2", {
        title: "Repository & environment 2", currentBaseCardStatus: "complete", currentStatus: "complete",
        githubRepository: { ...repository, environment: { ...repository.environment, id: 4, name: "test" } },
      }));
      await act(async () => vi.advanceTimersByTimeAsync(10));
      expect(fetchDeployReports).toHaveBeenLastCalledWith("token", account, "repo", "test", 1, 1);
      expect(card.deployment().deploying).toBe(false);
      fetchDeployReports.mockClear();
      await waitAMinute();
      expect(fetchDeployReports).not.toHaveBeenCalled();

      await card.deploy();
      await card.unmount();
      await waitAMinute();
      expect(fetchDeployReports).not.toHaveBeenCalled();
    });

    it("counts a failed deploy after an earlier success as done while everything it creates is in Azure", async () => {
      armExists.mockResolvedValue(true);
      reportHistory(failed, [failed, deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base()).toMatchObject({ lifecycle: "complete", done: true, summary: "Deployed · last deploy failed" }));
      expect(card.deployment().report).toEqual(failed.stage);
      expect(armExists).toHaveBeenCalledWith("token", "/subscriptions/sub/resourceGroups/paw_gallery?api-version=2021-04-01");
      await card.unmount();
    });

    it("says the last deploy was cancelled when it was", async () => {
      armExists.mockResolvedValue(true);
      reportHistory({ ...failed, stage: { ...failed.stage, deployStatus: "cancelled" } }, [deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base()).toMatchObject({ done: true, summary: "Deployed · last deploy cancelled" }));
      await card.unmount();
    });

    it("keeps the failure while something it creates is missing from Azure", async () => {
      reportHistory(failed, [deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(armExists).toHaveBeenCalled());
      await vi.waitFor(() => expect(card.base()).toMatchObject({ lifecycle: "ready", done: false, summary: "Last deploy failed" }));
      await card.unmount();
    });

    it("checks Azure even without an earlier success, then keeps the failure", async () => {
      armExists.mockResolvedValue(true);
      reportHistory(failed, []);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(armExists).toHaveBeenCalled());
      await vi.waitFor(() => expect(card.base()).toMatchObject({ lifecycle: "ready", done: false, summary: "Last deploy failed" }));
      await card.unmount();
    });

    it("waits while still looking for an earlier success", async () => {
      armExists.mockResolvedValue(true);
      fetchDeployReports.mockImplementation((_token, _account, _repo, _env, perPage) => (perPage === 1 ? Promise.resolve([failed]) : new Promise(() => {})));
      const card = await renderDeploy();
      await vi.waitFor(() => expect(armExists).toHaveBeenCalled());
      await settle();
      expect(card.base()).toMatchObject({ lifecycle: "loading", done: false });
      await card.unmount();
    });
  });
});
