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
import PawDeployV2 from "../PawDeployV2";
import { pawImageCardId } from "../stateMachine";
import { usePawDeployV2 } from "../usePawDeployV2";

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
  tenantCountry: vi.fn(),
}));
// The deploy itself runs for real, over fake GitHub, Azure and terminal calls.
vi.mock("../../../components/RemoteTerminal/useRemoteTerminal", () => ({ useRemoteTerminal: (input: unknown) => { mocks.terminalInput(input); return mocks.terminal; } }));
vi.mock("../api", async (importOriginal) => ({ ...(await importOriginal<typeof import("../api")>()), fetchDeployReports: mocks.reports, fetchActiveRun: mocks.activeRun, fetchCurrentStep: mocks.currentStep }));
vi.mock("../azure", async (importOriginal) => ({ ...(await importOriginal<typeof import("../azure")>()), listTrustedLaunchVmSizes: mocks.vmSizes, getTenantCountry: mocks.tenantCountry }));
vi.mock("../../../api/azureArm", async (importOriginal) => ({ ...(await importOriginal<typeof import("../../../api/azureArm")>()), armExists: mocks.armExists }));
vi.mock("../../../auth/msal", async (importOriginal) => ({ ...(await importOriginal<typeof import("../../../auth/msal")>()), getToken: vi.fn(async () => "arm-token") }));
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
const deployed = { stage: { stage: "deployPaw", deployStatus: "success", deployRunId: "42" }, createdAt: 1 };
const target = {
  account: { id: 1, login: "example", type: "User", htmlUrl: "https://github.com/example" },
  repository: { id: 2, name: "repo", htmlUrl: "https://github.com/example/repo" },
  environment: { id: 3, name: "prod", settingsUrl: "https://github.com/example/repo/settings/environments/3" },
};
const savedSettings = { TF_VAR_VM_SIZE: "Standard_D4s_v4", TF_VAR_SESSION_IDLE_MINUTES: "60", TF_VAR_SESSION_DISCONNECTED_MINUTES: "5" };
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

