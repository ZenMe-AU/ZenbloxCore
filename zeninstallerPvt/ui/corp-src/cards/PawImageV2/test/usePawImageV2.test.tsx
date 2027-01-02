/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken } from "../../../appContext";
import theme from "../../../theme";
import PawImageV2 from "../PawImageV2";
// import { packageStorageAccountName } from "../config";
import { avdGalleryCardId, cardId } from "../stateMachine";
import { usePawImageV2 } from "../usePawImageV2";

const mocks = vi.hoisted(() => ({
  reports: vi.fn(),
  activeRun: vi.fn(),
  currentStep: vi.fn(),
  armExists: vi.fn(),
  terminal: { start: vi.fn(), stop: vi.fn(), clear: vi.fn(), status: "idle", stage: null, runnerJoined: false, loggedIn: [], error: null, outcome: null, hasOutput: false, canStop: false },
  terminalInput: vi.fn(),
  variables: vi.fn(),
  access: vi.fn(),
  vmSizes: vi.fn(),
  latestVersion: vi.fn(),
  buildGroups: vi.fn(),
  armResource: vi.fn(),
}));
vi.mock("../../../api/azureArm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/azureArm")>()),
  getArmResource: mocks.armResource,
  armExists: mocks.armExists,
}));
vi.mock("../../../auth/msal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../auth/msal")>()),
  getToken: vi.fn(async () => "arm-token"),
}));
vi.mock("../azure", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../azure")>()),
  listTrustedLaunchVmSizes: mocks.vmSizes,
  getLatestGalleryImageVersion: mocks.latestVersion,
  listBuildGroups: mocks.buildGroups,
}));
// The deploy itself runs for real, over fake GitHub, Azure and terminal calls.
vi.mock("../../../components/RemoteTerminal/useRemoteTerminal", () => ({ useRemoteTerminal: (input: unknown) => { mocks.terminalInput(input); return mocks.terminal; } }));
vi.mock("../api", async (importOriginal) => ({ ...(await importOriginal<typeof import("../api")>()), fetchDeployReports: mocks.reports, fetchActiveRun: mocks.activeRun, fetchCurrentStep: mocks.currentStep }));
vi.mock("../../../hooks/useGithubVariablesV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/useGithubVariablesV2")>()),
  useGithubVariablesV2: mocks.variables,
}));
vi.mock("../../../hooks/util/useAzureCardAccessV2", () => ({ useCardResourceAccessV2: mocks.access }));
vi.mock("../../../components/RemoteTerminal/RemoteTerminal", () => ({
  default: ({ session }: { session: { hasOutput: boolean } }) => session.hasOutput ? <div data-testid="remote-terminal" /> : null,
}));

// TanStack Query hands results to React on a timer.
const settle = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 10));
});
const deployed = { stage: { stage: "buildImage", deployStatus: "success", deployRunId: "42" }, createdAt: 1 };
const target = {
  account: { id: 1, login: "example", type: "User", htmlUrl: "https://github.com/example" },
  repository: { id: 2, name: "repo", htmlUrl: "https://github.com/example/repo" },
  environment: { id: 3, name: "prod", settingsUrl: "https://github.com/example/repo/settings/environments/3" },
};
const variables = { values: {}, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn(), api: null, target: null };
// Both settings saved to GitHub, so Deploy waits only on the card's own checks.
const savedSettings = { TF_VAR_IMAGE_VERSION: "1.0", TF_VAR_BUILD_VM_SIZE: "Standard_B4ms" };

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

