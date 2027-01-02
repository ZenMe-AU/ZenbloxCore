/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi, type MockInstance } from "vitest";
import {
  armExists, ensureBlobServiceProperties, ensureFlexFunctionApp, findDnsZone, findFunctionAppGroup, findStorageAccountGroup, findWebPubSubGroup, getFunctionAppPrincipalId, getStaticWebsiteUrl, listLocations, resourceGroupExists, storageAccountNameAvailable,
} from "../azureArm";
import { getAppNameByAppId, getEntraDomain, getExistingSP } from "../../../api/azureGraph";
import { createAppContext } from "../../../appContext";
import { ResourceGroupList } from "../ResourceProvisioning";
import { DEPLOYMENT_TERMINAL_KEYS } from "../../../logic/variables";
import theme from "../../../theme";
import { canLifecycleTransition, cardId, deriveStatus, initialState, reducer, type StatusInput } from "../stateMachine";
import { getResourceGroupLocation, getUsageLocation, listServiceLocations, verifyInstallerRedirects } from "../api";
import CoreInfraV2 from "../CoreInfraV2";
import { useCoreInfraV2, type UseCoreInfraV2 } from "../useCoreInfraV2";
import * as provisioningHooks from "../useProvisioning";
import { buildPlan, initialState as initialPlanState } from "../provisioning";

vi.mock("../azureArm", async (importOriginal) => ({
  ...await importOriginal<object>(),
  listLocations: vi.fn(async () => [{ name: "australiaeast", displayName: "Australia East" }]),
  resourceGroupExists: vi.fn(async () => false),
  findStorageAccountGroup: vi.fn(async () => null),
  findWebPubSubGroup: vi.fn(async () => null),
  findFunctionAppGroup: vi.fn(async () => null),
  findDnsZone: vi.fn(async () => null),
  getFunctionAppPrincipalId: vi.fn(async () => null),
  getStaticWebsiteUrl: vi.fn(async () => "https://private.example"),
  ensureBlobServiceProperties: vi.fn(async () => {}),
  ensureFlexFunctionApp: vi.fn(async () => ({ result: "exists", principalId: "function-principal" })),
  armExists: vi.fn(async () => false),
  // Every name is free unless a test takes one.
  storageAccountNameAvailable: vi.fn(async () => true),
  webPubSubNameAvailable: vi.fn(async () => true),
  functionAppNameAvailable: vi.fn(async () => true),
}));
vi.mock("../api", () => ({
  getResourceGroupLocation: vi.fn(async () => null),
  getUsageLocation: vi.fn(async () => null),
  listServiceLocations: vi.fn(async () => []),
  verifyInstallerRedirects: vi.fn(async () => true),
  updateInstallerRedirects: vi.fn(async () => []),
}));
vi.mock("../../../api/azureGraph", async (importOriginal) => ({
  ...await importOriginal<object>(),
  getEntraDomain: vi.fn(async () => null),
  getExistingSP: vi.fn(async () => ({ id: "sp-id" })),
  getAppNameByAppId: vi.fn(async () => "zp-acme-pipeline"),
}));
vi.mock("../azureConfig", async (importOriginal) => ({ ...await importOriginal<object>(), AZURE_CLIENT_ID: "this-app" }));
vi.mock("../../../auth/msal", async (importOriginal) => ({ ...await importOriginal<object>(), getToken: vi.fn(async () => "token") }));
const accessChecks = vi.hoisted(() => ({ roles: 0, creationWarning: false }));
vi.mock("../useAzureCardAccessV2", async (importOriginal) => ({
  ...await importOriginal<object>(),
  // Idle without a subscription, as the real check is.
  useCardResourceAccessV2: ({ subscriptionId }: { subscriptionId: string }, request: { resourceProviders: string[] }) => {
    // The role check is the one that registers no providers.
    if (subscriptionId && !request.resourceProviders.length) accessChecks.roles += 1;
    const warning = !!subscriptionId && !!request.resourceProviders.length && accessChecks.creationWarning;
    return {
      status: subscriptionId ? (warning ? "warning" : "ready") : "idle",
      missingEntra: warning ? { role: "Global Administrator", permissions: ["microsoft.directory/applications/create"] } : null,
      failure: null, missingRoles: [], missingConsent: [], unregisteredProviders: [], needsElevation: false,
      check: vi.fn(), reportFailure: vi.fn(), retry: vi.fn(),
    };
  },
}));
const githubValues = vi.hoisted(() => ({ current: {} as Record<string, string> }));
const githubTarget = vi.hoisted(() => ({ current: null as unknown }));
const githubRefresh = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("../../../hooks/useGithubVariablesV2", () => ({
  githubVariablesQueryRoot: ["github_variables"],
  useGithubVariablesV2: () => ({ values: githubValues.current, loading: false, refreshing: false, error: false, target: githubTarget.current, onRefresh: githubRefresh }),
}));

const rows = (card: UseCoreInfraV2) => card.groups.flatMap((group) => group.rows);

function blobServiceResponse(origins: string[]) {
  return new Response(JSON.stringify({
    properties: {
      staticWebsite: { enabled: true, indexDocument: "index.html", errorDocument404Path: "index.html" },
      cors: { corsRules: [{
        allowedOrigins: origins, allowedMethods: ["GET", "HEAD", "OPTIONS", "PUT"],
        allowedHeaders: ["*"], exposedHeaders: ["*"], maxAgeInSeconds: 3600,
      }] },
    },
  }), { status: 200 });
}

async function render(store: ReturnType<typeof createAppContext>) {
  let latest: UseCoreInfraV2 | undefined;
  const lifecycles: string[] = [];
  const states: string[] = [];
  function Harness() {
    latest = useCoreInfraV2(store);
    lifecycles.push(latest.baseCardContext.lifecycle);
    states.push(latest.baseCardContext.stateMachine!.currentState);
    return null;
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const root = createRoot(document.createElement("div"));
  const show = () => act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  await show();
  // Renders again, as new GitHub variables would.
  return { card: () => latest!, lifecycles, states, queryClient, rerender: show, unmount: () => act(async () => root.unmount()) };
}

it("returns the private context directly and stays loading until its prerequisites are registered and settled", async () => {
  const store = createAppContext();
  const { card, unmount } = await render(store);
  try {
    expect(card()).toHaveProperty("baseCardContext");
    expect(card()).toHaveProperty("appContext");
    expect(card()).not.toHaveProperty("privateContext");
    expect(card().baseCardContext).toMatchObject({ cardId, lifecycle: "loading" });
    expect(card().baseCardContext.unmetCardPrerequisites).toEqual(["azure_login_v2", "repo_v2", "azure_subscription_v2", "azure_app_registration_v2"]);
    expect(card().runAllowed).toBe(false);
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ initialised: true, currentBaseCardStatus: "loading" });
  } finally {
    await unmount();
  }
});

it.each([ "azure_login_v2", "repo_v2", "azure_subscription_v2", "azure_app_registration_v2" ] as const)(
  "stays loading while the %s prerequisite is still loading",
  async (pendingId) => {
    const store = createAppContext();
    completePrerequisites(store);
    const cardData = store.getSnapshot().cards[pendingId];
    if (!cardData?.initialised) throw new Error(`${pendingId} was not registered`);
    store.update(pendingId, { ...cardData, currentBaseCardStatus: "loading" });
    const { card, unmount } = await render(store);
    try {
      expect(card().baseCardContext.lifecycle).toBe("loading");
      expect(card().runAllowed).toBe(false);
      await act(async () => card().baseCardContext.setForceUnlocked!(true));
      expect(card().baseCardContext.lifecycle).toBe("loading");
      expect(card().azureAccount).toBeNull();
      expect(card().runAllowed).toBe(false);
    } finally {
      await unmount();
    }
  },
);

