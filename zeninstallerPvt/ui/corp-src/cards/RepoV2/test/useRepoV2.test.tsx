/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken, type SharedCard } from "../../../appContext";
import RepoV2 from "../RepoV2";
import { useRepoV2, type UseRepoV2 } from "../useRepoV2";
import theme from "../../../theme";

const { api, createRepoApi } = vi.hoisted(() => {
  const api = {
    fetchOrgList: vi.fn(),
    fetchRepos: vi.fn(),
    checkTemplate: vi.fn(),
    fetchBranches: vi.fn(),
    fetchEnvs: vi.fn(),
    generateRepo: vi.fn(),
    createBranch: vi.fn(),
  };
  return { api, createRepoApi: vi.fn(() => api) };
});

vi.mock("../api", () => ({ createRepoApi }));

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.resetAllMocks();
  createRepoApi.mockReturnValue(api);
  api.fetchOrgList.mockResolvedValue([{ id: 1, login: "v2-user", type: "User" }]);
  api.fetchRepos.mockResolvedValue([{ id: 2, name: "test-repo" }]);
  api.checkTemplate.mockResolvedValue({ templateName: "ZenMe-AU/ZenbloxCore" });
  api.fetchBranches.mockResolvedValue([{ name: "PROD", commit: "abc", protected: false }]);
  api.fetchEnvs.mockResolvedValue([{ id: 3, name: "PROD", url: "https://example.test/env" }]);
});

function getPublishedRepo(store: ReturnType<typeof createAppContext>) {
  const entry = store.getSnapshot().cards.repo_v2;
  return entry?.initialised ? entry : undefined;
}

it("avoids redundant history updates while still correcting a changed browser URL", () => {
  const originalUrl = window.location.href;
  window.history.replaceState({}, "", "/core?repo=example#card");
  const store = createAppContext({ repo: "example" });
  const replaceState = vi.spyOn(window.history, "replaceState");
  try {
    store.updateUrl({ repo: "example" });
    expect(replaceState).not.toHaveBeenCalled();
    window.history.replaceState({}, "", "/core?repo=other#card");
    replaceState.mockClear();
    store.updateUrl({ repo: "example" });
    expect(replaceState).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe("?repo=example");
  } finally {
    replaceState.mockRestore();
    window.history.replaceState({}, "", originalUrl);
  }
});

async function waitFor(assertion: () => void) {
  const deadline = Date.now() + 2000;
  for (; ;) {
    try { assertion(); return; } catch (error) {
      if (Date.now() > deadline) throw error;
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    }
  }
}

it("renders the registered prerequisite through BaseCard while blocked", async () => {
  const store = createAppContext();
  store.update("github_login_v2", {
    title: "GitHub login 2",
    currentBaseCardStatus: "ready",
    currentStatus: "ready",
    githubAccount: null,
    githubToken: null,
    githubMode: null,
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <RepoV2 appCtx={store} />
        </ThemeProvider>
      </QueryClientProvider>
    ));
    await act(async () => container.querySelector<HTMLButtonElement>("#card-title-repo_v2 button")?.click());
    expect([...container.querySelectorAll("#card-content-repo_v2 button")].some((button) => button.textContent?.includes("GitHub login 2"))).toBe(true);
    expect(container.querySelector<HTMLButtonElement>('button[aria-label="Refresh GitHub Data"]')?.disabled).toBe(true);
  } finally {
    await act(async () => root.unmount());
  }
});

