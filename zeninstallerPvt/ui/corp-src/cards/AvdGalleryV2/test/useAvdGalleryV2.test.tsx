/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken } from "../../../appContext";
import theme from "../../../theme";
import AvdGalleryV2 from "../AvdGalleryV2";
import { /* avdGalleryAccess, */ PRIVAVD_GALLERY_RESOURCES } from "../config";
import { savedVariableKeys } from "../../../hooks/util/usePrivAvdDeployV2";
import { useAvdGalleryV2 } from "../useAvdGalleryV2";
import { coreInfraCardId, initialCardContext, initialState, reducer, repoCardId } from "../stateMachine";
import { checkPrerequisites } from "../../../components/baseCard/useBaseCard";

const { deploymentHook, variablesHook, accessHook, foundHook } = vi.hoisted(() => ({
  deploymentHook: vi.fn(),
  foundHook: vi.fn(),
  variablesHook: vi.fn(),
  accessHook: vi.fn(),
}));

const { getArmResource, listLocations, listServiceLocations, getUsageLocation } = vi.hoisted(() => ({ getArmResource: vi.fn(), listLocations: vi.fn(), listServiceLocations: vi.fn(), getUsageLocation: vi.fn() }));
vi.mock("../../../api/azureArm", async (importOriginal) => ({ ...(await importOriginal<object>()), getArmResource, listLocations }));
vi.mock("../../../auth/msal", async (importOriginal) => ({ ...(await importOriginal<object>()), getToken: vi.fn(async () => "token") }));
vi.mock("../api", async (importOriginal) => ({ ...(await importOriginal<object>()), getUsageLocation, listServiceLocations }));

vi.mock("../../../hooks/util/useAzureCardAccessV2", () => ({
  useCardResourceAccessV2: accessHook,
}));

vi.mock("../../../hooks/util/usePrivAvdDeployV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/util/usePrivAvdDeployV2")>()),
  usePrivAvdDeployV2: deploymentHook,
  usePrivAvdFound: foundHook,
}));

vi.mock("../../../components/RemoteTerminal/RemoteTerminal", () => ({ default: () => null }));

// The card looks the subscription's regions up with TanStack Query.
const withQueryClient = (node: ReactNode, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) => (
  <QueryClientProvider client={client}>{node}</QueryClientProvider>
);