const azureAccount = { homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant", localAccountId: "local", username: "user@example.com" };
function setAzureLogin(store: ReturnType<typeof createAppContext>) {
  store.update("azure_login_v2", {
    title: "Azure login 2", prerequisiteIds: [], currentBaseCardStatus: "complete", currentStatus: "tenant-confirmed", azureAccount, azureTenantId: "tenant",
  });
}

async function renderCard(store: ReturnType<typeof createAppContext>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const client = new QueryClient();
  const render = async () => {
    await act(async () => root.render(<QueryClientProvider client={client}><ThemeProvider theme={theme}><PawDeployV2 appCtx={store} /></ThemeProvider></QueryClientProvider>));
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

describe("PawDeployV2", () => {
  let store: ReturnType<typeof createAppContext>;

  beforeEach(() => {
    mocks.reports.mockReset().mockResolvedValue([]);
    mocks.activeRun.mockReset().mockResolvedValue(null);
    mocks.currentStep.mockReset().mockResolvedValue(null);
    mocks.armExists.mockReset().mockResolvedValue(false);
    mocks.terminal.start.mockReset().mockResolvedValue(true);
    mocks.terminal.stop.mockReset();
    mocks.terminal.clear.mockReset();
    Object.assign(mocks.terminal, { status: "idle", stage: null, runnerJoined: false, loggedIn: [], error: null, outcome: null, hasOutput: false, canStop: false });
    mocks.vmSizes.mockReset().mockResolvedValue([]);
    mocks.tenantCountry.mockReset().mockResolvedValue("TW");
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

  it("owns terminal feedback and hides only a completed Azure login", async () => {
    setGithubTarget(store);
    setImage(store, "complete");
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

  it("keeps deployment gated through prerequisite, force-unlock, and Azure-access states", async () => {
    setGithubTarget(store);
    setImage(store, "ready");
    mocks.access.mockReturnValue({ status: "warning", missingRoles: "Missing Microsoft.DesktopVirtualization/hostPools/write", retry: vi.fn() });
    const card = await renderCard(store);
    expect(card.container.textContent).toContain("Deploys the Azure Virtual Desktop host pool and session host");
    expect(card.container.textContent).not.toContain("Resources");

    await act(async () => card.button("click here to force unlock this card.")!.click());
    expect(card.container.textContent).toContain("This card is force-unlocked");
    expect(card.container.textContent).toContain("Resources");
    expect(store.getSnapshot().cards.paw_deploy_v2).toMatchObject({ currentBaseCardStatus: "blocked" });

    await act(async () => setImage(store, "complete"));
    await settle();
    expect(card.container.textContent).toContain("Resources");
    expect(card.container.textContent).toContain("Missing Microsoft.DesktopVirtualization/hostPools/write");
    expect(card.button("Deploy")!.disabled).toBe(true);

    mocks.access.mockReturnValue({ status: "ready" });
    mocks.variables.mockReturnValue({ ...variables, values: savedSettings });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);

    mocks.reports.mockResolvedValue([deployed]);
    await card.refresh();
    expect(store.getSnapshot().cards.paw_deploy_v2).toMatchObject({ currentBaseCardStatus: "complete", currentStatus: "complete" });
    await card.unmount();
  });

  it("refreshes variables, Azure resources, and deployment from a single ribbon button", async () => {
    setGithubTarget(store);
    setImage(store, "complete");
    const onRefresh = vi.fn();
    setAzureLogin(store);
    mocks.variables.mockReturnValue({ ...variables, values: { AZURE_SUBSCRIPTION_ID: "sub" }, target, onRefresh });
    const card = await renderCard(store);
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button[aria-expanded="false"]')?.click());
    await act(async () => card.container.querySelector<HTMLButtonElement>('button[aria-label="View results"]')!.click());

    const buttons = card.container.querySelectorAll<HTMLButtonElement>('button[aria-label="Refresh"]');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].closest('[role="region"]')).toBeNull();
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
    setImage(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target });
    const card = await renderCard(store);
    const link = () => card.container.querySelector<HTMLAnchorElement>('a[href*="/actions/"]')?.href;
    expect(link()).toBeUndefined();
    await act(async () => card.container.querySelector<HTMLButtonElement>('h3 button')!.click());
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

  it("fills in the default settings and saves them with the picked session host size before Deploy", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setImage(store, "complete");
    const api = { createVariable: vi.fn(async () => {}), updateVariable: vi.fn(async () => {}), deleteVariable: vi.fn(async () => {}) };
    const values = { AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_PAW_LOCATION: "eastasia" };
    mocks.variables.mockReturnValue({ ...variables, api, target, values });
    mocks.vmSizes.mockResolvedValue([{ name: "Standard_D2as_v6", vCpus: 2, memoryGb: 8 }, { name: "Standard_D4s_v4", vCpus: 4, memoryGb: 16 }]);
    const card = await renderCard(store);
    const input = () => card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_VM_SIZE")!;
    await vi.waitFor(() => expect(input().value).toBe("D4s_v4 · 4 vCPU, 16 GiB"));
    expect(mocks.vmSizes).toHaveBeenCalledWith(expect.objectContaining({ homeAccountId: "home" }), "sub", "eastasia", "tenant");
    expect(card.container.textContent).toContain("Save the Prerequisites to GitHub before deploying.");
    expect(card.button("Deploy")!.disabled).toBe(true);

    await act(async () => {
      input().focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), "D2as");
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => document.querySelector<HTMLElement>('[role="option"]')!.click());
    await act(async () => card.button("Save")!.click());
    expect(api.createVariable).toHaveBeenCalledWith(target.account, "repo", "TF_VAR_VM_SIZE", "Standard_D2as_v6", "prod");
    expect(api.createVariable).toHaveBeenCalledWith(target.account, "repo", "TF_VAR_SESSION_IDLE_MINUTES", "60", "prod");
    expect(api.createVariable).toHaveBeenCalledWith(target.account, "repo", "TF_VAR_SESSION_DISCONNECTED_MINUTES", "5", "prod");

    // GitHub now has it, so Deploy runs without putting the default back.
    api.createVariable.mockClear();
    mocks.variables.mockReturnValue({ ...variables, api, target, values: { ...values, ...savedSettings, TF_VAR_VM_SIZE: "Standard_D2as_v6" } });
    await card.rerender();
    expect(card.button("Deploy")!.disabled).toBe(false);
    await act(async () => card.button("Deploy")!.click());
    expect([...api.createVariable.mock.calls, ...api.updateVariable.mock.calls].flat()).not.toContain("TF_VAR_VM_SIZE");
    // Worked out from the tenant's country, saved without asking, and shown in Results.
    expect(api.createVariable).toHaveBeenCalledWith(target.account, "repo", "TF_VAR_TIMEZONE", "Taipei Standard Time", "prod");
    expect(card.container.querySelector("#paw-deploy-v2-results #variable-TF_VAR_TIMEZONE")).not.toBeNull();
    expect(card.container.textContent).not.toContain("Time zone");
    expect(mocks.terminal.start).toHaveBeenCalled();
    await card.unmount();
  });

  it("keeps a saved time zone, and works one out when the tenant's country can't be read", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setImage(store, "complete");
    mocks.tenantCountry.mockRejectedValue(new Error("403 Forbidden"));
    const api = { createVariable: vi.fn<(...saved: unknown[]) => Promise<void>>(async () => {}), updateVariable: vi.fn(async () => {}), deleteVariable: vi.fn(async () => {}) };
    const saves = () => api.createVariable.mock.calls.filter((call) => call[2] === "TF_VAR_TIMEZONE").map((call) => call[3]);
    const values = { ...savedSettings, AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_TIMEZONE: "Tokyo Standard Time" };
    mocks.variables.mockReturnValue({ ...variables, api, target, values });
    const card = await renderCard(store);
    await vi.waitFor(() => expect(card.button("Deploy")!.disabled).toBe(false));
    await act(async () => card.button("Deploy")!.click());
    expect(saves()).toEqual([]);
    expect(api.updateVariable).not.toHaveBeenCalled();

    mocks.variables.mockReturnValue({ ...variables, api, target, values: { ...values, TF_VAR_TIMEZONE: "" } });
    await card.unmount();
    const fresh = await renderCard(store);
    await vi.waitFor(() => expect(fresh.button("Deploy")!.disabled).toBe(false));
    await act(async () => fresh.button("Deploy")!.click());
    expect(saves()).toEqual([expect.stringMatching(/./)]);
    await fresh.unmount();
  });

  it("takes typed minutes, and refuses anything but a whole number from 0 to 10080", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setImage(store, "complete");
    const api = { createVariable: vi.fn(async () => {}), updateVariable: vi.fn(async () => {}), deleteVariable: vi.fn(async () => {}) };
    // The size is left unsaved so Prerequisites starts open.
    mocks.variables.mockReturnValue({ ...variables, api, target, values: { ...savedSettings, AZURE_SUBSCRIPTION_ID: "sub", TF_VAR_VM_SIZE: "" } });
    const card = await renderCard(store);
    const input = () => card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_SESSION_IDLE_MINUTES")!;
    const type = (text: string) => act(async () => {
      input().focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), text);
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(input().value).toBe("1 hour");

    for (const refused of ["7.5", "-5", "abc", "10081"]) {
      await type(refused);
      expect(document.body.textContent).toContain("Enter a whole number of minutes from 0 to 10080.");
      await act(async () => input().blur());
      expect(input().value).toBe("1 hour");
    }

    // Leaving the field is enough; 2 is minutes, not the listed "2 hours".
    await type("2");
    expect(document.querySelector('[role="option"]')!.textContent).toContain("2 minutes");
    await act(async () => input().blur());
    expect(input().value).toBe("2 minutes");
    await act(async () => card.button("Save")!.click());
    expect(api.updateVariable).toHaveBeenCalledWith(target.account, "repo", "TF_VAR_SESSION_IDLE_MINUTES", "2", "prod");

    await type("60");
    expect(document.querySelector('[role="option"]')!.textContent).toContain("1 hour");
    await type("0");
    expect(document.querySelector('[role="option"]')!.textContent).toContain("No limit, the VM may keep running");
    await card.unmount();
  });

  it("falls back to typing the size when the list can't load", async () => {
    setGithubTarget(store);
    setAzureLogin(store);
    setImage(store, "complete");
    mocks.variables.mockReturnValue({ ...variables, target, values: { AZURE_SUBSCRIPTION_ID: "sub" } });
    mocks.vmSizes.mockRejectedValue(new Error("403 Forbidden"));
    const card = await renderCard(store);
    await vi.waitFor(() => expect(card.container.textContent).toContain("Couldn't load the VM size list"));
    expect(card.container.querySelector<HTMLInputElement>("#variable-TF_VAR_VM_SIZE")?.value).toBe("Standard_D4s_v4");
    await card.unmount();
  });

  describe("deploy", () => {
    const failed = { stage: { stage: "deployPaw", deployStatus: "failed", deployRunId: "42" }, createdAt: 2 };
    const deployedAt = (createdAt: number) => ({ ...deployed, createdAt });
    const account = expect.objectContaining({ login: "example" });
    // The latest report alone, then the earlier ones the card looks back through.
    const reportHistory = (latest: object, earlier: object[]) =>
      mocks.reports.mockImplementation(async (_token, _account, _repo, _env, perPage) => (perPage === 1 ? [latest] : earlier));

    async function renderDeploy() {
      let card: ReturnType<typeof usePawDeployV2> | undefined;
      function Harness() {
        card = usePawDeployV2(store);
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
      setImage(store, "complete");
      mocks.variables.mockReturnValue({ ...mocks.variables(), values: { AZURE_SUBSCRIPTION_ID: "sub" } });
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
        workflowId: "deployPrivAvd.yml", dir: "deployPaw", githubSession: expect.objectContaining({ mode: "direct" }), getAzureToken: expect.any(Function),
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
      expect(mocks.activeRun).toHaveBeenCalledWith("token", account, "repo", "deployPrivAvd.yml", "Priv Run PrivAVD/deployPAW.ps1 @ prod");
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
      expect(mocks.armExists).toHaveBeenCalledWith("arm-token", "/subscriptions/sub/resourceGroups/paw-hostpool-rg?api-version=2021-04-01");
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