it.each([true, false])("refreshes from the card header with repository selected: %s", async (selected) => {
  const store = createAppContext(selected ? { account: "v2-user", repo: "test-repo", env: "PROD" } : {}, true);
  store.update("github_login_v2", {
    title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
    githubAccount: { login: "v2-user" }, githubToken: new SensitiveToken("token"), githubMode: "direct",
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <RepoV2 appCtx={store} />
        </ThemeProvider>
      </QueryClientProvider>,
    ));
    await waitFor(() => expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe(selected ? "complete" : "ready"));
    await act(async () => container.querySelector<HTMLButtonElement>("#card-title-repo_v2 button")?.click());
    const refresh = container.querySelector<HTMLButtonElement>('button[aria-label="Refresh GitHub Data"]');
    expect(refresh).toBeTruthy();
    expect(refresh?.disabled).toBe(false);
    expect(container.querySelector("#card-content-repo_v2")?.contains(refresh ?? null)).toBe(false);
    api.fetchOrgList.mockClear();
    api.fetchEnvs.mockClear();
    await act(async () => refresh?.click());
    await waitFor(() => expect(api.fetchOrgList).toHaveBeenCalled());
    expect(api.fetchEnvs).toHaveBeenCalledTimes(selected ? 1 : 0);
    expect(container.querySelector("#card-title-repo_v2 button")?.getAttribute("aria-expanded")).toBe("true");
  } finally {
    await act(async () => root.unmount());
    queryClient.clear();
  }
});

it("uses the V2 shared session, tracks its lifecycle, and clears selections on logout", async () => {
  const store = createAppContext();
  let latest: UseRepoV2 | undefined;
  function Harness() {
    const value = useRepoV2(store);
    useEffect(() => { latest = value; }, [value]);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
    expect(Object.keys(latest ?? {})).toEqual(["baseCardContext", "privateContext"]);
    expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("blocked");
    expect(latest?.baseCardContext.prerequisiteIds).toEqual(["github_login_v2"]);
    expect(latest?.baseCardContext.unmetCardPrerequisites).toEqual(["github_login_v2"]);
    expect(latest?.baseCardContext.stateMachine?.currentState).toBe("blocked");
    const token = new SensitiveToken("v2-token");
    const login: SharedCard<"github_login_v2"> = {
      title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
      githubAccount: { login: "v2-user" }, githubToken: token, githubMode: "backend",
    };
    for (const incomplete of [
      { ...login, currentBaseCardStatus: "loading", currentStatus: "loading" },
      { ...login, currentBaseCardStatus: "action", currentStatus: "signing-in" },
      { ...login, currentBaseCardStatus: "ready", currentStatus: "ready" },
      { ...login, githubAccount: null },
      { ...login, githubToken: null },
      { ...login, githubMode: null },
    ] satisfies SharedCard<"github_login_v2">[]) {
      await act(async () => store.update("github_login_v2", incomplete));
      expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("blocked");
      expect(latest?.baseCardContext.unmetCardPrerequisites).toEqual(["github_login_v2"]);
      expect(createRepoApi).not.toHaveBeenCalled();
    }
    await act(async () => store.update("github_login_v2", {
      title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
      githubAccount: { login: "v2-user" }, githubToken: token, githubMode: "backend",
    }));
    await waitFor(() => {
      expect(latest?.privateContext.repo.repoList).toEqual([{ id: 2, name: "test-repo" }]);
      expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("ready");
    });
    expect(latest?.baseCardContext.unmetCardPrerequisites).toEqual([]);
    expect(latest?.baseCardContext.stateMachine?.currentState).toBe("ready");
    expect(createRepoApi).toHaveBeenCalledWith(token, "backend");
    await act(async () => latest?.privateContext.repo.setSelectedRepo({ id: 2, name: "test-repo" }));
    await waitFor(() => expect(latest?.privateContext.env.envList).toHaveLength(1));
    await act(async () => latest?.privateContext.env.setSelectedEnv({ id: 3, name: "PROD", settingsUrl: "https://github.com/v2-user/test-repo/settings/environments/3/edit" }));
    await waitFor(() => {
      expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("complete");
      expect(latest?.baseCardContext.lifecycle).toBe("complete");
      expect(getPublishedRepo(store)?.githubRepository).toEqual({
        account: { id: 1, login: "v2-user", type: "User", htmlUrl: "https://github.com/v2-user" },
        repository: { id: 2, name: "test-repo", htmlUrl: "https://github.com/v2-user/test-repo" },
        environment: { id: 3, name: "PROD", settingsUrl: "https://github.com/v2-user/test-repo/settings/environments/3/edit" },
      });
    });
    let resolveCheck!: (value: { templateName: string }) => void;
    api.checkTemplate.mockReturnValueOnce(new Promise((resolve) => { resolveCheck = resolve; }));
    await act(async () => latest?.privateContext.repo.setSelectedRepo({ id: 9, name: "another-repo" }));
    expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("loading");
    expect(getPublishedRepo(store)?.githubRepository).toBeNull();
    expect(latest?.privateContext.env.selectedEnv).toBeNull();
    await act(async () => store.update("github_login_v2", {
      title: "GitHub login 2", currentBaseCardStatus: "ready", currentStatus: "ready",
      githubAccount: null, githubToken: null, githubMode: null,
    }));
    expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("blocked");
    expect(latest?.privateContext.repo.selectedRepo).toBeNull();
    expect(latest?.privateContext.env.selectedEnv).toBeNull();
    expect(latest?.baseCardContext.lifecycle).toBe("blocked");
    expect(getPublishedRepo(store)?.githubRepository).toBeNull();
    await act(async () => resolveCheck({ templateName: "ZenMe-AU/ZenbloxCore" }));
    expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("blocked");
  } finally {
    await act(async () => root.unmount());
  }
});