it("waits for a transitive prerequisite to settle", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const repo = store.getSnapshot().cards.repo_v2;
  if (!repo?.initialised) throw new Error("Repository prerequisite was not registered");
  store.update("repo_v2", { ...repo, prerequisiteIds: ["github_login_v2"] });
  store.update("github_login_v2", { title: "GitHub login", currentBaseCardStatus: "loading" });
  const { card, unmount } = await render(store);
  try {
    expect(card().baseCardContext.lifecycle).toBe("loading");
    expect(card().azureAccount).toBeNull();
    expect(card().runAllowed).toBe(false);
  } finally {
    await unmount();
  }
});

// Every move the derived lifecycle makes in any test is one the state graph lists.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn");
  vi.stubGlobal("fetch", vi.fn(async () => blobServiceResponse(["https://private.example", window.location.origin])));
});
afterEach(() => {
  vi.unstubAllGlobals();
  githubRefresh.mockReset().mockResolvedValue(undefined);
  githubValues.current = {};
  githubTarget.current = null;
  accessChecks.roles = 0;
  accessChecks.creationWarning = false;
  vi.mocked(resourceGroupExists).mockResolvedValue(false);
  vi.mocked(findStorageAccountGroup).mockResolvedValue(null);
  vi.mocked(findWebPubSubGroup).mockResolvedValue(null);
  vi.mocked(findFunctionAppGroup).mockResolvedValue(null);
  vi.mocked(findDnsZone).mockResolvedValue(null);
  vi.mocked(getFunctionAppPrincipalId).mockResolvedValue(null);
  vi.mocked(getStaticWebsiteUrl).mockReset().mockResolvedValue("https://private.example");
  vi.mocked(ensureBlobServiceProperties).mockClear();
  vi.mocked(ensureFlexFunctionApp).mockClear();
  vi.unstubAllEnvs();
  vi.mocked(armExists).mockResolvedValue(false);
  vi.mocked(storageAccountNameAvailable).mockResolvedValue(true);
  vi.mocked(getEntraDomain).mockResolvedValue(null);
  vi.mocked(getExistingSP).mockReset().mockResolvedValue({ id: "sp-id" });
  vi.mocked(getAppNameByAppId).mockReset().mockResolvedValue("zp-acme-pipeline");
  vi.mocked(getUsageLocation).mockResolvedValue(null);
  vi.mocked(getResourceGroupLocation).mockResolvedValue(null);
  vi.mocked(listServiceLocations).mockResolvedValue([]);
  vi.mocked(verifyInstallerRedirects).mockReset().mockResolvedValue(true);
  vi.mocked(listLocations).mockResolvedValue([{ name: "australiaeast", displayName: "Australia East" }]);
  const offGraph = warn.mock.calls.filter(([message]) => String(message).includes("is not in stateGraph"));
  warn.mockRestore();
  expect(offGraph).toEqual([]);
});

it("draws the main line and a few ways back; skips, error and blocked are rules", () => {
  expect(canLifecycleTransition("blocked", "checking")).toBe(true);
  expect(canLifecycleTransition("blocked", "configure")).toBe(false); // Back from blocked, the first checks come first.
  expect(canLifecycleTransition("configure", "checking")).toBe(false); // Only blocked goes to checking.
  expect(canLifecycleTransition("configure", "running")).toBe(false); // A run starts from ready, not from configuring.
  expect(canLifecycleTransition("complete", "blocked")).toBe(true);
  expect(canLifecycleTransition("complete", "configure")).toBe(true);
  expect(canLifecycleTransition("checking", "configure")).toBe(true);
  // Skipping a step that is already satisfied, along the main line only.
  expect(canLifecycleTransition("checking", "complete")).toBe(true);
  expect(canLifecycleTransition("running", "configure")).toBe(false); // Only forward, and only drawn ways back.
  // A check that couldn't run, and back to the step once it is fixed.
  expect(canLifecycleTransition("configure", "error")).toBe(true);
  expect(canLifecycleTransition("error", "permissions")).toBe(true);
  expect(canLifecycleTransition("error", "checking")).toBe(false);
});

function completePrerequisites(store: ReturnType<typeof createAppContext>) {
  const complete = { currentBaseCardStatus: "complete", currentStatus: "complete" } as const;
  store.update("azure_login_v2", { ...complete, title: "Azure login 2", azureTenantId: "tenant", azureAccount: { homeAccountId: "home", tenantId: "tenant" } as never });
  store.update("repo_v2", { ...complete, title: "Repo 2", githubRepository: { account: { login: "org", id: 1 }, repository: { id: 2, name: "repo" }, environment: { id: 3, name: "dev" } } as never });
  store.update("azure_subscription_v2", { ...complete, title: "Subscription 2", azureSubscription: { id: "sub", displayName: "Sub", tenantId: "tenant" } });
  store.update("azure_app_registration_v2", { ...complete, title: "App registration 2", azureClientId: "client-id" });
}

it("loads available prerequisite data when unlocked and blocks again on undo", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  store.update("azure_app_registration_v2", {
    title: "App registration 2", currentBaseCardStatus: "ready", currentStatus: "configure", azureClientId: "client-id",
  });
  vi.mocked(listLocations).mockClear();
  const { card, unmount } = await render(store);
  try {
    expect(card().baseCardContext.lifecycle).toBe("blocked");
    expect(card().azureAccount).toBeNull();
    await act(async () => card().baseCardContext.setForceUnlocked!(true));
    await vi.waitFor(() => expect(listLocations).toHaveBeenCalled());
    expect(card().subscriptionId).toBe("sub");
    expect(card().baseCardContext.unmetCardPrerequisites).toContain("azure_app_registration_v2");
    expect(store.getSnapshot()).not.toHaveProperty("prerequisiteOverrides");
    await act(async () => card().baseCardContext.setForceUnlocked!(false));
    expect(card().baseCardContext.lifecycle).toBe("blocked");
  } finally {
    await unmount();
  }
});

it("keeps provisioning disabled when unlocked without prerequisite data", async () => {
  const { card, unmount } = await render(createAppContext());
  try {
    await act(async () => card().baseCardContext.setForceUnlocked!(true));
    expect(card().azureAccount).toBeNull();
    expect(card().runAllowed).toBe(false);
  } finally {
    await unmount();
  }
});

it("publishes the private site URL after a failed lookup is retried", async () => {
  githubValues.current = { NAME: "acme" };
  vi.stubEnv("BASE_URL", "/another/path/");
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(getStaticWebsiteUrl).mockRejectedValueOnce(new Error("lookup failed")).mockResolvedValue("https://private.example/");
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.siteUrlError).toBe(true));
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ siteBaseUrl: undefined });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("Access operation failed"), expect.objectContaining({
      operation: "check", correlationId: expect.stringMatching(/^[a-f0-9]{32}$/),
    }));
    await act(async () => card().frontend.retrySiteUrl());
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({ siteBaseUrl: "https://private.example/another/path/" }));
    vi.mocked(getStaticWebsiteUrl).mockRejectedValueOnce(new Error("recheck failed"));
    await act(async () => card().frontend.retrySiteUrl());
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({ siteBaseUrl: undefined }));
  } finally {
    await unmount();
    error.mockRestore();
  }
});

it("publishes the saved backend URL after reload and clears it when removed or blocked", async () => {
  githubValues.current = { NAME: "acme", VITE_API_URL: "https://custom-api.azurewebsites.net" };
  vi.stubEnv("VITE_API_URL", "https://wrong.example");
  const store = createAppContext();
  completePrerequisites(store);
  const { rerender, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({ apiUrl: "https://custom-api.azurewebsites.net" }));
    githubValues.current = { NAME: "acme" };
    await rerender();
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({ apiUrl: undefined }));
    githubValues.current = { NAME: "acme", VITE_API_URL: "https://replacement.azurewebsites.net" };
    await rerender();
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({ apiUrl: "https://replacement.azurewebsites.net" }));
    await act(async () => store.update("repo_v2", { currentBaseCardStatus: "ready", currentStatus: "ready" }));
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({ apiUrl: undefined }));
  } finally {
    await unmount();
  }
});

