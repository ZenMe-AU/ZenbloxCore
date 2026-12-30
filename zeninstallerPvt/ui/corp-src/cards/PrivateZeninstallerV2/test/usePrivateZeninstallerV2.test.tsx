/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import JSZip from "jszip";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppContext } from "../../../appContext";
import { checkPrerequisites } from "../../../components/baseCard/useBaseCard";
import { canPartTransition, cardId, deriveStatus, initialPartState, initialState, partReducer, reducer, type Lifecycle } from "../stateMachine";
import { usePrivateZeninstallerV2 } from "../usePrivateZeninstallerV2";
import type { UsePrivateZeninstallerV2 } from "../types";
import { functionAppGroup } from "../deploy";
import { AzureHttpError } from "../../../api/azureFetch";

const { mocks, githubVariables } = vi.hoisted(() => ({
  mocks: {
    fetchStageReport: vi.fn(),
    triggerWorkflow: vi.fn(),
    fetchArtifactZip: vi.fn(),
    fetchDeployedBackend: vi.fn(),
    findFunctionAppGroup: vi.fn(),
    deployZipToFunctionApp: vi.fn(),
    updateFunctionAppSettings: vi.fn(),
    readDeployedSite: vi.fn(),
    ensureStaticSiteWriteRole: vi.fn(),
    ensureStaticSiteDataReadAccess: vi.fn(),
    uploadStaticSite: vi.fn(),
    recordDeployedSite: vi.fn(),
    ensureCardResourceAccess: vi.fn(),
  },
  githubVariables: { values: {} as Record<string, string> },
}));

vi.mock("../github", async (importOriginal) => ({
  ...await importOriginal<object>(),
  createGithubApi: () => ({ fetchStageReport: mocks.fetchStageReport, triggerWorkflow: mocks.triggerWorkflow, fetchArtifactZip: mocks.fetchArtifactZip }),
}));
vi.mock("../azureArm", async (importOriginal) => ({
  ...await importOriginal<object>(),
  fetchDeployedBackend: mocks.fetchDeployedBackend,
  findFunctionAppGroup: mocks.findFunctionAppGroup,
  deployZipToFunctionApp: mocks.deployZipToFunctionApp,
  updateFunctionAppSettings: mocks.updateFunctionAppSettings,
}));
vi.mock("../azureBlob", async (importOriginal) => ({
  ...await importOriginal<object>(),
  readDeployedSite: mocks.readDeployedSite,
  ensureStaticSiteWriteRole: mocks.ensureStaticSiteWriteRole,
  ensureStaticSiteDataReadAccess: mocks.ensureStaticSiteDataReadAccess,
  uploadStaticSite: mocks.uploadStaticSite,
  recordDeployedSite: mocks.recordDeployedSite,
}));
vi.mock("../../../hooks/util/useAzureAccessCheck", async (importOriginal) => ({ ...await importOriginal<object>(), ensureCardResourceAccess: mocks.ensureCardResourceAccess }));
vi.mock("../useGithubVariablesV2", () => ({
  useGithubVariablesV2: () => ({ values: githubVariables.values, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn() }),
}));

