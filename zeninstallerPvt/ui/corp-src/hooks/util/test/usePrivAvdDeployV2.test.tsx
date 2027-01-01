/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePrivAvdDeployV2, usePrivAvdDone, type FetchDeployReports, type PrivAvdDeploy } from "../usePrivAvdDeployV2";
import type { PrivAvdResource } from "../../../components/PrivAvdDeployCard/PrivAvdDeployCard";
import type { Account, GhEnv, StageReport } from "../../../types";

const mocks = vi.hoisted(() => ({
  useRemoteTerminal: vi.fn(() => ({
    start: async (_isCurrent?: () => boolean, onDispatched?: (runId: string | null) => void) => {
      onDispatched?.("43");
      return true;
    },
  })),
  armExists: vi.fn(),
  fetchActiveRun: vi.fn(),
}));
vi.mock("../../../components/RemoteTerminal/useRemoteTerminal", () => ({ useRemoteTerminal: mocks.useRemoteTerminal }));
vi.mock("../../../api/azureArm", async (importOriginal) => ({ ...(await importOriginal<object>()), armExists: mocks.armExists }));

vi.mock("../../../api/github", async (importOriginal) => ({ ...(await importOriginal<object>()), fetchActiveRun: mocks.fetchActiveRun }));

const account = { login: "zbluke", id: 7 } as Account;
const testEnv: GhEnv = { id: 1, name: "TEST", url: "" };
const prodEnv: GhEnv = { id: 2, name: "PROD", url: "" };
const githubSession = { token: { reveal: () => "token" }, mode: "direct" } as never;
const getAzureToken = vi.fn();
const deployed = (createdAt: number): StageReport => ({ stage: { stage: "deployPaw", deployStatus: "success" }, createdAt } as StageReport);
const latestOnly = (latest: StageReport | null) => vi.fn<FetchDeployReports>(async () => (latest ? [latest] : []));

function setup(fetchDeployReports: FetchDeployReports | null) {
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient();
  let latest: PrivAvdDeploy | undefined;
  function Probe({ selectedEnv }: { selectedEnv: GhEnv }) {
    latest = usePrivAvdDeployV2({ apiUrl: "https://core.example", dir: "deployPaw", account, repoName: "zb-core-pvt-luke", selectedEnv, githubSession: fetchDeployReports ? githubSession : null, fetchDeployReports: fetchDeployReports ?? vi.fn(), getAzureToken });
    return null;
  }
  return {
    render: (selectedEnv: GhEnv) => act(async () => root.render(<QueryClientProvider client={queryClient}><Probe selectedEnv={selectedEnv} /></QueryClientProvider>)),
    unmount: () => act(async () => root.unmount()),
    current: () => latest!,
  };
}

const deployNow = (card: ReturnType<typeof setup>) => act(async () => {
  void card.current().deploy();
});
// A poll's timer restarts once its read resolves, a moment after it fires, so the next one is a little over a minute away.
const waitAMinute = () => act(async () => vi.advanceTimersByTimeAsync(61_000));