it("publishes a newly provisioned backend URL without leaking its result to another environment", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().backend.functionApp.name).not.toBe(""));
    const expectedUrl = `https://${card().backend.functionApp.name}.azurewebsites.net`;
    const outputs: Record<string, unknown> = {
      storage: { group: "zp-acme-rg" },
      wps: { group: "zp-acme-rg" },
      plan: { group: "zp-acme-rg" },
      pipelineApp: { appId: "pipeline-client" },
      appins: "connection-string",
    };
    await act(async () => card().backend.provisioning.onComplete!(<T,>(key: string) => outputs[key] as T));
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({ apiUrl: expectedUrl }));
    expect(githubValues.current.VITE_API_URL).toBeUndefined();

    const repo = store.getSnapshot().cards.repo_v2;
    if (!repo?.initialised || !repo.githubRepository) throw new Error("Repository prerequisite is unavailable");
    const nextTarget = { ...repo.githubRepository, environment: { ...repo.githubRepository.environment, id: 4, name: "prod" } };
    githubValues.current = { ...githubValues.current, VITE_API_URL: "https://production-api.azurewebsites.net" };
    await act(async () => store.update("repo_v2", {
      title: repo.title, currentBaseCardStatus: "complete", currentStatus: "complete", githubRepository: nextTarget,
    }));
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({ apiUrl: "https://production-api.azurewebsites.net" }));
    expect(card().backend.result).toBeNull();
  } finally {
    await unmount();
  }
});

it("asks for the prerequisite variables before the resource names", async () => {
  githubValues.current = { NAME: "acme" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("configure"));
    expect(card().baseCardContext.summary).toBe(`Set ${card().missing.join(", ")}`);
    expect(card().runAllowed).toBe(false);
  } finally {
    await unmount();
  }
});

it("waits for the company code before looking up the private resource group", async () => {
  githubValues.current = { DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    expect(card().frontend.resourceGroupName).toBe("");
    expect(card().backend.storage.name).toBe("");
    expect(card().backend.webPubSub.name).toBe("");
    expect(card().groups.some((group) => group.id === "private")).toBe(false);
    expect(vi.mocked(resourceGroupExists).mock.calls.every((call) => !!call[2])).toBe(true);
  } finally {
    await unmount();
  }
});

it("reads its target from the prerequisites and is ready to create", async () => {
  githubValues.current = { NAME: "acme", DNS: "Acme.Example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("ready"));
    await vi.waitFor(() => expect(card().locations).toHaveLength(1)); // The region list doesn't hold the card back.
    expect(card().baseCardContext.unmetCardPrerequisites).toEqual([]);
    expect(card()).toMatchObject({ subscriptionId: "sub", tenantId: "tenant", corpName: "acme", dnsName: "acme.example", missing: [] });
    expect(card().baseCardContext.summary).toBe("Ready to create");
    expect(card().runLabel).toBe("Create private hosting environment");
    expect(card().baseCardContext.lifecycle).toBe("ready");
    expect(card().runAllowed).toBe(true);
    expect(card().buttonMessage).toBeNull(); // Nothing holds the run back, so the button reads as usual.

    // An open name is a draft: back to configuring until it is confirmed or undone.
    act(() => card().setEditingName("storage"));
    expect(card().baseCardContext.stateMachine?.currentState).toBe("configure");
    expect(card()).toMatchObject({ runAllowed: false, buttonMessage: "Confirm or undo the open edit first", buttonBusy: false });
    act(() => card().setEditingName(null));
    expect(card().baseCardContext.stateMachine?.currentState).toBe("ready");
  } finally {
    await unmount();
  }
});

it("uses the company code for both private provisioning parts and updates it when the code changes", async () => {
  githubValues.current = { NAME: "Acme Ltd", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, rerender, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.resourceGroupName).toBe("zp-acme-ltd-rg"));
    expect(card().frontend.lawName).toBe("zp-acme-ltd-law");
    expect(card().frontend.siteStorage.name).toBe("zpacmeltdpvtweb");
    expect(card().backend.storage.name).toBe("zpacmeltdapi");
    expect(card().backend.webPubSub.name).toBe("zp-acme-ltd-pub");
    expect(card().backend.functionApp.name).toBe("zp-acme-ltd-app");
    expect(card().backend.appInsightsName).toBe("zp-acme-ltd-ai");
    expect(card().backend.pipelineAppName).toBe("zp-acme-ltd-pipeline");
    expect(card().groups.find((group) => group.id === "private")?.name).toBe("zp-acme-ltd-rg");
    const labels = [...card().provisioning.plan.tasks.values()].map((task) => task.def.label);
    expect(labels).toContain("Create Log Analytics workspace zp-acme-ltd-law");
    expect(labels).toContain("Create Application Insights zp-acme-ltd-ai");
    expect(labels).toContain("Create app registration zp-acme-ltd-pipeline");
    const privateGroupTasks = () => [...card().provisioning.plan.tasks.keys()].filter((id) => id.includes("/resourceGroups/zp-"));
    expect(privateGroupTasks().every((id) => id.includes("/resourceGroups/zp-acme-ltd-rg"))).toBe(true);
    expect(privateGroupTasks().length).toBeGreaterThan(0);

    githubValues.current = { ...githubValues.current, NAME: "other" };
    await rerender();
    expect(card().frontend.resourceGroupName).toBe("zp-other-rg");
    expect(card().frontend.lawName).toBe("zp-other-law");
    expect(card().frontend.siteStorage.name).toBe("zpotherpvtweb");
    expect(card().backend.storage.name).toBe("zpotherapi");
    expect(card().backend.webPubSub.name).toBe("zp-other-pub");
    expect(card().backend.functionApp.name).toBe("zp-other-app");
    expect(card().backend.appInsightsName).toBe("zp-other-ai");
    expect(card().backend.pipelineAppName).toBe("zp-other-pipeline");
    expect(privateGroupTasks().every((id) => id.includes("/resourceGroups/zp-other-rg"))).toBe(true);

    githubValues.current = { ...githubValues.current, API_STORAGE_ACCOUNT: "customapi", WEBPUBSUB_ENDPOINT: "customrelay.webpubsub.azure.com" };
    await rerender();
    expect(card().backend.storage.name).toBe("customapi");
    expect(card().backend.webPubSub.name).toBe("customrelay");
  } finally {
    await unmount();
  }
});

it("does not mark a pipeline registration with a different name as the requested app", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", WEBPUBSUB_CLIENT_ID: "old-client" };
  vi.mocked(getAppNameByAppId).mockResolvedValue("old-pipeline");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(getAppNameByAppId).toHaveBeenCalledWith(expect.anything(), "old-client", "tenant", expect.any(AbortSignal)));
    await vi.waitFor(() => expect(rows(card()).find((row) => row.key === "pipelineApp")).toMatchObject({
      name: "zp-acme-pipeline", exists: false, checking: undefined,
    }));
  } finally {
    await unmount();
  }
});

it("reports a failed pipeline identity check rather than marking the setup complete", async () => {
  githubValues.current = {
    NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", TF_STATE_STORAGE_ACCOUNT: "acmestate", VITE_AZURE_CLIENT_ID: "installer",
    ...Object.fromEntries(DEPLOYMENT_TERMINAL_KEYS.map((key) => [key, "saved"])),
  };
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(getEntraDomain).mockResolvedValue({ isVerified: true } as never);
  vi.mocked(getAppNameByAppId).mockRejectedValue(new Error("lookup failed"));
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("error"));
    expect(card().identityCheckError).toBe(true);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining("Access operation failed"), expect.objectContaining({
      operation: "check", kind: "unknown", correlationId: expect.stringMatching(/^[a-f0-9]{32}$/),
    }));
    expect(rows(card()).find((row) => row.key === "pipelineApp")).toMatchObject({ exists: false, readError: true });
  } finally {
    await unmount();
    logged.mockRestore();
  }
});