async function render(store: ReturnType<typeof createAppContext>) {
  let latest: UsePrivateZeninstallerV2 | undefined;
  const states: string[] = [];
  function Harness() {
    latest = usePrivateZeninstallerV2(store);
    states.push(latest.baseCardContext.stateMachine!.currentState);
    return null;
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  return { card: () => latest!, states, unmount: () => act(async () => root.unmount()) };
}

function completePrerequisites(store: ReturnType<typeof createAppContext>) {
  const complete = { currentBaseCardStatus: "complete", currentStatus: "complete" } as const;
  store.update("azure_login_v2", { ...complete, title: "Azure login 2", azureTenantId: "tenant", azureAccount: { homeAccountId: "home", tenantId: "tenant" } as never });
  store.update("github_login_v2", { ...complete, title: "GitHub login 2", githubAccount: null, githubToken: { reveal: () => "token" } as never, githubMode: "direct" });
  store.update("repo_v2", { ...complete, title: "Repo 2", githubRepository: { account: { login: "org", id: 1, type: "Organization" }, repository: { id: 2, name: "repo" }, environment: { id: 3, name: "dev" } } as never });
  store.update("azure_subscription_v2", { ...complete, title: "Subscription 2", azureSubscription: { id: "sub", displayName: "Sub", tenantId: "tenant" } });
  store.update("core_infra_v2", { ...complete, title: "Private hosting environment 2", corpName: "corp", dnsName: "corp.example", location: "australiaeast", siteBaseUrl: "https://site.example/core/", siteStorageAccount: "testsite" });
}

const build = (version: string, builtAt: number) => ({ version, sha: `${version}sha000`, runId: `${builtAt}`, artifactId: 7, builtAt });
// What the workflows last recorded, by report task.
let reports: Record<string, { stage: unknown; createdAt: number } | null>;

beforeEach(() => {
  vi.clearAllMocks();
  githubVariables.values = { VITE_GITHUB_CLIENT_ID: "client", SITE_STORAGE_ACCOUNT: "testsite" };
  reports = { backend: { stage: build("2", 200), createdAt: 200 }, frontend: { stage: build("5", 500), createdAt: 500 } };
  mocks.fetchStageReport.mockImplementation(async (_account, _repo, _env, dir: string) => reports[dir] ?? null);
  mocks.triggerWorkflow.mockResolvedValue(undefined);
  mocks.fetchArtifactZip.mockResolvedValue(new Blob(["zip"]));
  mocks.ensureCardResourceAccess.mockResolvedValue({ missingRoles: null, unregisteredProviders: [], missingConsent: [], needsElevation: false });
  // The backend runs an older build; the site already serves its latest.
  mocks.findFunctionAppGroup.mockResolvedValue("zp-corp-rg");
  mocks.fetchDeployedBackend.mockResolvedValue({ version: "1", sha: "1sha000", builtAt: 100, deployedAt: null });
  mocks.deployZipToFunctionApp.mockImplementation(async (...args: unknown[]) => (args[6] as (phase: string) => void)("deploying"));
  mocks.updateFunctionAppSettings.mockResolvedValue(undefined);
  mocks.readDeployedSite.mockResolvedValue({ version: "5", sha: "5sha000", builtAt: 500 });
  mocks.ensureStaticSiteWriteRole.mockResolvedValue("exists");
  mocks.ensureStaticSiteDataReadAccess.mockResolvedValue(undefined);
  mocks.uploadStaticSite.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

// The card at a lifecycle with its prerequisites met.
const at = (lifecycle: Lifecycle) => ({ lifecycle, baseCardContext: { ...initialState.baseCardContext, unmetCardPrerequisites: [] } });

it("returns the two-key card shape and stays blocked until its prerequisites are complete", async () => {
  const { card, unmount } = await render(createAppContext());
  try {
    expect(Object.keys(card())).toEqual(["baseCardContext", "privateContext"]);
    expect(card().baseCardContext).toMatchObject({ cardId, lifecycle: "blocked" });
    expect(card().baseCardContext.prerequisiteIds).toEqual(["azure_login_v2", "repo_v2", "azure_subscription_v2", "core_infra_v2"]);
    expect(mocks.fetchStageReport).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it("uses available hosting data when unlocked and blocks again on undo", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  store.update("core_infra_v2", {
    title: "Private hosting", currentBaseCardStatus: "ready", currentStatus: "configure",
    corpName: "corp", dnsName: "corp.example", location: "australiaeast",
    siteBaseUrl: "https://site.example/core/", siteStorageAccount: "testsite",
  });
  const { card, unmount } = await render(store);
  try {
    expect(card().baseCardContext.lifecycle).toBe("blocked");
    await act(async () => card().baseCardContext.setForceUnlocked!(true));
    await vi.waitFor(() => expect(mocks.fetchStageReport).toHaveBeenCalled());
    expect(card().baseCardContext.unmetCardPrerequisites).toContain("core_infra_v2");
    expect(checkPrerequisites(store.getSnapshot(), card().baseCardContext)).toContain("core_infra_v2");
    expect(card().privateContext).toMatchObject({ appName: "zp-corp-app", siteBaseUrl: "https://site.example/core/" });
    expect(store.getSnapshot()).not.toHaveProperty("prerequisiteOverrides");
    await act(async () => card().baseCardContext.setForceUnlocked!(false));
    expect(card().baseCardContext.lifecycle).toBe("blocked");
  } finally {
    await unmount();
  }
});

it("does not enable build or deploy when unlocked without prerequisite data", async () => {
  const { card, unmount } = await render(createAppContext());
  try {
    await act(async () => card().baseCardContext.setForceUnlocked!(true));
    expect(card().privateContext.githubRepository).toBeNull();
    expect(card().privateContext.backend.canBuild).toBe(false);
    expect(card().privateContext.backend.canDeploy).toBe(false);
    expect(card().privateContext.web.canDeploy).toBe(false);
    expect(mocks.fetchStageReport).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it("uses the hosting company code for deployment targets when no custom names are saved", async () => {
  githubVariables.values = { VITE_GITHUB_CLIENT_ID: "client" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    expect(card().privateContext).toMatchObject({ appName: "zp-corp-app", storageAccountName: "zpcorppvtweb" });
    await vi.waitFor(() => expect(mocks.fetchDeployedBackend).toHaveBeenCalledWith(
      expect.anything(), "sub", "zp-corp-rg", "zp-corp-app", "tenant",
    ));
    expect(mocks.readDeployedSite).toHaveBeenCalledWith(expect.anything(), "sub", "zpcorppvtweb", "tenant");
  } finally {
    await unmount();
  }
});

it("uses saved custom deployment targets instead of generated names", async () => {
  githubVariables.values = { VITE_GITHUB_CLIENT_ID: "client", SITE_STORAGE_ACCOUNT: "customsite", VITE_API_URL: "https://custom-app.azurewebsites.net" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    expect(card().privateContext).toMatchObject({ appName: "custom-app", storageAccountName: "customsite" });
  } finally {
    await unmount();
  }
});

it("rejects a ready lifecycle while prerequisites are unmet", () => {
  expect(() => reducer(at("ready"), { type: "sync", lifecycle: "ready", unmetCardPrerequisites: ["repo_v2"] })).toThrow("cannot move to ready with unmet prerequisites repo_v2");
});

it("asks for a missing setting even when the part is already deployed", () => {
  const deployedPart = { status: "complete" as const, summary: "Deployed abc1234", done: true, building: false, deploying: false, needsConfiguration: false };
  const unconfigured = { ...deployedPart, status: "warning" as const, summary: "VITE_GITHUB_CLIENT_ID not set", needsConfiguration: true };
  const input = { prerequisitesMet: true, blockedSummary: "", checking: false, onPrivateSite: true, hasSiteUrl: true };
  expect(deriveStatus("complete", { ...input, parts: [deployedPart, unconfigured] })).toEqual({ lifecycle: "configure", summary: "VITE_GITHUB_CLIENT_ID not set" });
});

it("requires both deployments even on the private site", () => {
  const deployed = { status: "complete" as const, summary: "Deployed", done: true, building: false, deploying: false, needsConfiguration: false };
  const pending = { ...deployed, status: "warning" as const, summary: "Ready to deploy", done: false };
  expect(deriveStatus("complete", {
    prerequisitesMet: true, blockedSummary: "", checking: false, onPrivateSite: true, hasSiteUrl: true, parts: [deployed, pending],
  })).toEqual({ lifecycle: "ready", summary: "Ready to deploy" });
});

it("publishes completion only on the selected private site", async () => {
  vi.stubEnv("BASE_URL", "/core/");
  mocks.fetchDeployedBackend.mockResolvedValue({ version: "2", sha: "2sha000", builtAt: 200 });
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  const hosting = {
    title: "Private hosting", currentBaseCardStatus: "complete", currentStatus: "complete",
    corpName: "corp", dnsName: "corp.example", location: "australiaeast",
  } as const;
  const dependent = { cardId: "lockdown" as const, prerequisiteIds: [cardId] };
  try {
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("switch-site"));
    for (const [siteBaseUrl, siteStorageAccount, expected] of [
      [`${window.location.origin}/another/`, "testsite", false],
      ["https://another.example/core/", "testsite", false],
      [undefined, "testsite", false],
      [`${window.location.origin}/core/`, "otheraccount", false],
      [`${window.location.origin}/core/`, "testsite", true],
      ["https://another.example/core/", "testsite", false],
    ] as const) {
      await act(async () => store.update("core_infra_v2", { ...hosting, siteBaseUrl, siteStorageAccount }));
      expect(card().privateContext.onPrivateSite).toBe(expected);
      expect(card().baseCardContext.lifecycle).toBe(expected ? "complete" : "ready");
      expect(card().baseCardContext.stateMachine?.currentState).toBe(expected ? "complete" : "switch-site");
      expect(card().baseCardContext.summary).toBe(expected ? "Deployed" : siteBaseUrl && siteStorageAccount === "testsite" ? "Open my private ZenInstaller site" : "Private site URL unavailable");
      expect(store.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: expected ? "complete" : "ready" });
      expect(checkPrerequisites(store.getSnapshot(), dependent).includes(cardId)).toBe(!expected);
    }
  } finally {
    await unmount();
  }
});

it("tracks build and deploy independently, including either completion order", () => {
  expect(canPartTransition(initialPartState, "build-started")).toBe(false); // Its settings are checked first.
  const idle = partReducer(initialPartState, { type: "configuration-set" });
  const building = partReducer(idle, { type: "build-started", correlationId: "123" });
  expect(canPartTransition(building, "deploy-started")).toBe(true);
  const both = partReducer(building, { type: "deploy-started", correlationId: "456", steps: [] });
  expect(both).toMatchObject({ building: true, deploying: true });
  expect(canPartTransition(both, "build-started")).toBe(false);
  expect(canPartTransition(both, "deploy-started")).toBe(false);
  expect(partReducer(both, { type: "build-finished", correlationId: "123" })).toMatchObject({ building: false, deploying: true });
  expect(partReducer(both, { type: "deploy-finished", correlationId: "456" })).toMatchObject({ building: true, deploying: false });
  const configure = partReducer(idle, { type: "configuration-missing" });
  expect(configure.configured).toBe(false);
  expect(partReducer(configure, { type: "configuration-set" }).configured).toBe(true);
});

it("keeps build and deploy failures until their own action is retried", () => {
  const idle = partReducer(initialPartState, { type: "configuration-set" });
  const failedBuild = partReducer(partReducer(idle, { type: "build-started", correlationId: "build" }),
    { type: "build-finished", correlationId: "build", error: { summary: "Build error", message: "Build failed" } });
  const failedDeploy = partReducer(partReducer(failedBuild, { type: "deploy-started", correlationId: "deploy", steps: [] }),
    { type: "deploy-finished", correlationId: "deploy", error: "Deploy failed" });
  expect(failedDeploy).toMatchObject({ buildError: { message: "Build failed" }, deployError: "Deploy failed" });
  const retryBuild = partReducer(failedDeploy, { type: "build-started", correlationId: "retry" });
  expect(retryBuild).toMatchObject({ buildError: null, deployError: "Deploy failed" });
});

it("keeps verified completion and permits the other part when backend deploy access is missing", async () => {
  mocks.fetchDeployedBackend.mockResolvedValue({ version: "2", sha: "2sha000", builtAt: 200 });
  mocks.readDeployedSite.mockResolvedValue({ version: "4", sha: "4sha000", builtAt: 400 });
  mocks.ensureCardResourceAccess.mockImplementation(async (_account, _subscription, request) => ({
    missingRoles: request.armRoles[0]?.scope.resource.startsWith("Microsoft.Web/") ? "Missing backend deployment access" : null,
    unregisteredProviders: [], missingConsent: [], needsElevation: false,
  }));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.backendAccess.status).toBe("warning"));
    await vi.waitFor(() => expect(card().privateContext.web.canDeploy).toBe(true));
    expect(card().privateContext.backend).toMatchObject({ done: true, status: "complete", canDeploy: false });
    expect(card().privateContext.web).toMatchObject({ done: false, canDeploy: true });
  } finally {
    await unmount();
  }
});

it("does not claim completion when a live deployment read is denied", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.fetchDeployedBackend.mockRejectedValue(new AzureHttpError(403, "403 private details"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.backendAccess).toMatchObject({ status: "error", failureKind: "permission" }));
    expect(card().privateContext.backend.done).toBe(false);
    expect(card().baseCardContext.lifecycle).not.toBe("complete");
    expect(card().privateContext.backendAccess.error).not.toContain("private details");
    expect(log).toHaveBeenCalledWith("[private_zeninstaller_v2] Operation failed",
      expect.objectContaining({ operation: "read backend deployment", status: 403, systemInitiated: true }));
  } finally {
    await unmount();
    log.mockRestore();
  }
});

it("allows deploying an available package while the live version is still loading", async () => {
  let finishRead!: (value: { version: string; sha: string; builtAt: number }) => void;
  mocks.fetchDeployedBackend.mockImplementation(() => new Promise((resolve) => { finishRead = resolve; }));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.backend).toMatchObject({ loadingDeployed: true, canDeploy: true }));
  } finally {
    await act(async () => finishRead({ version: "1", sha: "1sha000", builtAt: 100 }));
    await unmount();
  }
});

