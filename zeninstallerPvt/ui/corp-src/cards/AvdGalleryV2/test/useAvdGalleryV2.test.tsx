/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken } from "../../../appContext";
import theme from "../../../theme";
import AvdGalleryV2 from "../AvdGalleryV2";
import { PRIVAVD_GALLERY_DESCRIPTION } from "../config";
import { useAvdGalleryV2 } from "../useAvdGalleryV2";
import { coreInfraCardId, initialCardContext, initialState, reducer, repoCardId } from "../stateMachine";
import { checkPrerequisites } from "../../../components/useBaseCard";

const { deploymentHook, variablesHook, accessHook } = vi.hoisted(() => ({
  deploymentHook: vi.fn(),
  variablesHook: vi.fn(),
  accessHook: vi.fn(),
}));

vi.mock("../../../hooks/util/useAzureCardAccessV2", () => ({
  useCardResourceAccessV2: accessHook,
}));

vi.mock("../../../hooks/util/usePrivAvdDeployV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/util/usePrivAvdDeployV2")>()),
  usePrivAvdDeployV2: deploymentHook,
  // Nothing is found in Azure.
  usePrivAvdFound: () => ({ data: [], refetch: () => {} }),
}));

vi.mock("../../../components/RemoteTerminal/RemoteTerminal", () => ({ default: () => null }));

async function renderCard(appStore: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const render = () => act(async () => root.render(<ThemeProvider theme={theme}><AvdGalleryV2 {...appStore} /></ThemeProvider>));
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

  beforeEach(() => {
    accessHook.mockReturnValue({ status: "ready" });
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
      values: { TF_VAR_PAW_LOCATION: "australiaeast" }, // Saved, so Deploy waits only on the card's own checks.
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
    await act(async () => root.render(<Harness />));
    expect(Object.keys(card ?? {})).toEqual(["baseCardContext", "privateContext"]);
    expect(card?.baseCardContext).toMatchObject({ cardId: "avd_gallery_v2", lifecycle: "ready" });
    expect(card?.baseCardContext.done).toBe(false);
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({
      initialised: true,
      currentBaseCardStatus: "ready",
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
    await act(async () => root.render(<Harness />));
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
    await act(async () => root.render(<Harness />));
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
    await act(async () => root.render(<Harness />));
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
    await act(async () => root.render(<Harness />));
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
    await act(async () => root.render(<Harness />));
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

  it("checks the gallery's access as Azure login 2 against the environment's subscription, once its variables are in", async () => {
    const azureAccount = { homeAccountId: "home", environment: "login", tenantId: "home-tenant", localAccountId: "local", username: "user@example.com" };
    appStore.update("azure_login_v2", { title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "complete", azureAccount, azureTenantId: "picked-tenant" });
    const values = { AZURE_SUBSCRIPTION_ID: "sub", TF_STATE_RESOURCE_GROUP: "state-rg", TF_STATE_STORAGE_ACCOUNT: "statestore" };
    variablesHook.mockReturnValue({ values, loading: true, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    function Harness() {
      useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(accessHook).toHaveBeenLastCalledWith(expect.objectContaining({ subscriptionId: "" }), expect.anything());

    variablesHook.mockReturnValue({ values, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null });
    await act(async () => root.render(<Harness />));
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
    await act(async () => root.render(<Harness />));
    expect(card?.baseCardContext.lifecycle).toBe("loading");
    await act(async () => root.unmount());
  });

  it("shows its intro and the force unlock while blocked; force unlocking shows the content but leaves the card blocked", async () => {
    setCoreInfra(appStore, "ready");
    const card = await renderCard(appStore);
    expect(card.container.textContent).toContain(PRIVAVD_GALLERY_DESCRIPTION);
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
    expect(card.container.textContent).toContain(PRIVAVD_GALLERY_DESCRIPTION);
    expect(card.container.textContent).toContain("Resources");
    expect(card.container.textContent).toContain("Missing Microsoft.Compute/galleries/write");
    expect(card.button("Deploy")!.disabled).toBe(true);

    accessHook.mockReturnValue({ status: "ready" });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);
    await card.unmount();
  });

  it("links its header action to the deploy workflow, then to the last deploy run", async () => {
    const target = appStore.getSnapshot().cards.repo_v2;
    variablesHook.mockReturnValue({ values: {}, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: target?.initialised ? target.githubRepository : null });
    const card = await renderCard(appStore);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[href*="/actions/"]')?.href;
    await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");

    deploymentHook.mockReturnValue({ done: false, status: "idle", summary: "Not deployed", report: { stage: "gallery", status: "success", deployRunId: "42" }, deploying: false, error: null, terminal: {}, deploy: vi.fn() });
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/42");
    await card.unmount();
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