it("blocks a private resource name already used in a different resource group", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  vi.mocked(findStorageAccountGroup).mockImplementation(async (_account, _subscription, name) =>
    name === "zpacmepvtweb" ? "another-group" : null);
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().nameProblem).toContain("is taken somewhere in Azure"));
    expect(card().runAllowed).toBe(false);
  } finally {
    await unmount();
  }
});

it("reports a private resource group conflict found after the name check", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().runAllowed).toBe(true));
    const task = [...card().provisioning.plan.tasks.values()].find(
      (item) => item.moduleId === "private_frontend_infra" && item.def.key === "webStorage",
    );
    expect(task).toBeDefined();
    vi.mocked(findStorageAccountGroup).mockResolvedValue("other-rg");
    await expect(task!.def.run({ output: () => { throw new Error("unexpected output"); } }))
      .rejects.toThrow("is taken somewhere in Azure");
  } finally {
    await unmount();
  }
});

it("isn't complete while Azure lacks some of a saved setup's resources", async () => {
  // GitHub holds every result and the roles check out, but Azure has no DNS zone, Web PubSub or Function App group.
  githubValues.current = {
    NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", TF_STATE_STORAGE_ACCOUNT: "acmestate", VITE_AZURE_CLIENT_ID: "installer",
    ...Object.fromEntries(DEPLOYMENT_TERMINAL_KEYS.map((key) => [key, "saved"])),
  };
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(getFunctionAppPrincipalId).mockResolvedValue("function-app-id");
  vi.mocked(getEntraDomain).mockResolvedValue({ isVerified: true } as never);
  const store = createAppContext();
  completePrerequisites(store);
  const { card, lifecycles, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(rows(card()).some((row) => row.checking)).toBe(false));
    expect(card().createDomain.done).toBe(true);
    // Every identity is there, but the resources aren't, so there are no roles to check yet.
    expect(accessChecks.roles).toBe(0);
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("ready"));
    expect(card().baseCardContext.summary).toBe("Some of the setup is missing — re-run");
    expect(card().runLabel).toBe("Re-run");

    // Start over looks the resources up again, but the first checks are done: the card stays out of loading.
    lifecycles.length = 0;
    await act(async () => card().reset());
    await vi.waitFor(() => expect(rows(card()).some((row) => row.checking)).toBe(false));
    expect(lifecycles).toContain("ready");
    expect(lifecycles).not.toContain("loading");

    // Picking another subscription leaves that card unsaved until it is saved: this card is blocked, then checks again.
    lifecycles.length = 0;
    await act(async () => store.update("azure_subscription_v2", {
      currentBaseCardStatus: "ready", currentStatus: "unsaved", title: "Subscription 2", azureSubscription: { id: "other", displayName: "Other", tenantId: "tenant" },
    }));
    expect(card().baseCardContext.stateMachine?.currentState).toBe("blocked");
    await act(async () => store.update("azure_subscription_v2", {
      currentBaseCardStatus: "complete", currentStatus: "complete", title: "Subscription 2", azureSubscription: { id: "other", displayName: "Other", tenantId: "tenant" },
    }));
    expect(lifecycles).toContain("loading");
  } finally {
    await unmount();
  }
});

it("keeps failed resource reads distinct from missing resources and saved results", async () => {
  localStorage.clear();
  githubValues.current = {
    NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", TF_STATE_STORAGE_ACCOUNT: "acmestate", VITE_AZURE_CLIENT_ID: "installer",
    ...Object.fromEntries(DEPLOYMENT_TERMINAL_KEYS.map((key) => [key, "saved"])),
  };
  vi.mocked(resourceGroupExists).mockRejectedValue(new Error("sensitive read failure"));
  vi.mocked(armExists).mockRejectedValue(new Error("sensitive read failure"));
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(getFunctionAppPrincipalId).mockResolvedValue("function-app-id");
  vi.mocked(getEntraDomain).mockResolvedValue({ isVerified: true } as never);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const store = createAppContext();
  completePrerequisites(store);
  const repo = store.getSnapshot().cards.repo_v2;
  githubTarget.current = repo?.initialised ? repo.githubRepository : null;
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().inventoryError).toBe(true));
    expect(card().frontend.resourceCheckError).toBe(true);
    expect(rows(card()).some((row) => row.readError)).toBe(true);
    expect(card().baseCardContext.stateMachine?.currentState).toBe("error");
    expect(card().frontend.done).toBe(false);
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive read failure");
    vi.mocked(resourceGroupExists).mockResolvedValue(true);
    vi.mocked(armExists).mockResolvedValue(false);
    await act(async () => card().refresh());
    await vi.waitFor(() => expect(card().inventoryError).toBe(false));
    expect(card().frontend.resourceCheckError).toBe(false);
  } finally {
    await unmount();
    localStorage.clear();
    log.mockRestore();
  }
});

it("does not treat a saved domain result as verified after its status read fails", async () => {
  localStorage.clear();
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  vi.mocked(getEntraDomain).mockResolvedValue({ isVerified: true } as never);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const store = createAppContext();
  completePrerequisites(store);
  const { card, queryClient, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().createDomain.done).toBe(true));
    await act(async () => card().createDomain.provisioning.onComplete!());
    expect(card().createDomain.done).toBe(true);

    vi.mocked(getEntraDomain).mockRejectedValue(new Error("sensitive domain read failure"));
    await act(async () => queryClient.invalidateQueries({ queryKey: ["core_infra_v2", "domain-status"] }));
    await vi.waitFor(() => expect(card().createDomain.checkStatusError).toBeTruthy());
    expect(card().createDomain.done).toBe(false);
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive domain read failure");
  } finally {
    await unmount();
    localStorage.clear();
    log.mockRestore();
  }
});

const japanAndAustralia = [{ name: "australiaeast", displayName: "Australia East" }, { name: "japaneast", displayName: "Japan East" }];

it("suggests the region for the signed-in user's country and runs once one is saved", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example" };
  vi.mocked(listLocations).mockResolvedValue(japanAndAustralia);
  let answer = (country: string) => void country;
  vi.mocked(getUsageLocation).mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, rerender, unmount } = await render(store);
  try {
    // Nothing is suggested before the country loads.
    await vi.waitFor(() => expect(card().buttonMessage).toBe("Checking the Azure region"));
    expect(card()).toMatchObject({ runAllowed: false, suggestedLocation: null, missing: [] });
    await act(async () => answer("JP"));
    await vi.waitFor(() => expect(card()).toMatchObject({ suggestedLocation: "japaneast", missing: ["Location"], runAllowed: false }));
    expect(card().baseCardContext.summary).toBe("Set Location");

    githubValues.current = { ...githubValues.current, AZURE_LOCATION: "australiaeast" };
    await rerender();
    expect(card()).toMatchObject({ location: "australiaeast", suggestedLocation: null, missing: [], runAllowed: true });
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ location: "australiaeast" });
  } finally {
    await unmount();
  }
});

it("warns, without holding the run, when the setup's groups are in another region", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "japaneast" };
  vi.mocked(listLocations).mockResolvedValue(japanAndAustralia);
  vi.mocked(getResourceGroupLocation).mockImplementation(async (_account, _subscription, name) => name === "zbcore-acme-rg" ? "australiaeast" : "japaneast");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, rerender, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card()).toMatchObject({ otherRegions: ["australiaeast"], runAllowed: true }));
    // A display name matches the same region.
    githubValues.current = { ...githubValues.current, AZURE_LOCATION: "Australia East" };
    await rerender();
    expect(card().otherRegions).toEqual(["japaneast"]);
    vi.mocked(getResourceGroupLocation).mockRejectedValue(new Error("403"));
    await act(async () => card().reset());
    await vi.waitFor(() => expect(card()).toMatchObject({ otherRegions: [], runAllowed: true }));
  } finally {
    await unmount();
  }
});