it("does not expose raw Azure access-check failures", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.ensureCardResourceAccess.mockRejectedValue(new AzureHttpError(403, "403 private details"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.backendAccess).toMatchObject({ status: "error", failureKind: "permission" }));
    expect(card().privateContext.backendAccess.error).not.toContain("private details");
    expect(log).toHaveBeenCalledWith("[private_zeninstaller_v2] Operation failed",
      expect.objectContaining({ operation: "check backend access", status: 403, systemInitiated: true }));
    expect(JSON.stringify(log.mock.calls)).not.toContain("private details");
  } finally {
    await unmount();
    log.mockRestore();
  }
});

it.each(["backend", "frontend"] as const)("disables %s deploy and explains a missing artifact", async (name) => {
  reports[name] = { stage: { ...build("2", 200), artifactId: null }, createdAt: 200 };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    const part = () => name === "backend" ? card().privateContext.backend : card().privateContext.web;
    await vi.waitFor(() => expect(part().buildError?.summary).toBe("Build package unavailable"));
    expect(part().buildError?.message).toContain("Build again before deploying");
    expect(part().canDeploy).toBe(false);
    await act(async () => part().deploy("123"));
    expect(mocks.fetchArtifactZip).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it("deploys the backend's new build, then prompts to switch sites", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const { card, states, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Ready to deploy the new build" }));
    expect(states).toContain("checking");
    expect(card().privateContext.web).toMatchObject({ done: true, canDeploy: true });
    expect(card().privateContext.siteBaseUrl).toBe("https://site.example/core/");
    expect(store.getSnapshot().cards[cardId]).toMatchObject({
      permissions: { azure: { resourceAccess: { armRoles: [
        expect.objectContaining({ scope: expect.objectContaining({ resourceGroup: "zp-corp-rg" }) }),
        expect.objectContaining({ scope: expect.objectContaining({ resourceGroup: "zp-corp-rg" }) }),
      ] } } },
    });
    const { backend } = card().privateContext;
    expect(backend).toMatchObject({ updateAvailable: true, canDeploy: true, showReady: true });

    mocks.fetchDeployedBackend.mockResolvedValue({ version: "2", sha: "2sha000", builtAt: 200, deployedAt: 300 });
    await act(async () => card().privateContext.backend.deploy("123"));
    expect(mocks.fetchArtifactZip).toHaveBeenCalledWith(expect.objectContaining({ login: "org" }), "repo", 7, expect.any(Function));
    expect(mocks.updateFunctionAppSettings).toHaveBeenCalledWith(expect.anything(), "sub", "zp-corp-rg", expect.any(String), expect.objectContaining({ BACKEND_VERSION: "2" }), "tenant");
    expect(card().privateContext.backend.steps.map((step) => step.status)).toEqual(["done", "done", "done", "done"]);
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Open my private ZenInstaller site" }));
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "ready", currentStatus: "switch-site" });
  } finally {
    await unmount();
  }
});