async function renderCard(appStore: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const render = () => act(async () => root.render(withQueryClient(<ThemeProvider theme={theme}><AvdGalleryV2 appCtx={appStore} /></ThemeProvider>, client)));
  await render();
  const button = (text: string) => [...container.querySelectorAll("button")].find((element) => element.textContent?.includes(text));
  return {
    container,
    button,
    rerender: render,
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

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
    foundHook.mockReturnValue({ data: [], refetch: vi.fn() });
    deploymentHook.mockReturnValue({
      done: false,
      status: "idle",
      summary: "Not deployed",
      report: null,
      deploying: false,
      error: null,
      terminal: {},
      deploy: vi.fn(),
    });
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
    expect(Object.keys(card ?? {})).toEqual(["baseCardContext", "privateContext"]);
    expect(card?.baseCardContext).toMatchObject({ cardId: "avd_gallery_v2", lifecycle: "ready" });
    expect(card?.baseCardContext.done).toBe(false);
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({
      initialised: true,
      currentBaseCardStatus: "ready",
    });
    await act(async () => root.unmount());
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
    deploymentHook.mockReturnValue({
      done: false,
      status: "loading",
      summary: "Deploying...",
      report: null,
      deploying: true,
      error: null,
      terminal: {},
      deploy: vi.fn(),
    });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(withQueryClient(<Harness />)));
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
    expect(deploymentHook).toHaveBeenLastCalledWith(expect.objectContaining({ account: null, repoName: "", selectedEnv: null }));
    expect(variablesHook).toHaveBeenLastCalledWith(expect.objectContaining({ target: null }));

    await act(async () => appStore.update(coreInfraCardId, {
      title: "Private hosting environment 2",
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
    }));
    expect(deploymentHook).toHaveBeenLastCalledWith(expect.objectContaining({ repoName: "repo", selectedEnv: expect.objectContaining({ name: "prod" }) }));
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
    expect(accessHook).toHaveBeenLastCalledWith(expect.objectContaining({ subscriptionId: "" }), expect.anything());

    variablesHook.mockReturnValue({ values, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    await act(async () => root.render(withQueryClient(<Harness />)));
    expect(accessHook).toHaveBeenLastCalledWith(expect.objectContaining({ subscriptionId: "" }), expect.anything());

    const readyValues = { ...values, TF_STATE_RESOURCE_GROUP: "state-rg", TF_STATE_STORAGE_ACCOUNT: "statestore" };
    variablesHook.mockReturnValue({ values: readyValues, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    await act(async () => root.render(withQueryClient(<Harness />)));
    expect(accessHook).toHaveBeenLastCalledWith({ azureAccount, subscriptionId: "sub", tenantId: "picked-tenant" }, expect.objectContaining({
      armRoles: [
        expect.objectContaining({ scope: { resourceGroup: "state-rg", resource: "Microsoft.Storage/storageAccounts/statestore", mustExist: true } }),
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
    variablesHook.mockReturnValue({ values: { TF_VAR_PAW_LOCATION: "australiaeast" }, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: target?.initialised ? target.githubRepository : null });
    const card = await renderCard(appStore);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[href*="/actions/"]')?.href;
    await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");

    deploymentHook.mockReturnValue({ done: false, status: "idle", summary: "Not deployed", report: { stage: "gallery", status: "success", deployRunId: "42" }, deploying: false, error: null, terminal: {}, deploy: vi.fn() });
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/42");

    const running = { done: false, status: "loading", summary: "Deploying...", report: { stage: "gallery", status: "success", deployRunId: "42" }, deploying: true, error: null, terminal: {}, deploy: vi.fn() };
    deploymentHook.mockReturnValue({ ...running, runningRunId: null }); // Not the last run while the new one has no id yet.
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");
    deploymentHook.mockReturnValue({ ...running, runningRunId: "43" });
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/43");
    await card.unmount();
  });

  it("waits in configure until the PAW location is saved to GitHub, its row open in the Prerequisites table above Deploy", async () => {
    const target = appStore.getSnapshot().cards.repo_v2;
    variablesHook.mockReturnValue({ values: {}, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: target?.initialised ? target.githubRepository : null });
    const card = await renderCard(appStore);
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({ currentStatus: "configure", currentBaseCardStatus: "ready" });
    expect(card.container.textContent).toContain("Set TF_VAR_PAW_LOCATION");
    expect(card.button("Deploy")!.disabled).toBe(true);
    // Unsaved, it starts at the default region, still to be saved.
    await vi.waitFor(() => expect(card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_PAW_LOCATION")?.value).toBe("australiaeast"));
    const text = card.container.textContent ?? "";
    expect(text.indexOf("TF_VAR_PAW_LOCATION")).toBeLessThan(text.indexOf("Deploy"));
    expect(text.indexOf("Deploy")).toBeLessThan(text.indexOf("Resources to be created"));

    // A run started from GitHub is found on refresh.
    deploymentHook.mockReturnValue({ done: false, status: "loading", summary: "Deploying...", report: null, deploying: true, runningRunId: "43", error: null, terminal: {}, deploy: vi.fn() });
    await card.rerender();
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
    const refreshResources = vi.fn();
    const refreshDeployment = vi.fn();
    const clearTerminal = vi.fn();
    const repo = appStore.getSnapshot().cards.repo_v2;
    variablesHook.mockReturnValue({
      values: { TF_VAR_PAW_LOCATION: "australiaeast" },
      loading: false,
      refreshing: false,
      error: false,
      onRefresh: refreshVariables,
      target: repo?.initialised ? repo.githubRepository : null,
    });
    foundHook.mockReturnValue({ data: [], refetch: refreshResources });
    deploymentHook.mockReturnValue({ done: false, refresh: refreshDeployment, terminal: { clear: clearTerminal } });

    const card = await renderCard(appStore);
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
    await act(async () => card.container.querySelector<HTMLButtonElement>('button[aria-label="View results"]')!.click());
    const refreshButtons = card.container.querySelectorAll<HTMLButtonElement>('button[aria-label="Refresh"]');
    expect(refreshButtons).toHaveLength(1);
    const refresh = refreshButtons[0];
    expect(refresh.closest('[role="region"]')).toBeNull();
    await act(async () => refresh.click());
    expect(refreshVariables).toHaveBeenCalledTimes(1);
    expect(refreshResources).toHaveBeenCalledTimes(1);
    expect(refreshDeployment).toHaveBeenCalledTimes(1);
    expect(clearTerminal).toHaveBeenCalledTimes(1);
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
    variablesHook.mockReturnValue({ values: { AZURE_SUBSCRIPTION_ID: "sub" }, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    const card = await renderCard(appStore);
    const links = () => [...card.container.querySelectorAll<HTMLAnchorElement>('a[href*="portal.azure.com"]')].map((anchor) => anchor.href);
    const paths: string[] = foundHook.mock.lastCall![0];
    expect(paths).toEqual([
      "/subscriptions/sub/resourceGroups/paw_gallery?api-version=2021-04-01",
      "/subscriptions/sub/resourceGroups/paw_gallery/providers/Microsoft.Compute/galleries/paw_gallery?api-version=2023-07-03",
      "/subscriptions/sub/resourceGroups/paw_gallery/providers/Microsoft.Compute/galleries/paw_gallery/images/PrivilegedWorkstation?api-version=2023-07-03",
    ]);
    expect(links()).toEqual([]);

    // No deploy report is needed: whatever Azure has is linked and marked as existing.
    foundHook.mockReturnValue({ data: paths, refetch: vi.fn() });
    await card.rerender();
    // Still what Deploy creates until the card's deploy is done.
    expect(card.container.querySelector('section[aria-label="Resources to be created"]')?.textContent).toContain("Exists");
    expect(links()).toEqual([
      "https://portal.azure.com/#resource/subscriptions/sub/resourceGroups/paw_gallery/overview",
      "https://portal.azure.com/#resource/subscriptions/sub/resourceGroups/paw_gallery/providers/Microsoft.Compute/galleries/paw_gallery/overview",
      "https://portal.azure.com/#resource/subscriptions/sub/resourceGroups/paw_gallery/providers/Microsoft.Compute/galleries/paw_gallery/images/PrivilegedWorkstation/overview",
    ]);
    deploymentHook.mockReturnValue({ done: true, status: "idle", summary: "Deployed", report: null, deploying: false, error: null, terminal: {}, deploy: vi.fn() });
    await card.rerender();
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
});
