/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken } from "../../../appContext";
import { AzureHttpError } from "../../../api/azureFetch";
import { useAzureSubscriptionV2, type UseAzureSubscriptionV2 } from "../useAzureSubscriptionV2";

const { listSubscriptions, useGithubVariablesV2 } = vi.hoisted(() => ({
  listSubscriptions: vi.fn(),
  useGithubVariablesV2: vi.fn(),
}));

vi.mock("../api", () => ({ listSubscriptions }));
vi.mock("../../../api/github", () => ({ createGithubApi: vi.fn(() => ({})) }));
vi.mock("../../../hooks/useGithubVariablesV2", () => ({ useGithubVariablesV2 }));

beforeEach(() => {
  vi.clearAllMocks();
  listSubscriptions.mockResolvedValue([{ id: "subscription-1", displayName: "Production", tenantId: "tenant-1" }]);
  useGithubVariablesV2.mockReturnValue({
    values: { AZURE_SUBSCRIPTION_ID: "subscription-1", AZURE_TENANT_ID: "tenant-1" },
    loading: false,
    refreshing: false,
    error: null,
    onRefresh: vi.fn(),
    onConfirmed: vi.fn(),
    api: {},
    target: null,
  });
});

function createReadyAppStore(subscription?: string) {
  const store = createAppContext(subscription ? { subscription } : undefined);
  store.update("azure_login_v2", {
    title: "Azure login 2",
    currentBaseCardStatus: "complete",
    currentStatus: "tenant-confirmed",
    azureAccount: {
      homeAccountId: "home",
      environment: "login.microsoftonline.com",
      tenantId: "tenant-1",
      localAccountId: "local",
      username: "org@example.com",
    },
    azureTenantId: "tenant-1",
  });
  store.update("github_login_v2", {
    title: "GitHub login 2",
    currentBaseCardStatus: "complete",
    currentStatus: "signed-in",
    githubAccount: { login: "owner" },
    githubToken: new SensitiveToken("token"),
    githubMode: "direct",
  });
  store.update("repo_v2", {
    title: "Repository & environment 2",
    currentBaseCardStatus: "complete",
    currentStatus: "complete",
    githubRepository: {
      account: { id: 1, login: "owner", type: "User", htmlUrl: "https://github.com/owner" },
      repository: { id: 2, name: "repo", htmlUrl: "https://github.com/owner/repo" },
      environment: { id: 3, name: "PROD", settingsUrl: "https://github.com/owner/repo/settings/environments/3/edit" },
    },
  });
  return store;
}

async function renderHook(store: ReturnType<typeof createReadyAppStore>) {
  let latest: UseAzureSubscriptionV2 | undefined;
  function Harness() { latest = useAzureSubscriptionV2(store); return null; }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return { getLatest: () => latest, unmount: () => act(async () => root.unmount()) };
}

it("publishes the saved subscription and preserves it when refresh fails", async () => {
  const store = createReadyAppStore();
  const hook = await renderHook(store);
  try {
    expect(Object.keys(hook.getLatest() ?? {})).toEqual(["baseCardContext", "privateContext"]);
    expect(hook.getLatest()?.baseCardContext).toMatchObject({ lifecycle: "complete" });
    expect(hook.getLatest()?.privateContext.subscriptions).toEqual([
      { id: "subscription-1", displayName: "Production", tenantId: "tenant-1" },
    ]);
    expect(hook.getLatest()?.privateContext).toMatchObject({ subscriptionsLoaded: true, subscriptionsRefreshing: false });
    expect(listSubscriptions).toHaveBeenCalledTimes(1);
    expect(hook.getLatest()?.privateContext.appContext.cards.azure_subscription_v2).toMatchObject({
      initialised: true,
      currentBaseCardStatus: "complete",
      currentStatus: "saved",
      azureSubscription: { id: "subscription-1", displayName: "Production", tenantId: "tenant-1" },
    });

    listSubscriptions.mockRejectedValueOnce(new Error("network unavailable"));
    await act(async () => {
      await hook.getLatest()?.privateContext.refreshSubscriptions();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(listSubscriptions).toHaveBeenCalledTimes(2);
    expect(hook.getLatest()?.privateContext.subscriptions).toEqual([
      { id: "subscription-1", displayName: "Production", tenantId: "tenant-1" },
    ]);
    expect(hook.getLatest()?.privateContext.subscriptionsRefreshError).toMatch(/Couldn't load subscriptions/);
    expect(hook.getLatest()?.baseCardContext.stateMachine?.currentState).toBe("saved");
  } finally {
    await hook.unmount();
  }
});

it("restores the V2 subscription from the initial URL params", async () => {
  listSubscriptions.mockResolvedValue([
    { id: "subscription-1", displayName: "Production", tenantId: "tenant-1" },
    { id: "subscription-2", displayName: "Testing", tenantId: "tenant-1" },
  ]);
  const store = createReadyAppStore("Testing");
  const hook = await renderHook(store);
  try {
    expect(hook.getLatest()?.privateContext.selectedSubscriptionId).toBe("subscription-2");
    expect(store.getSnapshot().urlParams.subscription).toBe("subscription-2");
  } finally {
    await hook.unmount();
  }
});

it("explains that an empty list may reflect missing subscription access", async () => {
  listSubscriptions.mockResolvedValue([]);
  const store = createReadyAppStore();
  const hook = await renderHook(store);
  try {
    expect(hook.getLatest()?.baseCardContext).toMatchObject({ lifecycle: "error" });
    expect(hook.getLatest()?.privateContext.subsError).toContain("No enabled subscriptions are available to this account in the selected tenant");
    expect(hook.getLatest()?.privateContext.showAccessGuidance).toBe(true);
    expect(store.getSnapshot().cards.azure_subscription_v2).toMatchObject({ azureSubscription: null });
  } finally {
    await hook.unmount();
  }
});

it.each([401, 403])("invalidates a saved selection when refresh returns %s and recovers after retry", async (status) => {
  const store = createReadyAppStore();
  const hook = await renderHook(store);
  try {
    expect(hook.getLatest()?.baseCardContext.lifecycle).toBe("complete");
    listSubscriptions.mockRejectedValueOnce(new AzureHttpError(status, `${status} forbidden`));
    await act(async () => {
      await hook.getLatest()?.privateContext.refreshSubscriptions();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(hook.getLatest()?.baseCardContext.lifecycle).toBe("error");
    expect(hook.getLatest()?.privateContext.subsError).toContain("could not verify your subscription access");
    expect(hook.getLatest()?.privateContext.subscriptions).toEqual([]);
    expect(hook.getLatest()?.privateContext.showAccessGuidance).toBe(status === 403);
    expect(store.getSnapshot().cards.azure_subscription_v2).toMatchObject({ azureSubscription: null });
    await act(async () => {
      await hook.getLatest()?.privateContext.refreshSubscriptions();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(hook.getLatest()?.baseCardContext.lifecycle).toBe("complete");
  } finally {
    await hook.unmount();
  }
});