it("does not deploy to a Function App in a different resource group", async () => {
  mocks.findFunctionAppGroup.mockResolvedValue("other-rg");
  await expect(functionAppGroup({} as never, "sub", "app", "tenant", "zp-corp-rg"))
    .rejects.toThrow('"app" is taken somewhere in Azure');
});

it("is an error when a part's latest build attempt failed, and links its run", async () => {
  reports["backend-failure"] = { stage: { runId: "999" }, createdAt: 300 };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "error", summary: "Build error" }));
    expect(card().privateContext.backend).toMatchObject({ failedBuildRunId: "999", error: "The backend build failed. Check the workflow run in GitHub.", canBuild: true });
  } finally {
    await unmount();
  }
});

it("builds a part and waits for the workflow's new report", async () => {
  mocks.readDeployedSite.mockResolvedValue({ version: "4", sha: "4sha000", builtAt: 400 });
  mocks.fetchDeployedBackend.mockResolvedValue({ version: "2", sha: "2sha000", builtAt: 200, deployedAt: 300 });
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.backend.canBuild).toBe(true));
    vi.useFakeTimers();
    let built: Promise<void> | undefined;
    await act(async () => { built = card().privateContext.backend.build("123"); });
    expect(mocks.triggerWorkflow).toHaveBeenCalledWith(expect.objectContaining({ login: "org" }), "repo", "buildBackend.yml", "dev", "dev");
    expect(card().baseCardContext).toMatchObject({ lifecycle: "action", summary: "Building backend" });
    reports.backend = { stage: build("3", 600), createdAt: 600 };
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
      await built;
    });
    expect(card().privateContext.backend).toMatchObject({ building: false, updateAvailable: true, latest: expect.objectContaining({ version: "3" }) });
  } finally {
    await unmount();
  }
});