it("keeps a started run in its region until it is started over", () => {
  const started = reducer(initialState, { type: "run-started", location: "japaneast" });
  expect(started.runLocation).toBe("japaneast");
  expect(reducer(started, { type: "run-reset" }).runLocation).toBeNull();
});

it("picks the location from a list in Prerequisites, filled in but not saved", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example" };
  vi.mocked(listLocations).mockResolvedValue(japanAndAustralia);
  vi.mocked(getUsageLocation).mockResolvedValue("JP");
  vi.mocked(getResourceGroupLocation).mockResolvedValue("australiaeast");
  const store = createAppContext();
  completePrerequisites(store);
  const repo = store.getSnapshot().cards.repo_v2;
  githubTarget.current = repo?.initialised ? repo.githubRepository : null;
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const field = () => container.querySelector<HTMLInputElement>("#variable-AZURE_LOCATION");
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CoreInfraV2 appCtx={store} /></QueryClientProvider>
      </ThemeProvider>));
    if (!field()) await act(async () => container.querySelector<HTMLButtonElement>("h3 button")!.click());
    await vi.waitFor(() => expect(field()?.value).toBe("Japan East"));
    const button = [...container.querySelectorAll("button")].find((candidate) => candidate.textContent === "Set the GitHub settings first");
    expect(button?.disabled).toBe(true);
    expect(container.textContent).toContain("Existing resource groups are in Australia East, but Location is Japan East.");
    await act(async () => field()!.closest(".MuiAutocomplete-root")!.querySelector<HTMLButtonElement>('button[aria-label="Open"]')!.click());
    expect([...document.querySelectorAll('[role="option"]')].map((option) => option.textContent)).toEqual(["Australia East (australiaeast)", "Japan East (japaneast)"]);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("lists only the regions with Web PubSub and Flex Consumption, or all of them when that can't be read", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example" };
  vi.mocked(listLocations).mockResolvedValue([...japanAndAustralia, { name: "uksouth", displayName: "UK South" }]);
  vi.mocked(getUsageLocation).mockResolvedValue("JP");
  vi.mocked(listServiceLocations).mockImplementation(async (_account, _subscription, service) =>
    "appServiceSku" in service ? ["australiaeast", "uksouth"] : ["australiaeast", "japaneast"]);
  const names = async () => {
    const store = createAppContext();
    completePrerequisites(store);
    const { card, unmount } = await render(store);
    try {
      await vi.waitFor(() => expect(card().suggestedLocation).not.toBeNull());
      return { names: card().locations.map(({ name }) => name), location: card().location };
    } finally {
      await unmount();
    }
  };
  // Japan East has no Flex Consumption here.
  expect(await names()).toEqual({ names: ["australiaeast"], location: "australiaeast" });
  vi.mocked(listServiceLocations).mockRejectedValue(new Error("403"));
  expect(await names()).toEqual({ names: ["australiaeast", "japaneast", "uksouth"], location: "japaneast" });
});

it("falls back to the default region when the country can't be read", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example" };
  vi.mocked(listLocations).mockResolvedValue(japanAndAustralia);
  vi.mocked(getUsageLocation).mockRejectedValue(new Error("403"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card()).toMatchObject({ suggestedLocation: "australiaeast" }));
  } finally {
    await unmount();
  }
});

const statusInput = (overrides: Partial<StatusInput> = {}): StatusInput => ({
  prerequisitesMet: true, pendingCardPrereqIds: [], blockedSummary: "Azure login 2 (azure_login_v2)", runningTask: null, waitingTask: null, failedTask: null, configured: true,
  accessStatus: "ready", registeringProviders: false, variablesLoading: false, rolesError: false, missingSettings: [],
  nameProblem: null, nameChecking: false, locationChecking: false, setupMissing: false, runFinished: false, verifying: false, done: false,
  ...overrides,
});

it("remembers the first check until the card is blocked again", () => {
  const checked = reducer(initialState, { type: "first-check-finished" });
  expect(reducer(checked, { type: "first-check-finished" })).toBe(checked);

  const recheck = statusInput({ accessStatus: "checking" });
  expect(deriveStatus(initialState, recheck)).toMatchObject({ lifecycle: "checking", summary: "Checking Azure resource access", buttonMessage: null });
  // After the first check a recheck stays on the names and says so on the button.
  expect(deriveStatus(checked, recheck)).toMatchObject({ lifecycle: "configure", summary: "Checking Azure resource access", buttonMessage: "Checking Azure resource access" });
  // Being blocked forgets it: once the prerequisites are back, the card checks from the start.
  expect(deriveStatus(reducer(checked, { type: "blocked" }), recheck)).toMatchObject({ lifecycle: "checking" });
});

it("puts the summary and the button message for each step in one place", () => {
  const checked = reducer(initialState, { type: "first-check-finished" });
  expect(deriveStatus(checked, statusInput({ prerequisitesMet: false }))).toMatchObject({ lifecycle: "blocked", summary: "Azure login 2 (azure_login_v2)" });
  expect(deriveStatus(checked, statusInput({ pendingCardPrereqIds: ["repo_v2"] }))).toMatchObject({ lifecycle: "checking", firstCheckDone: false });
  expect(deriveStatus(checked, statusInput({ missingSettings: ["Company code"] }))).toMatchObject({ lifecycle: "configure", summary: "Set Company code", buttonMessage: "Set the GitHub settings first" });
  // Missing access comes first on the main line, before the settings.
  expect(deriveStatus(checked, statusInput({ missingSettings: ["Company code"], accessStatus: "warning" }))).toMatchObject({ lifecycle: "permissions" });
  expect(deriveStatus(checked, statusInput({}))).toMatchObject({ lifecycle: "ready", summary: "Ready to create", buttonMessage: null });
  expect(deriveStatus(checked, statusInput({ nameChecking: true }))).toMatchObject({ lifecycle: "configure", buttonMessage: "Checking a resource name", buttonBusy: true });
  expect(deriveStatus(checked, statusInput({ locationChecking: true }))).toMatchObject({ lifecycle: "configure", buttonMessage: "Checking the Azure region", buttonBusy: true });
  expect(deriveStatus(checked, statusInput({ nameProblem: "Name taken" }))).toMatchObject({ lifecycle: "configure", summary: "Name taken", buttonMessage: "Fix the resource name first" });
  expect(deriveStatus(checked, statusInput({ accessStatus: "error" }))).toMatchObject({ lifecycle: "error", summary: "Couldn't check Azure access" });
  expect(deriveStatus(checked, statusInput({ verifying: true }))).toMatchObject({ lifecycle: "verifying", summary: "Checking the saved setup", buttonMessage: "Checking the saved setup" });
  // A run that finished is complete straight away, before GitHub holds its results.
  expect(deriveStatus(checked, statusInput({ runFinished: true }))).toMatchObject({ lifecycle: "complete", summary: "Complete" });
  expect(deriveStatus(checked, statusInput({ runFinished: true, verificationPending: true, setupMissing: true }))).toMatchObject({ lifecycle: "complete", runLabel: "Re-run" });
  expect(deriveStatus(checked, statusInput({ runFinished: true, verificationPending: true, verifying: true }))).toMatchObject({ lifecycle: "complete" });
  expect(deriveStatus(checked, statusInput({ runningTask: "Create storage" }))).toMatchObject({ lifecycle: "running", summary: "Create storage", buttonMessage: null });
  expect(deriveStatus(checked, statusInput({ done: true }))).toMatchObject({ lifecycle: "complete", summary: "Complete" });
});

