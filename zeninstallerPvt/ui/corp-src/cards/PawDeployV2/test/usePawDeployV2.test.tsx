/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken } from "../../../appContext";
import theme from "../../../theme";
import PawDeployV2 from "../PawDeployV2";
import { PRIVAVD_PAW_DESCRIPTION } from "../config";
import { cardId, initialCardContext, initialState, pawImageCardId, reducer } from "../stateMachine";
import { usePawDeployV2 } from "../usePawDeployV2";

const mocks = vi.hoisted(() => ({ deployment: vi.fn(), variables: vi.fn(), access: vi.fn() }));
vi.mock("../../../hooks/util/usePrivAvdDeployV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/util/usePrivAvdDeployV2")>()),
  usePrivAvdDeployV2: mocks.deployment,
  // Nothing is found in Azure; the gallery test covers the lookup.
  usePrivAvdFound: () => ({ data: [], refetch: () => {} }),
}));
vi.mock("../../../hooks/useGithubVariablesV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/useGithubVariablesV2")>()),
  useGithubVariablesV2: mocks.variables,
}));
vi.mock("../../../hooks/util/useAzureCardAccessV2", () => ({ useCardResourceAccessV2: mocks.access }));
vi.mock("../../../components/RemoteTerminal/RemoteTerminal", () => ({ default: () => null }));

const deployment = (overrides: Record<string, unknown> = {}) => ({
  done: false, status: "idle", summary: "Not deployed", report: null, deploying: false, error: null, terminal: {}, deploy: vi.fn(), ...overrides,
});
const target = {
  account: { id: 1, login: "example", type: "User", htmlUrl: "https://github.com/example" },
  repository: { id: 2, name: "repo", htmlUrl: "https://github.com/example/repo" },
  environment: { id: 3, name: "prod", settingsUrl: "https://github.com/example/repo/settings/environments/3" },
};
const variables = { values: {}, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null };

function setImage(store: ReturnType<typeof createAppContext>, status: "ready" | "complete") {
  store.update(pawImageCardId, { title: "PAW golden image 2", prerequisiteIds: [], currentBaseCardStatus: status, currentStatus: status });
}

// The sign-in and repository the card reads its GitHub target from, so Deploy has an environment to run in.
function setGithubTarget(store: ReturnType<typeof createAppContext>) {
  store.update("github_login_v2", {
    title: "GitHub Login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
    githubAccount: { login: "example" }, githubToken: new SensitiveToken("token"), githubMode: "direct",
  });
  store.update("repo_v2", { title: "Repository & environment 2", currentBaseCardStatus: "complete", currentStatus: "complete", githubRepository: target });
}

async function renderHook(store: ReturnType<typeof createAppContext>) {
  let card: ReturnType<typeof usePawDeployV2> | undefined;
  function Harness() {
    card = usePawDeployV2(store);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const client = new QueryClient();
  const render = () => act(async () => root.render(<QueryClientProvider client={client}><Harness /></QueryClientProvider>));
  await render();
  return { card: () => card!, rerender: render, unmount: () => act(async () => root.unmount()) };
}

async function renderCard(store: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const client = new QueryClient();
  const render = () => act(async () => root.render(<QueryClientProvider client={client}><ThemeProvider theme={theme}><PawDeployV2 {...store} /></ThemeProvider></QueryClientProvider>));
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

describe("PawDeployV2", () => {
  let store: ReturnType<typeof createAppContext>;

  beforeEach(() => {
    mocks.deployment.mockReturnValue(deployment());
    mocks.variables.mockReturnValue(variables);
    mocks.access.mockReturnValue({ status: "ready" });
    store = createAppContext();
  });

  it("returns the exact card result shape and stays blocked until the image is complete", async () => {
    setImage(store, "ready");
    const hook = await renderHook(store);
    expect(Object.keys(hook.card())).toEqual(["baseCardContext", "privateContext"]);
    expect(hook.card().baseCardContext).toMatchObject({ cardId, lifecycle: "blocked" });
    expect(store.getSnapshot().cards.paw_deploy_v2).toMatchObject({ initialised: true, currentBaseCardStatus: "blocked" });
    await hook.unmount();
  });

  it("publishes complete only after deployment succeeds", async () => {
    setImage(store, "complete");
    mocks.deployment.mockReturnValue(deployment({ done: true, status: "complete", summary: "Deployed" }));
    const hook = await renderHook(store);
    expect(hook.card().baseCardContext).toMatchObject({ lifecycle: "complete", done: true, summary: "Deployed" });
    await hook.unmount();
  });

  it("offers Deploy only once the Azure access check passes", async () => {
    setImage(store, "complete");
    mocks.access.mockReturnValue({ status: "warning" });
    const hook = await renderHook(store);
    expect(hook.card().privateContext.deployAllowed).toBe(false);
    mocks.access.mockReturnValue({ status: "ready" });
    await hook.rerender();
    expect(hook.card().privateContext.deployAllowed).toBe(true);
    await hook.unmount();
  });

  it("shows its intro and the force unlock while blocked; force unlocking shows the content but leaves the card blocked", async () => {
    setImage(store, "ready");
    const card = await renderCard(store);
    expect(card.container.textContent).toContain(PRIVAVD_PAW_DESCRIPTION);
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => card.button("click here to force unlock this card.")!.click());
    expect(card.container.textContent).toContain("This card is force-unlocked");
    expect(card.container.textContent).toContain("Resources");
    expect(store.getSnapshot().cards.paw_deploy_v2).toMatchObject({ currentBaseCardStatus: "blocked" });
    await card.unmount();
  });

  it("shows its content once the image completes in AppContext, holding Deploy back while Azure access is missing", async () => {
    setGithubTarget(store);
    setImage(store, "ready");
    mocks.access.mockReturnValue({ status: "warning", missingRoles: "Missing Microsoft.DesktopVirtualization/hostPools/write", retry: vi.fn() });
    const card = await renderCard(store);
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => setImage(store, "complete"));
    expect(card.container.textContent).toContain(PRIVAVD_PAW_DESCRIPTION);
    expect(card.container.textContent).toContain("Resources");
    expect(card.container.textContent).toContain("Missing Microsoft.DesktopVirtualization/hostPools/write");
    expect(card.button("Deploy")!.disabled).toBe(true);

    mocks.access.mockReturnValue({ status: "ready" });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);
    await card.unmount();
  });

  it("links its header action to the deploy workflow, then to the last deploy run", async () => {
    setImage(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target });
    const card = await renderCard(store);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[href*="/actions/"]')?.href;
    expect(link()).toBeUndefined();
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button')!.click());
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");

    mocks.deployment.mockReturnValue(deployment({ report: { stage: "paw", status: "success", deployRunId: "42" } }));
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/42");
    await card.unmount();
  });

  it("syncs prerequisites and retains its public context", () => {
    const blocked = reducer(initialState, { type: "sync", lifecycle: "blocked", unmetCardPrerequisites: [pawImageCardId] });
    expect(blocked.baseCardContext).toMatchObject({ ...initialCardContext, unmetCardPrerequisites: [pawImageCardId] });
    expect(reducer(blocked, { type: "sync", lifecycle: "ready", unmetCardPrerequisites: [] }).lifecycle).toBe("ready");
  });
});