it.each(["backend", "frontend"] as const)("redeploys the current %s package while a new build runs", async (name) => {
  mocks.fetchDeployedBackend.mockResolvedValue({ version: "2", sha: "2sha000", builtAt: 200 });
  let finishWorkflow!: () => void;
  let finishDownload!: (blob: Blob) => void;
  mocks.triggerWorkflow.mockImplementation(() => new Promise<void>((resolve) => { finishWorkflow = resolve; }));
  mocks.fetchArtifactZip.mockImplementation(() => new Promise<Blob>((resolve) => { finishDownload = resolve; }));
  const zip = new JSZip();
  zip.file("index.html", "<html></html>");
  const artifact = await zip.generateAsync({ type: "blob" });
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  const part = () => name === "backend" ? card().privateContext.backend : card().privateContext.web;
  try {
    await vi.waitFor(() => expect(part()).toMatchObject({ done: true, canBuild: true, canDeploy: true }));
    vi.useFakeTimers();
    let built!: Promise<void>;
    let deployed!: Promise<void>;
    await act(async () => { built = part().build("build-id"); });
    expect(part()).toMatchObject({ building: true, canDeploy: true });
    await act(async () => { deployed = part().deploy("deploy-id"); });
    expect(part()).toMatchObject({ building: true, deploying: true, canBuild: false, canDeploy: false });
    expect(mocks.fetchArtifactZip).toHaveBeenCalledWith(expect.anything(), "repo", 7, expect.any(Function));

    reports[name] = { stage: { ...build("new", 600), artifactId: 8 }, createdAt: 600 };
    await act(async () => {
      finishWorkflow();
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(30_000);
      await built;
    });
    expect(part()).toMatchObject({ building: false, deploying: true, latest: { version: "new", artifactId: 8 } });
    vi.useRealTimers();
    await act(async () => {
      finishDownload(artifact);
      await deployed;
    });
    if (name === "backend") {
      expect(mocks.updateFunctionAppSettings).toHaveBeenCalledWith(expect.anything(), "sub", expect.any(String), expect.any(String), expect.objectContaining({ BACKEND_VERSION: "2" }), "tenant");
    } else {
      expect(mocks.recordDeployedSite).toHaveBeenCalledWith(expect.anything(), "testsite", expect.objectContaining({ version: "5" }), "tenant");
    }
    expect(part().deploying).toBe(false);
  } finally {
    await unmount();
  }
});

