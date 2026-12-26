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
import { pawImageCardId } from "../stateMachine";
import { usePawDeployV2 } from "../usePawDeployV2";

const mocks = vi.hoisted(() => ({ deployment: vi.fn(), variables: vi.fn(), access: vi.fn(), refetchResources: vi.fn() }));
vi.mock("../../../hooks/util/usePrivAvdDeployV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/util/usePrivAvdDeployV2")>()),
  usePrivAvdDeployV2: mocks.deployment,
  usePrivAvdFound: () => ({ data: [], refetch: mocks.refetchResources }),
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

async function renderCard(store: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const client = new QueryClient();
  const render = () => act(async () => root.render(<QueryClientProvider client={client}><ThemeProvider theme={theme}><PawDeployV2 appCtx={store} /></ThemeProvider></QueryClientProvider>));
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

  it("returns exactly the public and private card contexts", async () => {
    let card: ReturnType<typeof usePawDeployV2> | undefined;
    function Harness() {
      card = usePawDeployV2(store);
      return null;
    }
    const root = createRoot(document.createElement("div"));
    const client = new QueryClient();
    try {
      await act(async () => root.render(<QueryClientProvider client={client}><Harness /></QueryClientProvider>));
      expect(Object.keys(card!)).toEqual(["baseCardContext", "privateContext"]);
    } finally {
      await act(async () => root.unmount());
      client.clear();
    }
  });

  it("keeps deployment gated through prerequisite, force-unlock, and Azure-access states", async () => {
    setGithubTarget(store);
    setImage(store, "ready");
    mocks.access.mockReturnValue({ status: "warning", missingRoles: "Missing Microsoft.DesktopVirtualization/hostPools/write", retry: vi.fn() });
    const card = await renderCard(store);
    expect(card.container.textContent).toContain(PRIVAVD_PAW_DESCRIPTION);
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => card.button("click here to force unlock this card.")!.click());
    expect(card.container.textContent).toContain("This card is force-unlocked");
    expect(card.container.textContent).toContain("Resources");
    expect(store.getSnapshot().cards.paw_deploy_v2).toMatchObject({ currentBaseCardStatus: "blocked" });

    await act(async () => setImage(store, "complete"));
    expect(card.container.textContent).toContain("Resources");
    expect(card.container.textContent).toContain("Missing Microsoft.DesktopVirtualization/hostPools/write");
    expect(card.button("Deploy")!.disabled).toBe(true);

    mocks.access.mockReturnValue({ status: "ready" });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);

    mocks.deployment.mockReturnValue(deployment({ done: true, status: "complete", summary: "Deployed" }));
    await card.rerender();
    expect(store.getSnapshot().cards.paw_deploy_v2).toMatchObject({ currentBaseCardStatus: "complete", currentStatus: "complete" });
    await card.unmount();
  });

  it("refreshes variables, Azure resources, and deployment from a single ribbon button", async () => {
    setGithubTarget(store);
    setImage(store, "complete");
    const onRefresh = vi.fn();
    const refresh = vi.fn();
    const clear = vi.fn();
    mocks.refetchResources.mockClear();
    mocks.variables.mockReturnValue({ ...variables, target, onRefresh });
    mocks.deployment.mockReturnValue(deployment({ refresh, terminal: { clear } }));
    const card = await renderCard(store);
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
    await act(async () => card.container.querySelector<HTMLButtonElement>('button[aria-label="View results"]')!.click());

    const buttons = card.container.querySelectorAll<HTMLButtonElement>('button[aria-label="Refresh"]');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].closest('[role="region"]')).toBeNull();
    await act(async () => buttons[0].click());
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(mocks.refetchResources).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(1);
    await card.unmount();
  });

  it("links its ribbon action to the deploy workflow, then to the last deploy run, or the current one while deploying", async () => {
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

    mocks.deployment.mockReturnValue(deployment({ report: { stage: "paw", status: "success", deployRunId: "42" }, deploying: true, runningRunId: "43" }));
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/43");
    await card.unmount();
  });
});
