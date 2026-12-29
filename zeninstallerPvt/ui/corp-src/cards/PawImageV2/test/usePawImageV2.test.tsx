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
import PawImageV2 from "../PawImageV2";
import { PRIVAVD_IMAGE_DESCRIPTION /* , packageStorageAccountName */ } from "../config";
import { avdGalleryCardId, cardId } from "../stateMachine";
import { usePawImageV2 } from "../usePawImageV2";

const mocks = vi.hoisted(() => ({
  deployment: vi.fn(),
  variables: vi.fn(),
  access: vi.fn(),
  vmSizes: vi.fn(),
  latestVersion: vi.fn(),
  armResource: vi.fn(),
  refetchResources: vi.fn(),
}));
vi.mock("../../../api/azureArm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/azureArm")>()),
  getArmResource: mocks.armResource,
}));
vi.mock("../../../auth/msal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../auth/msal")>()),
  getToken: vi.fn(async () => "arm-token"),
}));
vi.mock("../azure", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../azure")>()),
  listTrustedLaunchVmSizes: mocks.vmSizes,
  getLatestGalleryImageVersion: mocks.latestVersion,
}));
vi.mock("../../../hooks/util/usePrivAvdDeployV2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../hooks/util/usePrivAvdDeployV2")>()),
  usePrivAvdDeployV2: mocks.deployment,
  // Nothing is found in Azure; the gallery test covers the lookup.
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
  const render = () => act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  await render();
  return { card: () => card!, rerender: render, unmount: () => act(async () => root.unmount()) };
}

async function renderCard(store: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const render = () => act(async () => root.render(
    <QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><PawImageV2 appCtx={store} /></ThemeProvider></QueryClientProvider>,
  ));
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
    mocks.latestVersion.mockResolvedValue(null);
    mocks.deployment.mockReturnValue(deployment());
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
    const prerequisites = () => card.container.querySelector('[aria-expanded][aria-label$="prerequisites"]');
    expect(prerequisites()?.getAttribute("aria-expanded")).toBe("false");
    expect(card.container.querySelector<HTMLAnchorElement>('a[aria-label^="Open paw_gallery resource group"]')?.href)
      .toBe("https://portal.azure.com/#@tenant/resource/subscriptions/sub/resourceGroups/paw_gallery/overview");

    mocks.armResource.mockResolvedValue({ location: "australiaeast" });
    await act(async () => card.button("Recheck")!.click());
    await vi.waitFor(() => expect(card.container.textContent).not.toContain("Deploy and Re-deploy are disabled"));
    expect(prerequisites()?.getAttribute("aria-expanded")).toBe("true");
    expect(card.button("Deploy")?.disabled).toBe(true);
    await card.unmount();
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
    mocks.variables.mockReturnValue({ ...variables, values: savedSettings });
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

  it("waits in configure while a setting isn't saved to GitHub, with no Deploy from there", async () => {
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, values: { TF_VAR_IMAGE_VERSION: "1.0" } });
    const hook = await renderHook(store);
    expect(hook.card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Set TF_VAR_BUILD_VM_SIZE" });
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

  it("lists the PAW region's VM sizes for the build VM in the Prerequisites table, Standard_D4as_v6 until another is picked", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: "australiaeast" } });
    mocks.vmSizes.mockResolvedValue([{ name: "Standard_D4as_v6", vCpus: 4, memoryGb: 16 }, { name: "Standard_D4s_v5", vCpus: 4, memoryGb: 16 }]);
    const card = await renderCard(store);
    const input = () => card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_BUILD_VM_SIZE")!;
    await vi.waitFor(() => expect(input().value).toBe("D4as_v6 · 4 vCPU, 16 GiB"));
    expect(mocks.vmSizes).toHaveBeenCalledWith(expect.objectContaining({ homeAccountId: "home" }), "sub", "australiaeast", "tenant");

    // Typing filters the list by name or size, e.g. "D4s".
    await act(async () => {
      input().focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), "D4s");
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
    const shown = [...document.querySelectorAll('[role="option"]')].map((option) => option.textContent);
    expect(shown).toEqual(["D4s_v5 · 4 vCPU, 16 GiB (Standard_D4s_v5)"]);
    await card.unmount();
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
    const picker = card.container.querySelector<HTMLAnchorElement>('a[aria-label="Available SKUs can be found here (opens in new tab)"]')!;
    expect(picker.href).toContain("/#@tenant/view/Microsoft_Azure_Compute/SpecPickerV3.ReactView/regionId/australiaeast/subscriptionId/sub/");
    expect(decodeURIComponent(picker.href)).toContain('"securityType":"TrustedLaunch","architecture":"x64"');
    await card.unmount();
  });

  it("saves the picked build VM size from the Prerequisites table; Deploy waits for it and doesn't save it again", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setGallery(store, "complete");
    const api = { createVariable: vi.fn(async () => {}), updateVariable: vi.fn(async () => {}), deleteVariable: vi.fn(async () => {}) };
    const deploy = vi.fn();
    mocks.deployment.mockReturnValue(deployment({ deploy }));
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
    expect(deploy).toHaveBeenCalled();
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
    expect(card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_BUILD_VM_SIZE")?.value).toBe("Standard_D4as_v6");
    // The hint stays beside the error, so the sizes can still be looked up.
    expect(card.container.querySelector('a[aria-label="Available SKUs can be found here (opens in new tab)"]')).not.toBeNull();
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

    await act(async () => card.container.querySelector<HTMLButtonElement>('button[aria-label="Clear TF_VAR_BUILD_VM_SIZE"]')!.click());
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
    const clear = vi.fn();
    const refresh = vi.fn(async () => {});
    const onRefresh = vi.fn();
    mocks.refetchResources.mockClear();
    mocks.deployment.mockReturnValue(deployment({ terminal: { clear }, refresh }));
    mocks.variables.mockReturnValue({ ...variables, onRefresh, target, values: savedSettings });
    const card = await renderCard(store);
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
    const refreshButtons = card.container.querySelectorAll<HTMLButtonElement>('button[aria-label="Refresh"]');
    expect(refreshButtons).toHaveLength(1);
    const refreshButton = refreshButtons[0];
    expect(refreshButton.closest('[role="region"]')).toBeNull();
    await act(async () => refreshButton.click());
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(mocks.refetchResources).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    await card.unmount();
  });

  it("links its ribbon action to the deploy workflow, then to the last deploy run, or the current one while deploying", async () => {
    setGallery(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: savedSettings });
    const card = await renderCard(store);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[href*="/actions/"]')?.href;
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
    expect(link()).toBe("https://github.com/example/repo/actions/workflows/deployPrivAvd.yml");

    mocks.deployment.mockReturnValue(deployment({ report: { stage: "image", status: "success", deployRunId: "42" } }));
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/42");

    mocks.deployment.mockReturnValue(deployment({ report: { stage: "image", status: "success", deployRunId: "42" }, deploying: true, runningRunId: "43" }));
    await card.rerender();
    expect(link()).toBe("https://github.com/example/repo/actions/runs/43");
    await card.unmount();
  });
});

// Winget-Repo was removed; nothing uses this account.
// Must match upload-packages.ps1, or the card lists a storage account the build never made.
// describe("packageStorageAccountName", () => {
//   it("hashes the subscription and gallery group the way upload-packages.ps1 does", async () => {
//     expect(await packageStorageAccountName("00000000-0000-0000-0000-000000000001", "paw_gallery")).toBe("pawpkg6c7f7853a500a44d0c");
//   });
// });
