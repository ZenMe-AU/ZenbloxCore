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
import PawImageV2 from "../PawImageV2";
import { PRIVAVD_IMAGE_DESCRIPTION } from "../config";
import { avdGalleryCardId, cardId, initialCardContext, initialState, reducer } from "../stateMachine";
import { usePawImageV2 } from "../usePawImageV2";

const mocks = vi.hoisted(() => ({ deployment: vi.fn(), variables: vi.fn(), access: vi.fn() }));
vi.mock("../../../hooks/util/usePrivAvdDeployV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/util/usePrivAvdDeployV2")>()),
  usePrivAvdDeployV2: mocks.deployment,
  // Nothing is found in Azure.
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
// Both settings saved to GitHub, so Deploy waits only on the card's own checks.
const variables = { values: { TF_VAR_IMAGE_VERSION: "1.0", TF_VAR_BUILD_VM_SIZE: "Standard_D4as_v6" }, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null };

function setGallery(store: ReturnType<typeof createAppContext>, status: "ready" | "complete") {
  store.update(avdGalleryCardId, { title: "PAW image gallery 2", prerequisiteIds: [], currentBaseCardStatus: status, currentStatus: status });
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
  let card: ReturnType<typeof usePawImageV2> | undefined;
  function Harness() {
    card = usePawImageV2(store);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const render = () => act(async () => root.render(<Harness />));
  await render();
  return { card: () => card!, rerender: render, unmount: () => act(async () => root.unmount()) };
}

async function renderCard(store: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const render = () => act(async () => root.render(<ThemeProvider theme={theme}><PawImageV2 {...store} /></ThemeProvider>));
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

describe("PawImageV2", () => {
  let store: ReturnType<typeof createAppContext>;

  beforeEach(() => {
    mocks.deployment.mockReturnValue(deployment());
    mocks.variables.mockReturnValue(variables);
    mocks.access.mockReturnValue({ status: "ready" });
    store = createAppContext();
  });

  it("returns the exact card result shape and publishes ready", async () => {
    setGallery(store, "complete");
    const hook = await renderHook(store);
    expect(Object.keys(hook.card())).toEqual(["baseCardContext", "privateContext"]);
    expect(hook.card().baseCardContext).toMatchObject({ cardId, lifecycle: "ready", done: false });
    expect(store.getSnapshot().cards.paw_image_v2).toMatchObject({ initialised: true, currentBaseCardStatus: "ready" });
    await hook.unmount();
  });

  it("stays blocked until the gallery is complete", async () => {
    setGallery(store, "ready");
    const hook = await renderHook(store);
    expect(hook.card().baseCardContext).toMatchObject({ lifecycle: "blocked" });
    expect(hook.card().baseCardContext.unmetCardPrerequisites).toContain(avdGalleryCardId);
    await hook.unmount();
  });

  it("offers Deploy only once the Azure access check passes", async () => {
    setGallery(store, "complete");
    mocks.access.mockReturnValue({ status: "warning" });
    const hook = await renderHook(store);
    expect(hook.card().privateContext.deployAllowed).toBe(false);
    mocks.access.mockReturnValue({ status: "ready" });
    await hook.rerender();
    expect(hook.card().privateContext.deployAllowed).toBe(true);
    await hook.unmount();
  });

  it("shows its intro and the force unlock while blocked; force unlocking shows the content but leaves the card blocked", async () => {
    setGallery(store, "ready");
    const card = await renderCard(store);
    expect(card.container.textContent).toContain(PRIVAVD_IMAGE_DESCRIPTION);
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => card.button("click here to force unlock this card.")!.click());
    expect(card.container.textContent).toContain("This card is force-unlocked");
    expect(card.container.textContent).toContain("Resources");
    expect(store.getSnapshot().cards.paw_image_v2).toMatchObject({ currentBaseCardStatus: "blocked" });
    await card.unmount();
  });

  it("shows its content once the gallery completes in AppContext, holding Deploy back while Azure access is missing", async () => {
    setGithubTarget(store);
    setGallery(store, "ready");
    mocks.access.mockReturnValue({ status: "warning", missingRoles: "Missing Microsoft.Compute/galleries/images/versions/write", retry: vi.fn() });
    const card = await renderCard(store);
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => setGallery(store, "complete"));
    expect(card.container.textContent).toContain(PRIVAVD_IMAGE_DESCRIPTION);
    expect(card.container.textContent).toContain("Resources");
    expect(card.container.textContent).toContain("Missing Microsoft.Compute/galleries/images/versions/write");
    expect(card.button("Deploy")!.disabled).toBe(true);

    mocks.access.mockReturnValue({ status: "ready" });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);
    await card.unmount();
  });

  it("links its header action to the deploy workflow, then to the last deploy run", async () => {
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target });
    const card = await renderCard(store);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[href*="/actions/"]')?.href;
    await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");

    mocks.deployment.mockReturnValue(deployment({ report: { stage: "image", status: "success", deployRunId: "42" } }));
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/42");
    await card.unmount();
  });

  it("syncs prerequisites and retains its public context", () => {
    const blocked = reducer(initialState, { type: "sync", lifecycle: "blocked", unmetCardPrerequisites: [avdGalleryCardId] });
    expect(blocked.baseCardContext).toMatchObject({ ...initialCardContext, unmetCardPrerequisites: [avdGalleryCardId] });
    expect(reducer(blocked, { type: "sync", lifecycle: "ready", unmetCardPrerequisites: [] }).baseCardContext.unmetCardPrerequisites).toEqual([]);
  });
});
