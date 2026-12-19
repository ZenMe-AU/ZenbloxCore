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
import { canPartTransition, cardId, deriveStatus, initialPartState, initialState, partReducer, reducer, type Lifecycle } from "../stateMachine";
import { usePrivateZeninstallerV2, type UsePrivateZeninstallerV2 } from "../usePrivateZeninstallerV2";
import { functionAppGroup } from "../deploy";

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
    ensureStaticSiteDataReadAccess: vi.fn(),
    uploadStaticSite: vi.fn(),
    recordDeployedSite: vi.fn(),
    ensureCardResourceAccess: vi.fn(),
  },
  githubVariables: { values: {} as Record<string, string> },
}));

vi.mock("../../../api/github", async (importOriginal) => ({
  ...await importOriginal<object>(),
  createGithubApi: () => ({ fetchStageReport: mocks.fetchStageReport, triggerWorkflow: mocks.triggerWorkflow, fetchArtifactZip: mocks.fetchArtifactZip }),
}));
vi.mock("../../../api/azureArm", async (importOriginal) => ({
  ...await importOriginal<object>(),
  fetchDeployedBackend: mocks.fetchDeployedBackend,
  findFunctionAppGroup: mocks.findFunctionAppGroup,
  deployZipToFunctionApp: mocks.deployZipToFunctionApp,
  updateFunctionAppSettings: mocks.updateFunctionAppSettings,
}));
vi.mock("../../../api/azureBlob", async (importOriginal) => ({
  ...await importOriginal<object>(),
  readDeployedSite: mocks.readDeployedSite,
  ensureStaticSiteDataReadAccess: mocks.ensureStaticSiteDataReadAccess,
  uploadStaticSite: mocks.uploadStaticSite,
  recordDeployedSite: mocks.recordDeployedSite,
}));
vi.mock("../../../hooks/util/useAzureAccessCheck", async (importOriginal) => ({ ...await importOriginal<object>(), ensureCardResourceAccess: mocks.ensureCardResourceAccess }));
vi.mock("../../../hooks/useGithubVariablesV2", () => ({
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
  mocks.ensureStaticSiteDataReadAccess.mockResolvedValue(undefined);
  mocks.uploadStaticSite.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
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
    expect(mocks.readDeployedSite).toHaveBeenCalledWith(expect.anything(), "zpcorppvtweb", "tenant");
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
  const input = { prerequisitesMet: true, blockedSummary: "", checking: false };
  expect(deriveStatus("complete", { ...input, parts: [deployedPart, unconfigured] })).toEqual({ lifecycle: "configure", summary: "VITE_GITHUB_CLIENT_ID not set" });
});

it("runs one command at a time on a part", () => {
  expect(canPartTransition(initialPartState, "build-started")).toBe(false); // Its settings are checked first.
  const idle = partReducer(initialPartState, { type: "configuration-set" });
  const building = partReducer(idle, { type: "build-started" });
  expect(building.lifecycle).toBe("building");
  expect(canPartTransition(building, "deploy-started")).toBe(false);
  expect(() => partReducer(building, { type: "deploy-started", steps: [] })).toThrow("a part cannot take deploy-started while building");
  expect(partReducer(building, { type: "build-finished" }).lifecycle).toBe("idle");
  const configure = partReducer(idle, { type: "configuration-missing" });
  expect(partReducer(configure, { type: "configuration-set" }).lifecycle).toBe("idle");
});

it("deploys the backend's new build, then is complete with both parts on their latest build", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const { card, states, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Ready to deploy the new build" }));
    expect(states).toContain("checking");
    expect(card().privateContext.web).toMatchObject({ done: true, canDeploy: false });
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
    await act(async () => card().privateContext.backend.deploy());
    expect(mocks.fetchArtifactZip).toHaveBeenCalledWith(expect.objectContaining({ login: "org" }), "repo", 7, expect.any(Function));
    expect(mocks.updateFunctionAppSettings).toHaveBeenCalledWith(expect.anything(), "sub", "zp-corp-rg", expect.any(String), expect.objectContaining({ BACKEND_VERSION: "2" }), "tenant");
    expect(card().privateContext.backend.steps.map((step) => step.status)).toEqual(["done", "done", "done", "done"]);
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "Deployed" }));
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "complete" });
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
  const { card, states, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.backend.canBuild).toBe(true));
    vi.useFakeTimers();
    let built: Promise<void> | undefined;
    await act(async () => { built = card().privateContext.backend.build(); });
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

it("keeps the frontend from building or deploying until VITE_GITHUB_CLIENT_ID is set", async () => {
  githubVariables.values = { SITE_STORAGE_ACCOUNT: "testsite" };
  mocks.readDeployedSite.mockResolvedValue({ version: "4", sha: "4sha000", builtAt: 400 });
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
    expect(card().privateContext.web).toMatchObject({ missingGithubClientId: true, canBuild: false, canDeploy: false, updateAvailable: true });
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
    await act(async () => card().privateContext.web.deploy());
    expect(card().privateContext.web.error).toBeNull();
    expect(mocks.recordDeployedSite).toHaveBeenCalledWith(expect.anything(), expect.any(String), { version: "5", sha: "5sha000", builtAt: 500 }, "tenant");
    await vi.waitFor(() => expect(card().privateContext.web).toMatchObject({ done: true, deployed: { version: "5" } }));
    expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "Deployed" });
  } finally {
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
    await act(async () => card().privateContext.web.deploy());
    expect(mocks.fetchArtifactZip).not.toHaveBeenCalled();
    await act(async () => store.update("core_infra_v2", { ...hosting, siteBaseUrl: "https://other.example/core/", siteStorageAccount: "other" }));
    expect(card().privateContext.web.canDeploy).toBe(false);
    await act(async () => store.update("core_infra_v2", { ...hosting, siteBaseUrl: "https://site.example/core/", siteStorageAccount: "testsite" }));
    await vi.waitFor(() => expect(card().privateContext.web.canDeploy).toBe(true));
  } finally {
    await unmount();
  }
});