const azureAccount = { homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant", localAccountId: "local", username: "user@example.com" };
function setAzureLogin(store: ReturnType<typeof createAppContext>) {
  store.update("azure_login_v2", {
    title: "Azure login 2", prerequisiteIds: [], currentBaseCardStatus: "complete", currentStatus: "tenant-confirmed", azureAccount, azureTenantId: "tenant",
  });
}

async function renderHook(store: ReturnType<typeof createAppContext>) {
  let card: ReturnType<typeof usePawImageV2> | undefined;
  function Harness() {
    card = usePawImageV2(store);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const render = async () => {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
    await settle();
  };
  await render();
  return { card: () => card!, rerender: render, unmount: () => act(async () => root.unmount()) };
}

async function renderCard(store: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const render = async () => {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><PawImageV2 appCtx={store} /></ThemeProvider></QueryClientProvider>));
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

describe("PawImageV2", () => {
  let store: ReturnType<typeof createAppContext>;

  beforeEach(() => {
    mocks.latestVersion.mockResolvedValue(null);
    mocks.buildGroups.mockReset().mockResolvedValue([]);
    mocks.reports.mockReset().mockResolvedValue([]);
    mocks.activeRun.mockReset().mockResolvedValue(null);
    mocks.currentStep.mockReset().mockResolvedValue(null);
    mocks.armExists.mockReset().mockResolvedValue(false);
    mocks.terminal.start.mockReset().mockResolvedValue(true);
    mocks.terminal.stop.mockReset();
    mocks.terminal.clear.mockReset();
    Object.assign(mocks.terminal, { status: "idle", stage: null, runnerJoined: false, loggedIn: [], error: null, outcome: null, hasOutput: false, canStop: false });
    mocks.variables.mockReturnValue(variables);
    mocks.access.mockReturnValue({ status: "ready" });
    mocks.armResource.mockReset().mockResolvedValue(null);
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

  it("owns terminal feedback and hides only a completed Azure login", async () => {
    setGithubTarget(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: savedSettings });
    mocks.activeRun.mockResolvedValue({ id: "43", createdAt: Date.now() });
    mocks.currentStep.mockResolvedValue("Install Terraform");
    Object.assign(mocks.terminal, { status: "connected", runnerJoined: true, stage: "azure-login", canStop: true });
    const card = await renderCard(store);
    try {
      await act(async () => card.container.querySelector<HTMLButtonElement>("h3 button")!.click());
      expect(card.container.textContent).toContain("Current step: Install Terraform");
      expect(card.container.textContent).toContain("Azure Login");
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).toBeNull();
      await act(async () => card.container.querySelector<HTMLButtonElement>('[aria-label="End terminal session"]')!.click());
      expect(mocks.terminal.stop).toHaveBeenCalledOnce();

      Object.assign(mocks.terminal, { status: "closed", outcome: "stopped", loggedIn: ["azure"], hasOutput: true, canStop: false });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
      expect(card.container.textContent).not.toContain("The workflow will continue on its own.");

      Object.assign(mocks.terminal, { status: "error", outcome: "failed", error: { kind: "login-failed", cloud: "azure", exitCode: 7 } });
      await card.rerender();
      expect(card.container.textContent).toContain("Azure login failed (exit 7)");
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();

      Object.assign(mocks.terminal, { status: "closed", outcome: "completed", error: null, loggedIn: [] });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
      expect(card.container.textContent).not.toContain("The workflow will continue on its own.");

      Object.assign(mocks.terminal, { loggedIn: ["azure"], error: { kind: "connection-error" } });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();

      Object.assign(mocks.terminal, { error: null });
      await card.rerender();
      expect(card.container.querySelector('[data-testid="remote-terminal"]')).toBeNull();
      expect(card.container.textContent).toContain("Azure sign-in completed. The workflow will continue on its own.");
      expect(card.container.textContent).not.toContain("Deploy succeeded");
      expect(card.container.textContent).not.toContain("open the sign-in link in the terminal below");

      Object.assign(mocks.terminal, { status: "error", outcome: "failed", error: { kind: "api-url-unavailable" }, loggedIn: [], hasOutput: false });
      await card.rerender();
      expect(card.container.textContent).toContain("Core Infra API URL is unavailable.");
    } finally {
      await card.unmount();
    }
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
    mocks.variables.mockReturnValue({ ...variables, values: savedSettings });
    mocks.access.mockReturnValue({ status: "warning" });
    const hook = await renderHook(store);
    expect(hook.card().privateContext.deployAllowed).toBe(false);
    mocks.access.mockReturnValue({ status: "ready" });
    await hook.rerender();
    expect(hook.card().privateContext.deployAllowed).toBe(true);
    await hook.unmount();
  });

  it("blocks the image build and links to paw_gallery when its location differs", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({
      ...variables,
      target,
      values: {
        AZURE_SUBSCRIPTION_ID: "sub",
        TF_VAR_IMAGE_GALLERY_NAME: "paw_gallery",
        TF_VAR_IMAGE_NAME: "PrivilegedWorkstation",
        TF_VAR_PAW_LOCATION: "australiaeast",
        TF_VAR_IMAGE_VERSION: "1.0",
      },
    });
    mocks.armResource.mockImplementation(async (_token: string, path: string) => {
      if (path.includes("/providers/Microsoft.Storage/storageAccounts/")) return { location: "eastus2" };
      return { location: "eastus2" };
    });
    const card = await renderCard(store);
    await vi.waitFor(() => expect(card.container.textContent).toContain("Deploy and Re-deploy are disabled"));
    expect(card.container.textContent).toContain("eastus2");
    expect(card.container.textContent).toContain("australiaeast");
    expect(card.container.textContent).toContain("wait for deletion to finish");
    expect(card.button("Deploy")?.disabled).toBe(true);
    const prerequisites = (rendered: typeof card) => rendered.container.querySelector('[aria-expanded][aria-label$="prerequisites"]');
    expect(prerequisites(card)?.getAttribute("aria-expanded")).toBe("false");
    expect(card.container.querySelector<HTMLAnchorElement>('a[aria-label^="Open paw_gallery resource group"]')?.href)
      .toBe("https://portal.azure.com/#@tenant/resource/subscriptions/sub/resourceGroups/paw_gallery/overview");

    await card.unmount();

    mocks.armResource.mockResolvedValue({ location: "australiaeast" });
    const matching = await renderCard(store);
    await vi.waitFor(() => expect(prerequisites(matching)?.getAttribute("aria-expanded")).toBe("true"));
    expect(matching.container.textContent).not.toContain("Deploy and Re-deploy are disabled");
    expect(matching.button("Deploy")?.disabled).toBe(true);
    await matching.unmount();
  });

  it("holds the Azure access check until the gallery's names are saved to GitHub", async () => {
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, values: { AZURE_SUBSCRIPTION_ID: "sub" } });
    const hook = await renderHook(store);
    expect(mocks.access).toHaveBeenLastCalledWith(expect.objectContaining({ subscriptionId: "" }), expect.anything());
    mocks.variables.mockReturnValue({ ...variables, values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_IMAGE_GALLERY_NAME: "paw_gallery", TF_VAR_IMAGE_NAME: "PrivilegedWorkstation" } });
    await hook.rerender();
    expect(mocks.access).toHaveBeenLastCalledWith(expect.objectContaining({ subscriptionId: "sub" }), expect.anything());
    await hook.unmount();
  });

  it("shows its intro and the force unlock while blocked; force unlocking shows the content but leaves the card blocked", async () => {
    setGallery(store, "ready");
    const card = await renderCard(store);
    expect(card.container.textContent).toContain("Builds the Windows 11 privileged access workstation image");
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
    mocks.variables.mockReturnValue({ ...variables, values: savedSettings });
    mocks.access.mockReturnValue({ status: "warning", missingRoles: "Missing Microsoft.Compute/galleries/images/versions/write", retry: vi.fn() });
    const card = await renderCard(store);
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => setGallery(store, "complete"));
    await settle();
    expect(card.container.textContent).toContain("Builds the Windows 11 privileged access workstation image");
    expect(card.container.textContent).toContain("Resources");
    expect(card.container.textContent).toContain("Missing Microsoft.Compute/galleries/images/versions/write");
    expect(card.button("Deploy")!.disabled).toBe(true);

    mocks.access.mockReturnValue({ status: "ready" });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);
    await card.unmount();
  });

  it("waits in configure while a setting isn't saved to GitHub, with no Deploy from there", async () => {
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, values: { TF_VAR_IMAGE_VERSION: "1.0" } });
    const hook = await renderHook(store);
    expect(hook.card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Set Build VM size" });
    expect(store.getSnapshot().cards.paw_image_v2).toMatchObject({ currentStatus: "configure" });
    expect(hook.card().privateContext.deployAllowed).toBe(false);

    mocks.variables.mockReturnValue({ ...variables, values: savedSettings });
    await hook.rerender();
    expect(store.getSnapshot().cards.paw_image_v2).toMatchObject({ currentStatus: "ready" });
    expect(hook.card().privateContext.deployAllowed).toBe(true);
    await hook.unmount();
  });

  it("opens Prerequisites while a setting isn't saved to GitHub, and keeps it closed once both are", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    const toggle = (card: Awaited<ReturnType<typeof renderCard>>) => card.container.querySelector('[aria-expanded][aria-label$="prerequisites"]')!.getAttribute("aria-expanded");
    mocks.variables.mockReturnValue({ ...variables, values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_IMAGE_VERSION: "1.0" } });
    const unsaved = await renderCard(store);
    expect(toggle(unsaved)).toBe("true");
    await unsaved.unmount();

    mocks.variables.mockReturnValue({ ...variables, values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_IMAGE_VERSION: "1.0", TF_VAR_BUILD_VM_SIZE: "Standard_B4ms" } });
    const saved = await renderCard(store);
    expect(toggle(saved)).toBe("false");
    await saved.unmount();
  });

  it("names the image version the last build published, and the next build's before there is one", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_IMAGE_GALLERY_NAME: "paw_gallery", TF_VAR_IMAGE_NAME: "PrivilegedWorkstation" } });
    const card = await renderCard(store);
    await vi.waitFor(() => expect(card.container.textContent).toContain("PrivilegedWorkstation/1.0.<build timestamp>"));

    mocks.latestVersion.mockResolvedValue("1.0.1764633600");
    await card.unmount();
    const rendered = await renderCard(store);
    await vi.waitFor(() => expect(rendered.container.textContent).toContain("PrivilegedWorkstation/1.0.1764633600"));
    expect(mocks.latestVersion).toHaveBeenCalledWith(expect.objectContaining({ homeAccountId: "home" }), "sub", "paw_gallery", "PrivilegedWorkstation", "tenant");
    await rendered.unmount();
  });

  it("lists the PAW region's VM sizes for the build VM in the Prerequisites table, Standard_D2as_v6 until another is picked", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: "australiaeast" } });
    mocks.vmSizes.mockResolvedValue([
      { name: "Standard_D2_v4", vCpus: 2, memoryGb: 8 },
      { name: "Standard_D2as_v6", vCpus: 2, memoryGb: 8 },
      { name: "Standard_D4s_v5", vCpus: 4, memoryGb: 16 },
    ]);
    const card = await renderCard(store);
    const input = () => card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_BUILD_VM_SIZE")!;
    await vi.waitFor(() => expect(input().value).toBe("D2as_v6 · 2 vCPU, 8 GiB"));
    expect(mocks.vmSizes).toHaveBeenCalledWith(expect.objectContaining({ homeAccountId: "home" }), "sub", "australiaeast", "tenant");

    const options = () => [...document.querySelectorAll('[role="option"]')].map((option) => option.textContent);
    await act(async () => {
      input().focus();
      input().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
    expect(options()).toEqual([
      "D2_v4 · 2 vCPU, 8 GiB (Standard_D2_v4)",
      "D2as_v6 · 2 vCPU, 8 GiB (Standard_D2as_v6)",
      "D4s_v5 · 4 vCPU, 16 GiB (Standard_D4s_v5)",
    ]);

    // Typing filters the list by name or size, e.g. "D4s".
    await act(async () => {
      input().focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), "D4s");
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(options()).toEqual(["D4s_v5 · 4 vCPU, 16 GiB (Standard_D4s_v5)"]);
    await card.unmount();
  });

  it("warns about build groups left in Azure, but not while a build is running", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: { AZURE_SUBSCRIPTION_ID: "sub", ...savedSettings } });
    mocks.buildGroups.mockResolvedValue([{ id: "/subscriptions/sub/resourceGroups/pkr-paw-image-7-1", name: "pkr-paw-image-7-1" }]);
    const card = await renderCard(store);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[aria-label^="Open pkr-paw-image-7-1 in the Azure portal"]');
    await vi.waitFor(() => expect(link()?.href).toContain("/resourceGroups/pkr-paw-image-7-1"));
    expect(mocks.buildGroups).toHaveBeenCalledWith("arm-token", "sub");

    // Deleted in Azure since: Refresh clears it.
    mocks.buildGroups.mockResolvedValue([]);
    await card.refresh();
    await vi.waitFor(() => expect(link()).toBeNull());
    await card.unmount();

    mocks.buildGroups.mockClear();
    mocks.activeRun.mockResolvedValue({ id: "8", createdAt: Date.now() });
    const building = await renderCard(store);
    await building.refresh();
    expect(building.container.textContent).toContain("Building image...");
    expect(mocks.buildGroups).not.toHaveBeenCalled();
    await building.unmount();
  });

  it("lists the default region's VM sizes until PAW image gallery 2 saves the PAW location", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: { AZURE_SUBSCRIPTION_ID: "sub" } });
    mocks.vmSizes.mockResolvedValue([{ name: "Standard_D4as_v6", vCpus: 4, memoryGb: 16 }]);
    const card = await renderCard(store);
    await vi.waitFor(() => expect(card.container.querySelector('input[role="combobox"]#variable-TF_VAR_BUILD_VM_SIZE')).not.toBeNull());
    expect(mocks.vmSizes).toHaveBeenCalledWith(expect.objectContaining({ homeAccountId: "home" }), "sub", "australiaeast", "tenant");
    // The portal's size picker for the same subscription and region, filtered like the list.
    const picker = card.container.querySelector<HTMLAnchorElement>('a[aria-label="Compare prices and availability in Azure (opens in new tab)"]')!;
    expect(picker.href).toContain("/#@tenant/view/Microsoft_Azure_Compute/SpecPickerV3.ReactView/regionId/australiaeast/subscriptionId/sub/");
    expect(decodeURIComponent(picker.href)).toContain('"securityType":"TrustedLaunch","architecture":"x64"');
    await card.unmount();
  });

  it("saves the picked build VM size from the Prerequisites table; Deploy waits for it and doesn't save it again", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    const api = { createVariable: vi.fn(async () => {}), updateVariable: vi.fn(async () => {}), deleteVariable: vi.fn(async () => {}) };
    const values = { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: "australiaeast", TF_VAR_IMAGE_VERSION: "1.0" };
    mocks.variables.mockReturnValue({ ...variables, api, target, values });
    mocks.vmSizes.mockResolvedValue([{ name: "Standard_B4as_v2", vCpus: 4, memoryGb: 16 }, { name: "Standard_D4s_v5", vCpus: 4, memoryGb: 16 }]);
    const card = await renderCard(store);
    // The list has loaded once the row is a combobox.
    await vi.waitFor(() => expect(card.container.querySelector('input[role="combobox"]#variable-TF_VAR_BUILD_VM_SIZE')).not.toBeNull());
    expect(card.button("Deploy")!.disabled).toBe(true);
    expect(card.container.textContent).toContain("Save the Prerequisites to GitHub before deploying.");

    const input = card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_BUILD_VM_SIZE")!;
    await act(async () => {
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "D4s");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => document.querySelector<HTMLElement>('[role="option"]')!.click());
    await act(async () => card.button("Save")!.click());
    expect(api.createVariable).toHaveBeenCalledWith(target.account, "repo", "TF_VAR_BUILD_VM_SIZE", "Standard_D4s_v5", "prod");

    // GitHub now has it, so Deploy runs without saving the setting itself.
    api.createVariable.mockClear();
    mocks.variables.mockReturnValue({ ...variables, api, target, values: { ...values, TF_VAR_BUILD_VM_SIZE: "Standard_D4s_v5" } });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);
    await act(async () => card.button("Deploy")!.click());
    expect(api.createVariable).not.toHaveBeenCalledWith(expect.anything(), "repo", "TF_VAR_BUILD_VM_SIZE", expect.anything(), "prod");
    expect(mocks.terminal.start).toHaveBeenCalled();
    await card.unmount();
  });

  it("falls back to typing the build VM size when the list can't load", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: "australiaeast" } });
    mocks.vmSizes.mockRejectedValue(new Error("403 Forbidden"));
    const card = await renderCard(store);
    await vi.waitFor(() => expect(card.container.textContent).toContain("Couldn't load the VM size list"));
    expect(card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_BUILD_VM_SIZE")?.value).toBe("Standard_D2as_v6");
    // The hint stays beside the error, so the sizes can still be looked up.
    expect(card.container.querySelector('a[aria-label="Compare prices and availability in Azure (opens in new tab)"]')).not.toBeNull();
    await card.unmount();
  });

  it("keeps a setting cleared and saved empty, rather than filling its default back in", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    const api = { createVariable: vi.fn(async () => {}), updateVariable: vi.fn(async () => {}), deleteVariable: vi.fn(async () => {}) };
    const values = { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: "australiaeast", ...savedSettings };
    mocks.variables.mockReturnValue({ ...variables, api, target, values });
    mocks.vmSizes.mockRejectedValue(new Error("403 Forbidden")); // Typed, so the row has its Clear button.
    const card = await renderCard(store);
    const input = () => card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_BUILD_VM_SIZE")!;
    await vi.waitFor(() => expect(input().value).toBe("Standard_B4ms"));

    await act(async () => card.container.querySelector<HTMLButtonElement>('button[aria-label="Clear Build VM size"]')!.click());
    await act(async () => card.button("Save")!.click());
    expect(api.deleteVariable).toHaveBeenCalledWith(target.account, "repo", "TF_VAR_BUILD_VM_SIZE", "prod");

    // GitHub no longer has it: the row stays empty, and the card waits for it again.
    const { TF_VAR_BUILD_VM_SIZE: _removed, ...remaining } = values;
    void _removed;
    mocks.variables.mockReturnValue({ ...variables, api, target, values: remaining });
    await card.rerender();
    expect(input().value).toBe("");
    expect(card.button("Deploy")!.disabled).toBe(true);
    await card.unmount();
  });

  it("refreshes variables, Azure resources, and deployment from a single ribbon button", async () => {
    setGithubTarget(store);
    setGallery(store, "complete");
    setAzureLogin(store);
    const onRefresh = vi.fn();
    mocks.variables.mockReturnValue({ ...variables, onRefresh, target, values: { ...savedSettings, AZURE_SUBSCRIPTION_ID: "sub" } });
    const card = await renderCard(store);
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
    const refreshButtons = card.container.querySelectorAll<HTMLButtonElement>('button[aria-label="Refresh"]');
    expect(refreshButtons).toHaveLength(1);
    expect(refreshButtons[0].closest('[role="region"]')).toBeNull();
    const lookups = mocks.armExists.mock.calls.length;
    expect(lookups).toBeGreaterThan(0);
    expect(mocks.reports).toHaveBeenCalledTimes(1);
    await card.refresh();
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(mocks.armExists).toHaveBeenCalledTimes(lookups * 2);
    expect(mocks.reports).toHaveBeenCalledTimes(2);
    expect(mocks.terminal.clear).toHaveBeenCalledTimes(1);
    await card.unmount();
  });

  it("links its ribbon action to the deploy workflow, then to the last deploy run, or the current one while deploying", async () => {
    setGithubTarget(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: savedSettings });
    const card = await renderCard(store);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[href*="/actions/"]')?.href;
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");

    mocks.reports.mockResolvedValue([deployed]);
    await card.refresh();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/42");

    // A run started in GitHub Actions.
    mocks.activeRun.mockResolvedValue({ id: "43", createdAt: Date.now() });
    await card.refresh();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/43");
    await card.unmount();
  });

  describe("deploy", () => {
    const failed = { stage: { stage: "buildImage", deployStatus: "failed", deployRunId: "42" }, createdAt: 2 };
    const deployedAt = (createdAt: number) => ({ ...deployed, createdAt });
    const account = expect.objectContaining({ login: "example" });
    // The latest report alone, then the earlier ones the card looks back through.
    const reportHistory = (latest: object, earlier: object[]) =>
      mocks.reports.mockImplementation(async (_token, _account, _repo, _env, perPage) => (perPage === 1 ? [latest] : earlier));

    async function renderDeploy() {
      let card: ReturnType<typeof usePawImageV2> | undefined;
      function Harness() {
        card = usePawImageV2(store);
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
      setGithubTarget(store);
      setAzureLogin(store);
      setGallery(store, "complete");
      mocks.variables.mockReturnValue({ ...mocks.variables(), values: { ...savedSettings, AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_IMAGE_GALLERY_NAME: "paw_gallery" } });
      mocks.terminal.start.mockImplementation(async (_isCurrent, onDispatched) => {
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
      expect(mocks.reports).toHaveBeenCalledWith("token", account, "repo", "prod", 1, 1);
      expect(mocks.terminalInput).toHaveBeenLastCalledWith(expect.objectContaining({
        workflowId: "deployPrivAvd.yml", dir: "buildImage", githubSession: expect.objectContaining({ mode: "direct" }), getAzureToken: expect.any(Function),
      }));
      await card.unmount();
    });

    it("reads nothing until GitHub Login 2 signs in", async () => {
      store.update("github_login_v2", { title: "GitHub Login 2", currentBaseCardStatus: "ready", currentStatus: "signed-out", githubAccount: undefined, githubToken: undefined });
      const card = await renderDeploy();
      await settle();
      expect(mocks.reports).not.toHaveBeenCalled();
      expect(mocks.activeRun).not.toHaveBeenCalled();
      await card.unmount();
    });

    it("reads the deploy result again on refresh, e.g. after a run started in GitHub Actions", async () => {
      const card = await renderDeploy();
      await settle();
      expect(card.base()).toMatchObject({ lifecycle: "ready", done: false });
      mocks.reports.mockResolvedValue([deployed]);
      await card.refresh();
      expect(mocks.reports).toHaveBeenCalledTimes(2);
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
      mocks.armExists.mockResolvedValue(true);
      mocks.reports.mockImplementation(async (_token, _account, _repo, _env, perPage, page) =>
        (perPage === 1 ? [failed] : page === 1 ? Array(100).fill(failed) : [failed, deployed]));
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base().done).toBe(true));
      expect(mocks.reports).toHaveBeenLastCalledWith("token", account, "repo", "prod", 100, 2);
      await card.unmount();
    });

    it("doesn't look back after a success", async () => {
      mocks.reports.mockResolvedValue([deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base().done).toBe(true));
      expect(mocks.reports).toHaveBeenCalledOnce();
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
      mocks.reports.mockResolvedValue([deployedAt(Date.now() + 1)]);
      await waitAMinute();
      expect(card.deployment()).toMatchObject({ deploying: false, runningRunId: null, done: true, error: null });

      mocks.reports.mockClear();
      await waitAMinute();
      expect(mocks.reports).not.toHaveBeenCalled();
      await card.unmount();
    });

    it("picks up a run started before the page loaded, until its report comes in", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(2_000);
      mocks.activeRun.mockResolvedValue({ id: "51", createdAt: 1_000 });
      mocks.reports.mockResolvedValue([deployedAt(500)]); // The deploy before it.
      const card = await renderDeploy();
      await act(async () => vi.advanceTimersByTimeAsync(10));
      expect(mocks.activeRun).toHaveBeenCalledWith("token", account, "repo", "deployPrivAvd.yml", "Priv Run PrivAVD/build.ps1 @ prod");
      expect(mocks.terminalInput).toHaveBeenLastCalledWith(expect.objectContaining({ activeRunId: "51" }));
      expect(card.deployment()).toMatchObject({ deploying: true, runningRunId: "51" });
      expect(card.base().lifecycle).toBe("action");

      mocks.reports.mockResolvedValue([deployedAt(3_000)]);
      await waitAMinute();
      expect(card.deployment()).toMatchObject({ deploying: false, runningRunId: null, done: true });
      await card.unmount();
    });

    it("follows the step a running deploy is on, and drops it once the deploy ends", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(2_000);
      mocks.activeRun.mockResolvedValue({ id: "51", createdAt: 1_000 });
      mocks.currentStep.mockResolvedValue("Install Terraform");
      const card = await renderDeploy();
      await act(async () => vi.advanceTimersByTimeAsync(10));
      expect(mocks.currentStep).toHaveBeenCalledWith("token", account, "repo", "51");
      expect(card.deployment()?.currentStep).toBe("Install Terraform");
      mocks.currentStep.mockResolvedValue("Run the stage script");
      await act(async () => vi.advanceTimersByTimeAsync(10_000));
      expect(card.deployment()?.currentStep).toBe("Run the stage script");
      mocks.currentStep.mockRejectedValue(new Error("offline"));
      await act(async () => vi.advanceTimersByTimeAsync(10_000));
      expect(card.deployment()?.currentStep).toBeNull();

      mocks.currentStep.mockResolvedValue("Record the deployment");
      mocks.reports.mockResolvedValue([deployedAt(3_000)]);
      await waitAMinute();
      expect(card.deployment()).toMatchObject({ deploying: false, currentStep: null });
      await card.unmount();
    });

    it("finds a run started elsewhere on refresh, and drops one that ended without a report", async () => {
      const card = await renderDeploy();
      await settle();
      mocks.activeRun.mockResolvedValue({ id: "51", createdAt: Date.now() });
      await card.refresh();
      expect(card.deployment()).toMatchObject({ deploying: true, runningRunId: "51" });
      mocks.activeRun.mockResolvedValue(null);
      await card.refresh();
      expect(card.deployment().deploying).toBe(false);
      expect(card.base().lifecycle).toBe("ready");
      await card.unmount();
    });

    it("still shows the last deploy when running ones can't be read", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      mocks.activeRun.mockRejectedValue(new Error("403"));
      mocks.reports.mockResolvedValue([deployed]);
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

      const repository = store.getSnapshot().cards.repo_v2!.githubRepository!;
      await act(async () => store.update("repo_v2", {
        title: "Repository & environment 2", currentBaseCardStatus: "complete", currentStatus: "complete",
        githubRepository: { ...repository, environment: { ...repository.environment, id: 4, name: "test" } },
      }));
      await act(async () => vi.advanceTimersByTimeAsync(10));
      expect(mocks.reports).toHaveBeenLastCalledWith("token", account, "repo", "test", 1, 1);
      expect(card.deployment().deploying).toBe(false);
      mocks.reports.mockClear();
      await waitAMinute();
      expect(mocks.reports).not.toHaveBeenCalled();

      await card.deploy();
      await card.unmount();
      await waitAMinute();
      expect(mocks.reports).not.toHaveBeenCalled();
    });

    it("counts a failed deploy after an earlier success as done while everything it creates is in Azure", async () => {
      mocks.armExists.mockResolvedValue(true);
      reportHistory(failed, [failed, deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base()).toMatchObject({ lifecycle: "complete", done: true, summary: "Deployed · last deploy failed" }));
      expect(card.deployment().report).toEqual(failed.stage);
      expect(mocks.armExists).toHaveBeenCalledWith("arm-token", "/subscriptions/sub/resourceGroups/paw_gallery?api-version=2021-04-01");
      await card.unmount();
    });

    it("says the last deploy was cancelled when it was", async () => {
      mocks.armExists.mockResolvedValue(true);
      reportHistory({ ...failed, stage: { ...failed.stage, deployStatus: "cancelled" } }, [deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(card.base()).toMatchObject({ done: true, summary: "Deployed · last deploy cancelled" }));
      await card.unmount();
    });

    it("keeps the failure while something it creates is missing from Azure", async () => {
      reportHistory(failed, [deployed]);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(mocks.armExists).toHaveBeenCalled());
      await vi.waitFor(() => expect(card.base()).toMatchObject({ lifecycle: "ready", done: false, summary: "Last deploy failed" }));
      await card.unmount();
    });

    it("checks Azure even without an earlier success, then keeps the failure", async () => {
      mocks.armExists.mockResolvedValue(true);
      reportHistory(failed, []);
      const card = await renderDeploy();
      await vi.waitFor(() => expect(mocks.armExists).toHaveBeenCalled());
      await vi.waitFor(() => expect(card.base()).toMatchObject({ lifecycle: "ready", done: false, summary: "Last deploy failed" }));
      await card.unmount();
    });

    it("waits while still looking for an earlier success", async () => {
      mocks.armExists.mockResolvedValue(true);
      mocks.reports.mockImplementation((_token, _account, _repo, _env, perPage) => (perPage === 1 ? Promise.resolve([failed]) : new Promise(() => {})));
      const card = await renderDeploy();
      await vi.waitFor(() => expect(mocks.armExists).toHaveBeenCalled());
      await settle();
      expect(card.base()).toMatchObject({ lifecycle: "loading", done: false });
      await card.unmount();
    });
  });
});

// Winget-Repo was removed; nothing uses this account.
// Must match upload-packages.ps1, or the card lists a storage account the build never made.
// describe("packageStorageAccountName", () => {
//   it("hashes the subscription and gallery group the way upload-packages.ps1 does", async () => {
//     expect(await packageStorageAccountName("00000000-0000-0000-0000-000000000001", "paw_gallery")).toBe("pawpkg6c7f7853a500a44d0c");
//   });
// });