it("allows dependent cards to progress after successful updates even when verification reads fail", () => {
  const checked = reducer(initialState, { type: "first-check-finished" });
  const input = statusInput({ runFinished: true, verificationError: true, rolesError: true, setupMissing: true, accessStatus: "error", manualVerification: true });
  expect(deriveStatus(checked, input)).toMatchObject({ lifecycle: "complete", summary: "Complete — verify manually" });
  expect(deriveStatus(checked, { ...input, failedTask: "Create Function App" })).toMatchObject({ lifecycle: "error" });
});

it("publishes card completion to AppContext when updates succeeded but verification is manual", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const repo = store.getSnapshot().cards.repo_v2;
  githubTarget.current = repo?.initialised ? repo.githubRepository : null;
  const provision = vi.spyOn(provisioningHooks, "useProvisioning").mockImplementation((modules) => {
    const plan = buildPlan(modules);
    const state = initialPlanState(plan);
    for (const task of Object.values(state)) {
      task.status = "completed";
      task.verification = "manual";
    }
    return {
      plan, state, started: true, running: false, rechecking: false,
      progress: { total: plan.tasks.size, settled: plan.tasks.size, running: 0, actionRequired: 0, failed: 0 },
      run: vi.fn(async () => true), retry: vi.fn(async () => true), reset: vi.fn(), recheck: vi.fn(async () => {}),
    };
  });
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
    expect(card().baseCardContext.summary).toBe("Complete — verify manually");
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "complete", currentStatus: "complete" });
  } finally {
    await unmount();
    provision.mockRestore();
  }
});

it("retains the actual site URL from a successful update when subsequent Azure reads cannot confirm it", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.resourceGroupName).not.toBe(""));
    const outputs: Record<string, unknown> = {
      webStorage: { group: card().frontend.resourceGroupName },
      installerApp: { clientId: "installer", siteBaseUrl: "https://private.example/core/" },
    };
    await act(async () => card().frontend.provisioning.onComplete!(<T,>(key: string) => outputs[key] as T));
    await vi.waitFor(() => expect(card().frontend.siteBaseUrl).toBe("https://private.example/core/"));
    expect(card().frontend.done).toBe(false);
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ siteBaseUrl: "https://private.example/core/" });
  } finally {
    await unmount();
  }
});

it("configures terminal CORS for the current browser origin and the private site's origin", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    const task = card().backend.provisioning.tasks.find((task) => task.key === "app");
    if (!task) throw new Error("Backend Function App task is unavailable");
    await task.run({ output: <T,>() => ({ group: "zp-acme-rg" }) as T });
    expect(ensureFlexFunctionApp).toHaveBeenCalledWith(
      expect.anything(), "sub", "zp-acme-rg", card().backend.functionApp.name,
      "australiaeast", expect.any(String), expect.any(String),
      expect.objectContaining({
        ALLOWED_ORIGINS: [window.location.origin, "https://www.acme.example", "https://acme.example", "https://private.example"].join(","),
      }),
      [window.location.origin, "https://www.acme.example", "https://acme.example", "https://private.example"],
      "tenant",
    );
  } finally {
    await unmount();
  }
});

it.each([
  ["https://first.z8.web.core.windows.net/core/", false],
  ["https://second.z9.web.core.windows.net/another/path/", true],
  [`${window.location.origin}/site/`, false],
])("configures Blob CORS for the hosting and deployment origins %s", async (siteUrl, enableFirst) => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.resourceGroupName).not.toBe(""));
    vi.mocked(getStaticWebsiteUrl).mockReset().mockResolvedValue(siteUrl);
    if (enableFirst) vi.mocked(getStaticWebsiteUrl).mockResolvedValueOnce(null);
    const task = card().frontend.provisioning.tasks.find((task) => task.key === "webBlob")!;
    const outcome = await task.run({ output: <T,>() => ({ group: "hosting-rg" }) as T });
    const origins = [...new Set([new URL(siteUrl).origin, window.location.origin])];
    expect(ensureBlobServiceProperties).toHaveBeenCalledTimes(enableFirst ? 2 : 1);
    if (enableFirst) expect(vi.mocked(ensureBlobServiceProperties).mock.calls[0][4]).toEqual([window.location.origin]);
    expect(ensureBlobServiceProperties).toHaveBeenLastCalledWith(
      expect.anything(), "sub", "hosting-rg", card().frontend.siteStorage.name, origins, "tenant",
    );
    expect(outcome).toMatchObject({ status: "completed", detail: origins.join(", ") });
    const response = (allowedOrigins: string[]) => new Response(JSON.stringify({
      properties: {
        staticWebsite: { enabled: true, indexDocument: "index.html", errorDocument404Path: "index.html" },
        cors: { corsRules: [{
          allowedOrigins, allowedMethods: ["GET", "HEAD", "OPTIONS", "PUT"],
          allowedHeaders: ["*"], exposedHeaders: ["*"], maxAgeInSeconds: 3600,
        }] },
      },
    }), { status: 200 });
    const read = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(response(origins))
      .mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response([new URL(siteUrl).origin]))
      .mockResolvedValueOnce(response([window.location.origin]));
    try {
      const context = { correlationId: "1234567890abcdef1234567890abcdef", output: <T,>() => ({ group: "hosting-rg" }) as T };
      await expect(task.verify!(context, outcome)).resolves.toBe(true);
      await expect(task.verify!(context, outcome)).resolves.toBe(false);
      if (origins.length === 2) {
        await expect(task.verify!(context, outcome)).resolves.toBe(false);
        await expect(task.verify!(context, outcome)).resolves.toBe(false);
      }
    } finally {
      read.mockRestore();
    }
  } finally {
    await unmount();
  }
});

it("fails explicitly when Azure still cannot provide the hosting endpoint", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.resourceGroupName).not.toBe(""));
    vi.mocked(getStaticWebsiteUrl).mockReset().mockResolvedValue(null);
    const task = card().frontend.provisioning.tasks.find((task) => task.key === "webBlob")!;
    await expect(task.run({ output: <T,>() => ({ group: "hosting-rg" }) as T })).rejects.toThrow("The site's web endpoint is not available yet");
    expect(ensureBlobServiceProperties).toHaveBeenCalledTimes(1);
    expect(vi.mocked(ensureBlobServiceProperties).mock.calls[0][4]).toEqual([window.location.origin]);
  } finally {
    await unmount();
  }
});

it("refreshes prerequisites and all verification from the heading instead of the prerequisite panel", async () => {
  accessChecks.creationWarning = true;
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const repo = store.getSnapshot().cards.repo_v2;
  githubTarget.current = repo?.initialised ? repo.githubRepository : null;
  const recheck = vi.fn(async () => {});
  const original = provisioningHooks.useProvisioning;
  const provision = vi.spyOn(provisioningHooks, "useProvisioning").mockImplementation((modules) => ({ ...original(modules), recheck }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["other-card"], "unchanged");
  client.setQueryData([cardId, "refresh-test"], "cached");
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}><QueryClientProvider client={client}><CoreInfraV2 appCtx={store} /></QueryClientProvider></ThemeProvider>,
    ));
    if (!container.querySelector('button[aria-label="Refresh prerequisites and verification"]')) {
      await act(async () => container.querySelector<HTMLButtonElement>("h3 button")!.click());
    }
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Refresh prerequisites and verification"]')!;
    expect(button).not.toBeNull();
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    expect(container.querySelector("#core-environment-v2-settings .refresh-button")).toBeNull();
    expect(container.querySelectorAll('[role="region"][aria-label="Prerequisites"]')).toHaveLength(1);
    const prerequisites = container.querySelector("#core-environment-v2-settings")!;
    expect(prerequisites.querySelector("input")).not.toBeNull();
    expect(prerequisites.textContent).toContain("Global Administrator");
    expect(prerequisites.textContent).toContain("microsoft.directory/applications/create");
    expect(prerequisites.textContent).toContain("Recheck Entra roles");
    expect(container.querySelector('[aria-controls="core-environment-v2-settings"]')?.getAttribute("aria-expanded")).toBe("true");
    await act(async () => button.click());
    expect(githubRefresh).toHaveBeenCalledTimes(1);
    expect(recheck).toHaveBeenCalledWith(expect.stringMatching(/^[0-9a-f]{32}$/), true);
    expect(client.getQueryState([cardId, "refresh-test"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["other-card"])?.isInvalidated).toBe(false);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    provision.mockRestore();
  }
});