it("restores the V2 repository chain from the initial URL params", async () => {
  api.fetchOrgList.mockResolvedValue([
    { id: 1, login: "other-user", type: "User" },
    { id: 2, login: "v2-user", type: "User" },
  ]);
  const store = createAppContext({ account: "v2-user", repo: "test-repo", env: "PROD" });
  let latest: UseRepoV2 | undefined;
  function Harness({ tick }: { tick: number }) {
    const value = useRepoV2(store);
    useEffect(() => { latest = value; }, [value]);
    return <span>{tick}</span>;
  }
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness tick={0} /></QueryClientProvider>));
    await act(async () => store.update("github_login_v2", {
      title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
      githubAccount: { login: "v2-user" }, githubToken: new SensitiveToken("token"), githubMode: "direct",
    }));

    await waitFor(() => {
      expect(latest?.privateContext.repo.selectedAccount?.login).toBe("v2-user");
      expect(latest?.privateContext.repo.selectedRepo?.name).toBe("test-repo");
      expect(latest?.privateContext.env.selectedEnv?.name).toBe("PROD");
      expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("complete");
    });
    expect(store.getSnapshot().urlParams).toMatchObject({
      account: "v2-user",
      repo: "test-repo",
      env: "PROD",
    });
    const updateUrl = vi.spyOn(store, "updateUrl");
    try {
      await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness tick={1} /></QueryClientProvider>));
      expect(updateUrl).not.toHaveBeenCalled();
    } finally {
      updateUrl.mockRestore();
    }
  } finally {
    await act(async () => root.unmount());
  }
});

it("stays complete while a refresh runs and after it fails, so downstream cards aren't blocked", async () => {
  const store = createAppContext({ account: "v2-user", repo: "test-repo", env: "PROD" });
  let latest: UseRepoV2 | undefined;
  function Harness() {
    const value = useRepoV2(store);
    useEffect(() => { latest = value; }, [value]);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
    await act(async () => store.update("github_login_v2", {
      title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
      githubAccount: { login: "v2-user" }, githubToken: new SensitiveToken("token"), githubMode: "direct",
    }));
    await waitFor(() => expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("complete"));

    let failAll!: () => void;
    const down = new Promise<never>((_, reject) => { failAll = () => reject(new Error("Failed to fetch")); });
    down.catch(() => {});
    for (const call of [api.fetchOrgList, api.fetchRepos, api.checkTemplate, api.fetchEnvs]) call.mockReturnValue(down);
    await act(async () => {
      void latest!.privateContext.repo.onRefresh();
      latest!.privateContext.env.onRefresh();
    });
    await waitFor(() => expect(latest?.privateContext.repo.repoLoading).toBe(true));
    expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("complete");

    await act(async () => failAll());
    await waitFor(() => expect(latest?.privateContext.repo.repoRefreshFailed).toBe(true));
    expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("complete");
    expect(getPublishedRepo(store)?.githubRepository?.environment.name).toBe("PROD");
  } finally {
    await act(async () => root.unmount());
  }
});