beforeEach(() => {
  mocks.fetchActiveRun.mockResolvedValue(null);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("usePrivAvdDeployV2", () => {
  it("reads the last deploy with GitHub Login 2's client and dispatches with its session and the Azure sign-in", async () => {
    const fetchDeployReports = latestOnly(null);
    const card = setup(fetchDeployReports);
    await card.render(testEnv);
    expect(fetchDeployReports).toHaveBeenCalledWith("token", account, "zb-core-pvt-luke", "TEST", 1, 1);
    expect(mocks.useRemoteTerminal).toHaveBeenCalledWith(expect.objectContaining({ apiUrl: "https://core.example", githubSession, getAzureToken }));
    await card.unmount();
  });

  it("reads the deploy result again on refresh, e.g. after a run started in GitHub Actions", async () => {
    const fetchDeployReports = latestOnly(null);
    const card = setup(fetchDeployReports);
    await card.render(testEnv);
    expect(card.current().done).toBe(false);

    fetchDeployReports.mockResolvedValue([deployed(Date.now())]);
    await act(async () => {
      await card.current().refresh();
      await new Promise((resolve) => setTimeout(resolve, 0)); // TanStack Query hands the new result to React on a timer.
    });
    expect(fetchDeployReports).toHaveBeenCalledTimes(2);
    expect(card.current().done).toBe(true);
    await card.unmount();
  });

  it("links a failed deploy to its first failed step in GitHub Actions", async () => {
    const failed = { stage: { stage: "deployPaw", deployStatus: "failed", deployRunId: "42" }, createdAt: 1 } as StageReport;
    const fetchDeployReports = vi.fn<FetchDeployReports>(async (_token, _account, _repo, _env, perPage) => (perPage === 1 ? [failed] : []));
    const jobs = {
      jobs: [{
        html_url: "https://github.com/zbluke/zb-core-pvt-luke/actions/runs/42/job/9",
        steps: [{ number: 1, conclusion: "success" }, { number: 8, conclusion: "failure" }, { number: 9, conclusion: "skipped" }],
      }],
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(jobs)));
    const card = setup(fetchDeployReports);
    await card.render(testEnv);
    await vi.waitFor(() => expect(card.current().failedStepUrl).toBe("https://github.com/zbluke/zb-core-pvt-luke/actions/runs/42/job/9#step:8:1"));
    expect(fetchMock).toHaveBeenCalledWith("https://api.github.com/repos/zbluke/zb-core-pvt-luke/actions/runs/42/jobs", expect.anything());
    fetchMock.mockRestore();
    await card.unmount();
  });

  it("after a failure, looks back page by page for the latest success", async () => {
    const failed = { stage: { stage: "deployPaw", deployStatus: "failed" }, createdAt: 2 } as StageReport;
    const success = deployed(1);
    const fetchDeployReports = vi.fn<FetchDeployReports>(async (_token, _account, _repo, _env, perPage, page) =>
      (perPage === 1 ? [failed] : page === 1 ? Array(100).fill(failed) : [failed, success]));
    const card = setup(fetchDeployReports);
    await card.render(testEnv);
    await vi.waitFor(() => expect(card.current()).toMatchObject({ done: false, status: "error", report: failed.stage, lastSuccess: success.stage }));
    expect(fetchDeployReports).toHaveBeenLastCalledWith("token", account, "zb-core-pvt-luke", "TEST", 100, 2);
    await card.unmount();
  });

  it("doesn't look back after a success", async () => {
    const fetchDeployReports = latestOnly(deployed(1));
    const card = setup(fetchDeployReports);
    await card.render(testEnv);
    await vi.waitFor(() => expect(card.current().done).toBe(true));
    expect(fetchDeployReports).toHaveBeenCalledOnce();
    await card.unmount();
  });

  it("reads nothing until GitHub Login 2 signs in", async () => {
    const card = setup(null);
    await card.render(testEnv);
    expect(card.current().status).toBe("idle");
    await card.unmount();
  });

  it("polls every minute until a report newer than the deploy comes in", async () => {
    vi.useFakeTimers();
    const fetchDeployReports = latestOnly(null);
    const card = setup(fetchDeployReports);
    await card.render(testEnv);
    await deployNow(card);
    expect(card.current()).toMatchObject({ deploying: true, runningRunId: "43" });

    await waitAMinute();
    expect(card.current().deploying).toBe(true);
    fetchDeployReports.mockResolvedValue([deployed(Date.now() + 1)]);
    await waitAMinute();
    expect(card.current()).toMatchObject({ deploying: false, runningRunId: null, done: true, error: null });

    fetchDeployReports.mockClear();
    await waitAMinute();
    expect(fetchDeployReports).not.toHaveBeenCalled();
    await card.unmount();
  });

  it("picks up a run started before the page loaded, until its report comes in", async () => {
    vi.useFakeTimers();
    mocks.fetchActiveRun.mockResolvedValue({ id: "51", createdAt: 1_000 });
    const fetchDeployReports = latestOnly(deployed(500)); // The deploy before it.
    vi.setSystemTime(2_000);
    const card = setup(fetchDeployReports);
    await card.render(testEnv);
    await act(async () => vi.advanceTimersByTimeAsync(10));
    expect(mocks.fetchActiveRun).toHaveBeenCalledWith("token", account, "zb-core-pvt-luke", "deployPrivAvd.yml", "Priv Run PrivAVD/deployPAW.ps1 @ TEST");
    expect(card.current()).toMatchObject({ deploying: true, runningRunId: "51", summary: "Deploying..." });

    fetchDeployReports.mockResolvedValue([deployed(3_000)]);
    await waitAMinute();
    expect(card.current()).toMatchObject({ deploying: false, runningRunId: null, done: true });
    await card.unmount();
  });

  it("finds a run started elsewhere on refresh, and drops one that ended without a report", async () => {
    const card = setup(latestOnly(null));
    await card.render(testEnv);
    await vi.waitFor(() => expect(card.current()).toMatchObject({ deploying: false, status: "idle" }));
    const refresh = () => act(async () => {
      await card.current().refresh();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    mocks.fetchActiveRun.mockResolvedValue({ id: "51", createdAt: Date.now() });
    await refresh();
    expect(card.current()).toMatchObject({ deploying: true, runningRunId: "51" });
    mocks.fetchActiveRun.mockResolvedValue(null);
    await refresh();
    expect(card.current()).toMatchObject({ deploying: false, status: "idle" });
    await card.unmount();
  });

  it("still shows the last deploy when running ones can't be read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.fetchActiveRun.mockRejectedValue(new Error("403"));
    const card = setup(latestOnly(deployed(1)));
    await card.render(testEnv);
    await vi.waitFor(() => expect(card.current()).toMatchObject({ deploying: false, done: true, status: "complete", error: null }));
    warn.mockRestore();
    await card.unmount();
  });

  it("stops waiting on a deploy once another environment is picked, and after unmounting", async () => {
    vi.useFakeTimers();
    const fetchDeployReports = latestOnly(null);
    const card = setup(fetchDeployReports);
    await card.render(testEnv);
    await deployNow(card);
    expect(card.current().deploying).toBe(true);

    await card.render(prodEnv);
    expect(card.current().deploying).toBe(false);
    fetchDeployReports.mockClear();
    await waitAMinute();
    expect(fetchDeployReports).not.toHaveBeenCalled();

    await deployNow(card);
    await card.unmount();
    await waitAMinute();
    expect(fetchDeployReports).not.toHaveBeenCalled();
  });
});

describe("usePrivAvdDone", () => {
  const groupResource: PrivAvdResource = { key: "TF_VAR_GROUP", label: "Resource group", defaultValue: "paw-rg", arm: (value) => ({ resourceGroup: value("TF_VAR_GROUP"), apiVersion: "2021-04-01" }) };
  const values = { AZURE_SUBSCRIPTION_ID: "sub" };
  const failedAfterSuccess = {
    done: false,
    status: "error",
    summary: "Last deploy failed",
    report: { stage: "deployPaw", deployStatus: "failed" },
    lastSuccess: { stage: "deployPaw", deployStatus: "success" },
  } as PrivAvdDeploy;

  function render(deploy: PrivAvdDeploy) {
    const root = createRoot(document.createElement("div"));
    let latest: PrivAvdDeploy | undefined;
    function Probe() {
      latest = usePrivAvdDone(deploy, [groupResource], values, async () => "token");
      return null;
    }
    return {
      mount: () => act(async () => root.render(<QueryClientProvider client={new QueryClient()}><Probe /></QueryClientProvider>)),
      unmount: () => act(async () => root.unmount()),
      current: () => latest!,
    };
  }

  it("counts a failed deploy after an earlier success as done while everything it creates is in Azure", async () => {
    mocks.armExists.mockResolvedValue(true);
    const card = render(failedAfterSuccess);
    await card.mount();
    await vi.waitFor(() => expect(card.current()).toMatchObject({ done: true, status: "complete", summary: "Deployed · last deploy failed", report: failedAfterSuccess.report }));
    expect(mocks.armExists).toHaveBeenCalledWith("token", "/subscriptions/sub/resourceGroups/paw-rg?api-version=2021-04-01");
    await card.unmount();
  });

  it("says the last deploy was cancelled when it was", async () => {
    mocks.armExists.mockResolvedValue(true);
    const card = render({ ...failedAfterSuccess, report: { stage: "deployPaw", deployStatus: "cancelled" } } as PrivAvdDeploy);
    await card.mount();
    await vi.waitFor(() => expect(card.current()).toMatchObject({ done: true, summary: "Deployed · last deploy cancelled" }));
    await card.unmount();
  });

  it("keeps the failure while something it creates is missing from Azure", async () => {
    mocks.armExists.mockResolvedValue(false);
    const card = render(failedAfterSuccess);
    await card.mount();
    await vi.waitFor(() => expect(mocks.armExists).toHaveBeenCalled());
    await vi.waitFor(() => expect(card.current()).toMatchObject({ done: false, status: "error" }));
    await card.unmount();
  });

  it("checks Azure even without an earlier success, then keeps the failure", async () => {
    mocks.armExists.mockResolvedValue(true);
    const card = render({ ...failedAfterSuccess, lastSuccess: null });
    await card.mount();
    await vi.waitFor(() => expect(mocks.armExists).toHaveBeenCalled());
    await vi.waitFor(() => expect(card.current()).toMatchObject({ done: false, status: "error" }));
    await card.unmount();
  });

  it("waits while still looking for an earlier success", async () => {
    mocks.armExists.mockResolvedValue(true);
    const card = render({ ...failedAfterSuccess, lastSuccess: undefined });
    await card.mount();
    await vi.waitFor(() => expect(mocks.armExists).toHaveBeenCalled());
    await vi.waitFor(() => expect(card.current()).toMatchObject({ done: false, status: "loading" }));
    await card.unmount();
  });
});