it("reports a refresh failure without exposing raw errors", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const repo = store.getSnapshot().cards.repo_v2;
  githubTarget.current = repo?.initialised ? repo.githubRepository : null;
  const { card, queryClient, unmount } = await render(store);
  const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockRejectedValueOnce(new Error("sensitive response"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await act(async () => card().refresh());
    expect(card().refreshing).toBe(false);
    expect(card().refreshError).toEqual({ kind: "refresh_failed" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive response");
  } finally {
    await unmount();
    invalidate.mockRestore();
    log.mockRestore();
  }
});

it("keeps name-check exceptions out of the card context", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    vi.mocked(findStorageAccountGroup).mockRejectedValueOnce(new Error("sensitive name-check details"));
    await act(async () => {
      expect(await card().frontend.siteStorage.check("validname")).toBe(false);
    });
    expect(card().frontend.siteStorage.error).toEqual({ kind: "check_failed" });
    expect(JSON.stringify(card().frontend.siteStorage)).not.toContain("sensitive");
    expect(log).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ correlationId: expect.stringMatching(/^[0-9a-f]{32}$/) }));
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive");
  } finally {
    await unmount();
    log.mockRestore();
  }
});

it("sends missing access, an unchecked role and an unsaved result to their own states", () => {
  const checked = reducer(initialState, { type: "first-check-finished" });
  expect(deriveStatus(checked, statusInput({ accessStatus: "warning" })))
    .toMatchObject({ lifecycle: "permissions", summary: "Missing Azure permissions to continue", buttonMessage: "Grant the missing access first", buttonBusy: false });
  expect(deriveStatus(checked, statusInput({ accessStatus: "warning", registeringProviders: true })))
    .toMatchObject({ lifecycle: "permissions", buttonMessage: "Registering resource providers", buttonBusy: true });
  // A role check that couldn't run is an error to recheck, not a setup to re-run.
  expect(deriveStatus(checked, statusInput({ rolesError: true }))).toMatchObject({ lifecycle: "error", summary: "Couldn't check the roles the setup granted" });

  // A run whose results GitHub couldn't take is an error; saving them by hand completes it.
  const unsaved = reducer(checked, { type: "auto-save-failed" });
  expect(deriveStatus(unsaved, statusInput({ runFinished: true }))).toMatchObject({ lifecycle: "error", summary: "Couldn't save the results to GitHub — save them below" });
  expect(deriveStatus(unsaved, statusInput({ runFinished: true, done: true }))).toMatchObject({ lifecycle: "complete" });
  expect(reducer(unsaved, { type: "run-started", location: "australiaeast" }).autoSaveFailed).toBe(false);
});

it("counts a saved setup whose Function App has no identity as missing, not as a new setup", async () => {
  githubValues.current = {
    NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", TF_STATE_STORAGE_ACCOUNT: "acmestate", VITE_AZURE_CLIENT_ID: "installer",
    ...Object.fromEntries(DEPLOYMENT_TERMINAL_KEYS.map((key) => [key, "saved"])),
  };
  // Every resource is in Azure, but the Function App's managed identity isn't.
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(armExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findWebPubSubGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findFunctionAppGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findDnsZone).mockResolvedValue({ txtValues: [] } as never);
  vi.mocked(getEntraDomain).mockResolvedValue({ isVerified: true } as never);
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("ready"));
    expect(rows(card()).every((row) => row.exists)).toBe(true);
    expect(card().baseCardContext.summary).toBe("Some of the setup is missing — re-run");
  } finally {
    vi.mocked(resourceGroupExists).mockResolvedValue(false);
    vi.mocked(armExists).mockResolvedValue(false);
    vi.mocked(findStorageAccountGroup).mockResolvedValue(null);
    vi.mocked(findWebPubSubGroup).mockResolvedValue(null);
    vi.mocked(findFunctionAppGroup).mockResolvedValue(null);
    vi.mocked(findDnsZone).mockResolvedValue(null);
    vi.mocked(getEntraDomain).mockResolvedValue(null);
    await unmount();
  }
});

it("leaves complete for the step a changed domain or a removed company code needs", async () => {
  const saved = {
    NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", TF_STATE_STORAGE_ACCOUNT: "acmestate", VITE_AZURE_CLIENT_ID: "installer",
    ...Object.fromEntries(DEPLOYMENT_TERMINAL_KEYS.map((key) => [key, "saved"])),
  };
  githubValues.current = saved;
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(armExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findWebPubSubGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findFunctionAppGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findDnsZone).mockResolvedValue({ txtValues: [] } as never);
  vi.mocked(getEntraDomain).mockResolvedValue({ isVerified: true } as never);
  vi.mocked(getFunctionAppPrincipalId).mockResolvedValue("function-app-id");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, states, rerender, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("complete"));

    // Another domain in GitHub is a saved setup to verify again; Azure still holds it all here, so complete again.
    states.length = 0;
    githubValues.current = { ...saved, DNS: "globex.example" };
    await rerender();
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("complete"));
    expect(states).toContain("verifying");

    // A removed company code asks for it again.
    githubValues.current = { ...saved, NAME: "" };
    await rerender();
    expect(card().baseCardContext.stateMachine?.currentState).toBe("configure");
    expect(card().baseCardContext.summary).toMatch(/^Set /);
  } finally {
    await unmount();
  }
});

it("marks a saved sign-in app with incorrect redirects as mismatched and allows a re-run", async () => {
  githubValues.current = {
    NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", TF_STATE_STORAGE_ACCOUNT: "acmestate", VITE_AZURE_CLIENT_ID: "installer",
    ...Object.fromEntries(DEPLOYMENT_TERMINAL_KEYS.map((key) => [key, "saved"])),
  };
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(verifyInstallerRedirects).mockResolvedValue(false);
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.installerMismatch).toBe(true));
    expect(rows(card()).find((row) => row.key === "installerApp")).toMatchObject({ name: "Zeninstaller Private", exists: true, configurationMismatch: true });
    expect(card().baseCardContext.stateMachine?.currentState).toBe("ready");
    expect(card().runLabel).toBe("Re-run");
    expect(card().runAllowed).toBe(true);

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(
        <ThemeProvider theme={theme}>
          <ResourceGroupList groups={card().groups} provisioning={card().provisioning} title="Resources" editing={null} onEditingChange={() => {}} />
        </ThemeProvider>
      ));
      const cells = container.querySelectorAll("#resource-row-installerApp td");
      expect(cells[1].textContent).toContain("Zeninstaller Private");
      expect(cells[1].textContent).not.toContain("mismatch");
      expect(cells[2].textContent).toBe("Mismatch");
      const installerRow = rows(card()).find((row) => row.key === "installerApp")!;
      const state = Object.fromEntries(installerRow.taskIds.map((id) => [id, { status: "skipped" as const, attempts: 1, history: [] }]));
      await act(async () => root.render(
        <ThemeProvider theme={theme}>
          <ResourceGroupList groups={card().groups} provisioning={{ ...card().provisioning, started: true, running: false, state }} title="Resources" editing={null} onEditingChange={() => {}} />
        </ThemeProvider>
      ));
      expect(container.querySelectorAll("#resource-row-installerApp td")[2].textContent).toBe("Mismatch");
    } finally {
      await act(async () => root.unmount());
    }
  } finally {
    await unmount();
  }
});