it.each([
  { branches: [{ name: "main", commit: "abc", protected: false }], source: "main" },
  { branches: [{ name: "dev", commit: "abc", protected: false }], source: "dev" },
  { branches: [{ name: "PROD", commit: "abc", protected: false }], source: null },
  { branches: [], source: null },
  { branches: [], source: null, refreshFails: true },
])("recovers an initially empty V2 branch list before creation ($source, $refreshFails)", async ({ branches, source, refreshFails }) => {
  api.fetchBranches.mockResolvedValue([]);
  const store = createAppContext({ account: "v2-user", repo: "test-repo", env: "PROD" });
  store.update("github_login_v2", {
    title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
    githubAccount: { login: "v2-user" }, githubToken: new SensitiveToken("token"), githubMode: "direct",
  });
  let latest: UseRepoV2 | undefined;
  function Harness() {
    const value = useRepoV2(store);
    useEffect(() => { latest = value; }, [value]);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
    await waitFor(() => {
      expect(latest?.privateContext.repo.status).toBe("complete");
      expect(latest?.privateContext.repo.branchList).toEqual([]);
      expect(latest?.privateContext.repo.sourceBranch).toBe("");
    });
    api.fetchBranches.mockResolvedValue(branches);
    if (refreshFails) api.fetchBranches.mockRejectedValueOnce(new Error("Refresh failed"));
    api.createBranch.mockResolvedValue({ name: "PROD", commit: "abc", protected: false });
    await act(async () => { await latest?.privateContext.repo.onCreateBranch("PROD"); });
    await waitFor(() => {
      expect(latest?.privateContext.repo.branchList).toEqual(source
        ? [...branches, { name: "PROD", commit: "abc", protected: false }] : branches);
      expect(latest?.privateContext.repo.creatingBranch).toBe(false);
    });
    expect(api.fetchBranches).toHaveBeenCalledTimes(2);
    if (source) expect(api.createBranch).toHaveBeenCalledWith(expect.objectContaining({ login: "v2-user" }), "test-repo", "PROD", source);
    else expect(api.createBranch).not.toHaveBeenCalled();
    expect(latest?.privateContext.repo.createBranchError).toBe(refreshFails ? "Failed to create branch: Refresh failed" : branches.length ? null : "No source branch is available yet. Please try again.");
  } finally {
    await act(async () => root.unmount());
    queryClient.clear();
    error.mockRestore();
  }
});

it.each(["external", "local"])("detects a %s branch through the GitHub refresh button", async (creation) => {
  const main = { name: "main", commit: "abc", protected: false };
  const testBranch = { name: "TEST", commit: "def", protected: false };
  api.fetchBranches.mockResolvedValue([main]);
  api.fetchEnvs.mockResolvedValue([{ id: 3, name: "TEST", url: "https://example.test/env" }]);
  api.createBranch.mockResolvedValue(testBranch);
  const store = createAppContext({ account: "v2-user", repo: "test-repo", env: "TEST" }, true);
  store.update("github_login_v2", {
    title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
    githubAccount: { login: "v2-user" }, githubToken: new SensitiveToken("token"), githubMode: "direct",
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}><RepoV2 appCtx={store} /></ThemeProvider>
      </QueryClientProvider>,
    ));
    await act(async () => container.querySelector<HTMLButtonElement>("#card-title-repo_v2 button")?.click());
    await waitFor(() => expect(container.querySelector("#card-content-repo_v2")?.textContent).toContain("No branch found"));
    if (creation === "local") {
      const create = [...container.querySelectorAll<HTMLButtonElement>("button")]
        .find((button) => button.textContent?.includes("Create New Branch: TEST"));
      expect(create).toBeDefined();
      await act(async () => create?.click());
      await waitFor(() => expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("complete"));
    }
    api.fetchBranches.mockResolvedValue([main, testBranch]);
    const refresh = container.querySelector<HTMLButtonElement>('button[aria-label="Refresh GitHub Data"]');
    expect(refresh).not.toBeNull();
    await act(async () => refresh?.click());
    await waitFor(() => {
      expect(api.fetchBranches).toHaveBeenCalledTimes(2);
      expect(api.fetchEnvs).toHaveBeenCalledTimes(2);
      expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("complete");
      expect(container.querySelector("#card-content-repo_v2")?.textContent).not.toContain("No branch found");
      expect(container.querySelector("#card-content-repo_v2")?.textContent).not.toContain("Multiple branches match");
    });
    if (creation === "external") expect(api.createBranch).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    queryClient.clear();
  }
});