it("allows deploying an existing frontend package when its build setting is missing", async () => {
  githubVariables.values = { SITE_STORAGE_ACCOUNT: "testsite" };
  mocks.readDeployedSite.mockResolvedValue({ version: "4", sha: "4sha000", builtAt: 400 });
  const zip = new JSZip();
  zip.file("index.html", "<html></html>");
  mocks.fetchArtifactZip.mockResolvedValue(await zip.generateAsync({ type: "blob" }));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.web).toMatchObject({ loadingLatest: false, loadingDeployed: false }));
    expect(card().privateContext.web.summary).toBe("VITE_GITHUB_CLIENT_ID not set");
    // The backend could deploy, but the card isn't ready until the frontend has what it builds with.
    expect(card().privateContext.backend.canDeploy).toBe(true);
    expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "VITE_GITHUB_CLIENT_ID not set" });
    expect(card().baseCardContext.stateMachine!.currentState).toBe("configure");
    expect(card().privateContext.web).toMatchObject({ missingGithubClientId: true, canBuild: false, canDeploy: true, updateAvailable: true });
    await act(async () => card().privateContext.web.deploy("123"));
    expect(mocks.recordDeployedSite).toHaveBeenCalledWith(expect.anything(), "testsite", expect.objectContaining({ version: "5" }), "tenant");
  } finally {
    await unmount();
  }
});