it("detects site storage CORS drift on a saved setup and refresh without writing", async () => {
  githubValues.current = {
    NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", TF_STATE_STORAGE_ACCOUNT: "acmestate", VITE_AZURE_CLIENT_ID: "installer",
    ...Object.fromEntries(DEPLOYMENT_TERMINAL_KEYS.map((key) => [key, "saved"])),
  };
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(armExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findWebPubSubGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findFunctionAppGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(findDnsZone).mockResolvedValue({ txtValues: [] } as never);
  vi.mocked(getEntraDomain).mockResolvedValue({ isVerified: true } as never);
  vi.mocked(getFunctionAppPrincipalId).mockResolvedValue("function-app-id");
  const fetch = vi.mocked(globalThis.fetch);
  fetch.mockImplementation(async () => blobServiceResponse(["https://private.example"]));
  const store = createAppContext();
  completePrerequisites(store);
  const repo = store.getSnapshot().cards.repo_v2;
  githubTarget.current = repo?.initialised ? repo.githubRepository : null;
  const { card, unmount } = await render(store);
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await vi.waitFor(() => expect(card().frontend.siteStorageMismatch).toBe(true));
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("ready"));
    expect(card().runLabel).toBe("Re-run");
    const show = async (started: boolean) => {
      const row = rows(card()).find((item) => item.key === "siteStorage")!;
      const state = Object.fromEntries(row.taskIds.map((id) => [id, { status: "skipped" as const, attempts: 1, history: [], verification: "verified" as const }]));
      await act(async () => root.render(
        <ThemeProvider theme={theme}>
          <ResourceGroupList groups={card().groups} provisioning={{ ...card().provisioning, started, running: false, state }} title="Resources" editing={null} onEditingChange={() => {}} />
        </ThemeProvider>
      ));
      expect(container.querySelectorAll("#resource-row-siteStorage td")[2].textContent).toBe("Mismatch");
    };
    await show(false);
    await show(true);
    const row = rows(card()).find((item) => item.key === "siteStorage")!;
    const state = {
      [row.taskIds[0]]: { status: "skipped" as const, attempts: 1, history: [], verification: "verified" as const },
      [row.verificationTaskIds![0]]: { status: "completed" as const, attempts: 1, history: [], verification: "verified" as const },
    };
    const matchedGroups = card().groups.map((group) => ({
      ...group, rows: group.rows.map((item) => item.key === "siteStorage" ? { ...item, configurationMismatch: false } : item),
    }));
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <ResourceGroupList groups={matchedGroups} provisioning={{ ...card().provisioning, started: true, running: false, state }} title="Resources" editing={null} onEditingChange={() => {}} />
      </ThemeProvider>
    ));
    expect(container.querySelectorAll("#resource-row-siteStorage td")[2].textContent).toBe("Already exists");
    fetch.mockImplementation(async () => blobServiceResponse(["https://private.example", window.location.origin]));
    await act(async () => card().refresh());
    await vi.waitFor(() => expect(card().frontend.siteStorageMismatch).toBe(false));
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("complete"));
    fetch.mockImplementation(async () => blobServiceResponse(["https://private.example"]));
    await act(async () => card().refresh());
    await vi.waitFor(() => expect(card().frontend.siteStorageMismatch).toBe(true));
    expect(ensureBlobServiceProperties).not.toHaveBeenCalled();
    expect(fetch.mock.calls.every(([, options]) => options?.method === "GET")).toBe(true);
  } finally {
    await act(async () => root.unmount());
    await unmount();
  }
});

it("reports a failed site storage check rather than a mismatch and allows retry", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", VITE_AZURE_CLIENT_ID: "installer" };
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  const fetch = vi.mocked(globalThis.fetch);
  fetch.mockRejectedValue(new Error("access denied"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.siteStorageCheckError).toBe(true));
    expect(card().frontend.siteStorageMismatch).toBe(false);
    expect(card().baseCardContext.stateMachine?.currentState).toBe("error");
    fetch.mockImplementation(async () => blobServiceResponse(["https://private.example", window.location.origin]));
    await act(async () => card().frontend.retrySiteStorageCheck());
    await vi.waitFor(() => expect(card().frontend.siteStorageCheckError).toBe(false));
    expect(card().frontend.siteStorageMismatch).toBe(false);
  } finally {
    await unmount();
    log.mockRestore();
  }
});

it("checks site storage configuration in the account's actual resource group", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", VITE_AZURE_CLIENT_ID: "installer" };
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("existing-storage-rg");
  const fetch = vi.mocked(globalThis.fetch);
  fetch.mockImplementation(async () => blobServiceResponse(["https://private.example"]));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.siteStorageMismatch).toBe(true));
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/resourceGroups/existing-storage-rg/providers/Microsoft.Storage/storageAccounts/"),
      expect.objectContaining({ method: "GET" }),
    );
    expect(rows(card()).find((row) => row.key === "siteStorage")?.configurationMismatch).toBe(true);
  } finally {
    await unmount();
  }
});

it("does not claim completion when the sign-in registration check fails", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast", VITE_AZURE_CLIENT_ID: "installer" };
  vi.mocked(resourceGroupExists).mockResolvedValue(true);
  vi.mocked(findStorageAccountGroup).mockResolvedValue("zp-acme-rg");
  vi.mocked(verifyInstallerRedirects).mockRejectedValue(new Error("access denied"));
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().frontend.installerCheckError).toBe(true));
    expect(card().baseCardContext.stateMachine?.currentState).toBe("error");
  } finally {
    await unmount();
    logged.mockRestore();
  }
});

it("checks a name built from the company code for a duplicate and holds the run until it's changed", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example", AZURE_LOCATION: "australiaeast" };
  // Someone else holds the Terraform state account built from "acme".
  vi.mocked(storageAccountNameAvailable).mockImplementation(async (_account, _subscription, name) => !name.includes("acme"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().nameProblem).toMatch(/is taken somewhere in Azure/));
    expect(card().baseCardContext.stateMachine?.currentState).toBe("configure");
    expect(card()).toMatchObject({ runAllowed: false, buttonMessage: "Fix the resource name first" });
  } finally {
    await unmount();
  }
});

it("answers a company code or domain tried before from the cache", async () => {
  githubValues.current = { NAME: "acme", DNS: "acme.example" };
  const store = createAppContext();
  completePrerequisites(store);
  const { card, queryClient, rerender, unmount } = await render(store);
  const settled = () => vi.waitFor(() => expect(rows(card()).some((row) => row.checking) || card().createDomain.checkingStatus).toBe(false));
  try {
    await settled();
    githubValues.current = { NAME: "globex", DNS: "globex.example" };
    await rerender();
    await settled();
    const lookups = vi.mocked(resourceGroupExists).mock.calls.length + vi.mocked(getEntraDomain).mock.calls.length + vi.mocked(storageAccountNameAvailable).mock.calls.length;

    // Back to the first values: nothing is asked again.
    githubValues.current = { NAME: "acme", DNS: "acme.example" };
    await rerender();
    await settled();
    expect(vi.mocked(resourceGroupExists).mock.calls.length + vi.mocked(getEntraDomain).mock.calls.length + vi.mocked(storageAccountNameAvailable).mock.calls.length).toBe(lookups);
    const keyed = queryClient.getQueryCache().getAll().filter(({ queryKey }) =>
      queryKey[0] === "resource-name-usable" || (queryKey[0] === "core_infra_v2" && ["inventory", "domain-status", "frontend-exists"].includes(String(queryKey[1]))));
    expect(keyed.length).toBeGreaterThan(0);
    expect(keyed.every((query) => query.options.gcTime === Infinity)).toBe(true);
  } finally {
    await unmount();
  }
});