it("ignores an old account request after switching GitHub sessions", async () => {
  let resolveOld!: (value: { id: number; login: string; type: "User" }[]) => void;
  api.fetchOrgList.mockReturnValueOnce(new Promise((resolve) => { resolveOld = resolve; }));
  const store = createAppContext();
  let latest: UseRepoV2 | undefined;
  function Harness() {
    const value = useRepoV2(store);
    useEffect(() => { latest = value; }, [value]);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const publish = (login: string) => store.update("github_login_v2", {
    title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
    githubAccount: { login }, githubToken: new SensitiveToken(login), githubMode: "direct",
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  try {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
    await act(async () => publish("old-user"));
    expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("loading");
    await act(async () => publish("new-user"));
    await waitFor(() => expect(latest?.privateContext.repo.selectedAccount?.login).toBe("v2-user"));
    await act(async () => resolveOld([{ id: 5, login: "old-user", type: "User" }]));
    expect(latest?.privateContext.repo.selectedAccount?.login).toBe("v2-user");
  } finally {
    await act(async () => root.unmount());
  }
});

it.each(["local", "server"])("explains a duplicate repository name detected by %s", async (detection) => {
    const message = 'Could not clone repository "v2-user/test-repo": 422 - Could not clone: Name already exists on this account';
    api.generateRepo.mockRejectedValueOnce(new Error(message));
    const store = createAppContext();
    store.update("github_login_v2", {
      title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in",
      githubAccount: { login: "v2-user" }, githubToken: new SensitiveToken("token"), githubMode: "direct",
    });
    let latest: UseRepoV2 | undefined;
    function Harness() {
      const value = useRepoV2(store);
      useEffect(() => { latest = value; }, [value]);
      return null;
    }
    const root = createRoot(document.createElement("div"));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
      await waitFor(() => expect(latest?.privateContext.repo.repoList).toHaveLength(1));
      if (detection === "server") {
        api.fetchRepos.mockResolvedValue([]);
        await act(async () => latest?.privateContext.repo.onRefresh());
        await waitFor(() => expect(latest?.privateContext.repo.repoList).toEqual([]));
      }
      await act(async () => latest?.privateContext.repo.setSelectedRepo({ id: "TEST-REPO", name: "TEST-REPO", isNew: true }));
      await act(async () => { await latest?.privateContext.repo.onClone(); });
      if (detection === "local") {
        expect(api.generateRepo).not.toHaveBeenCalled();
        expect(latest?.privateContext.repo.cloneValidationWarning).toContain('Repository "TEST-REPO" already exists');
      } else {
        expect(latest?.privateContext.repo.cloneError).toBe(`Clone failed: ${message}`);
        expect(latest?.baseCardContext.summary).toBe(`Clone failed: ${message}`);
        expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("error");
      }
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      error.mockRestore();
    }
});

it("reports an account loading failure and recovers on refresh", async () => {
  api.fetchOrgList.mockRejectedValueOnce(new Error("network error"));
  const errorLog = vi.spyOn(console, "error").mockImplementation(() => { });
  const store = createAppContext();
  let latest: UseRepoV2 | undefined;
  function Harness() {
    const value = useRepoV2(store);
    useEffect(() => { latest = value; }, [value]);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
    await act(async () => store.update("github_login_v2", {
      title: "GitHub login 2", currentBaseCardStatus: "complete", currentStatus: "signed-in", githubAccount: { login: "v2-user" },
      githubToken: new SensitiveToken("token"), githubMode: "direct",
    }));
    await waitFor(() => {
      expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("error");
      expect(latest?.baseCardContext.summary).toBe("Could not load GitHub accounts");
    });
    await act(async () => latest?.privateContext.repo.onRefresh());
    await waitFor(() => {
      expect(getPublishedRepo(store)?.currentBaseCardStatus).toBe("ready");
      expect(latest?.privateContext.repo.repoList).toHaveLength(1);
    });
  } finally {
    await act(async () => root.unmount());
    errorLog.mockRestore();
  }
});