it("deploys the frontend's new build, then reads the new version back as live", async () => {
  mocks.fetchDeployedBackend.mockResolvedValue({ version: "2", sha: "2sha000", builtAt: 200, deployedAt: 300 });
  let live = { version: "4", sha: "4sha000", builtAt: 400 };
  mocks.readDeployedSite.mockImplementation(async () => live);
  mocks.recordDeployedSite.mockImplementation(async (_account, _name, site: typeof live) => { live = site; });
  const zip = new JSZip();
  zip.file("index.html", "<html></html>");
  mocks.fetchArtifactZip.mockResolvedValue(await zip.generateAsync({ type: "blob" }));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.web).toMatchObject({ canDeploy: true, summary: "Ready to deploy the new build" }));
    await act(async () => card().privateContext.web.deploy("123"));
    expect(card().privateContext.web.error).toBeNull();
    expect(mocks.ensureStaticSiteWriteRole).toHaveBeenCalledWith(expect.anything(), "sub", "testsite", "tenant");
    expect(card().privateContext.web.steps.every((step) => step.status === "done")).toBe(true);
    expect(mocks.recordDeployedSite).toHaveBeenCalledWith(expect.anything(), expect.any(String), { version: "5", sha: "5sha000", builtAt: 500 }, "tenant");
    await vi.waitFor(() => expect(card().privateContext.web).toMatchObject({ done: true, deployed: { version: "5" } }));
    expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Open my private ZenInstaller site" });
  } finally {
    await unmount();
  }
});

it("uploads nothing when the deployer can't be granted the blob role", async () => {
  mocks.readDeployedSite.mockResolvedValue({ version: "4", sha: "4sha000", builtAt: 400 });
  mocks.ensureStaticSiteWriteRole.mockRejectedValue(new AzureHttpError(403, "403 /roleAssignments: denied"));
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.web.canDeploy).toBe(true));
    await act(async () => card().privateContext.web.deploy("123"));
    expect(card().privateContext.web.steps.find((step) => step.status === "error")?.id).toBe("role");
    expect(card().privateContext.webAccess.status).toBe("error");
    expect(mocks.fetchArtifactZip).not.toHaveBeenCalled();
    expect(mocks.uploadStaticSite).not.toHaveBeenCalled();
  } finally {
    logged.mockRestore();
    await unmount();
  }
});

it("blocks only frontend deployment until the hosting card publishes the site URL", async () => {
  mocks.readDeployedSite.mockResolvedValue({ version: "4", sha: "4sha000", builtAt: 400 });
  const store = createAppContext();
  completePrerequisites(store);
  const hosting = {
    title: "Private hosting environment 2", currentBaseCardStatus: "complete", currentStatus: "complete",
    corpName: "corp", dnsName: "corp.example", location: "australiaeast",
  } as const;
  store.update("core_infra_v2", hosting);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.web).toMatchObject({ canBuild: true, canDeploy: false, summary: "Private site URL unavailable" }));
    expect(card().privateContext.backend.canDeploy).toBe(true);
    await act(async () => card().privateContext.web.deploy("123"));
    expect(mocks.fetchArtifactZip).not.toHaveBeenCalled();
    await act(async () => store.update("core_infra_v2", { ...hosting, siteBaseUrl: "https://other.example/core/", siteStorageAccount: "other" }));
    expect(card().privateContext.web.canDeploy).toBe(false);
    await act(async () => store.update("core_infra_v2", { ...hosting, siteBaseUrl: "https://site.example/core/", siteStorageAccount: "testsite" }));
    await vi.waitFor(() => expect(card().privateContext.web.canDeploy).toBe(true));
  } finally {
    await unmount();
  }
});
