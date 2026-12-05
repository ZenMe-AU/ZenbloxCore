/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ApiProvider } from "../api/github";
import { usePrivAvdDeployV2, type PrivAvdDeploy } from "../hooks/util/usePrivAvdDeployV2";
import type { Account, GhEnv, StageReport } from "../types";

const mocks = vi.hoisted(() => ({ useRemoteTerminal: vi.fn(() => ({ start: async () => true })) }));
vi.mock("../components/RemoteTerminal/useRemoteTerminal", () => ({ useRemoteTerminal: mocks.useRemoteTerminal }));

const account = { login: "zbluke", id: 7 } as Account;
const testEnv: GhEnv = { id: 1, name: "TEST", url: "" };
const prodEnv: GhEnv = { id: 2, name: "PROD", url: "" };
const githubSession = { token: { reveal: () => "token" }, mode: "direct" } as never;
const getAzureToken = vi.fn();
const deployed = (createdAt: number): StageReport => ({ stage: { stage: "deployPaw", deployStatus: "success" }, createdAt } as StageReport);

function setup(githubApi: ApiProvider | null) {
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient();
  let latest: PrivAvdDeploy | undefined;
  function Probe({ selectedEnv }: { selectedEnv: GhEnv }) {
    latest = usePrivAvdDeployV2({ dir: "deployPaw", account, repoName: "zb-core-pvt-luke", selectedEnv, githubApi, githubSession: githubApi ? githubSession : null, getAzureToken });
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

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("usePrivAvdDeployV2", () => {
  it("reads the last deploy with GitHub Login 2's client and dispatches with its session and the Azure sign-in", async () => {
    const fetchStageReport = vi.fn(async () => null);
    const card = setup({ fetchStageReport } as unknown as ApiProvider);
    await card.render(testEnv);
    expect(fetchStageReport).toHaveBeenCalledWith(account, "zb-core-pvt-luke", "TEST", "deployPaw", "deploy");
    expect(mocks.useRemoteTerminal).toHaveBeenCalledWith(expect.objectContaining({ githubSession, getAzureToken }));
    await card.unmount();
  });

  it("reads the deploy result again on refresh, e.g. after a run started in GitHub Actions", async () => {
    const fetchStageReport = vi.fn(async (): Promise<StageReport | null> => null);
    const card = setup({ fetchStageReport } as unknown as ApiProvider);
    await card.render(testEnv);
    expect(card.current().done).toBe(false);

    fetchStageReport.mockResolvedValue(deployed(Date.now()));
    await act(async () => {
      await card.current().refresh();
      await new Promise((resolve) => setTimeout(resolve, 0)); // TanStack Query hands the new result to React on a timer.
    });
    expect(fetchStageReport).toHaveBeenCalledTimes(2);
    expect(card.current().done).toBe(true);
    await card.unmount();
  });

  it("links a failed deploy to its first failed step in GitHub Actions", async () => {
    const failed = { stage: { stage: "deployPaw", deployStatus: "failed", deployRunId: "42" }, createdAt: 1 } as StageReport;
    const fetchStageReport = vi.fn(async () => failed);
    const jobs = {
      jobs: [{
        html_url: "https://github.com/zbluke/zb-core-pvt-luke/actions/runs/42/job/9",
        steps: [{ number: 1, conclusion: "success" }, { number: 8, conclusion: "failure" }, { number: 9, conclusion: "skipped" }],
      }],
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(jobs)));
    const card = setup({ fetchStageReport } as unknown as ApiProvider);
    await card.render(testEnv);
    await vi.waitFor(() => expect(card.current().failedStepUrl).toBe("https://github.com/zbluke/zb-core-pvt-luke/actions/runs/42/job/9#step:8:1"));
    expect(fetchMock).toHaveBeenCalledWith("https://api.github.com/repos/zbluke/zb-core-pvt-luke/actions/runs/42/jobs", expect.anything());
    fetchMock.mockRestore();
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
    const fetchStageReport = vi.fn(async (): Promise<StageReport | null> => null);
    const card = setup({ fetchStageReport } as unknown as ApiProvider);
    await card.render(testEnv);
    await deployNow(card);
    expect(card.current().deploying).toBe(true);

    await waitAMinute();
    expect(card.current().deploying).toBe(true);
    fetchStageReport.mockResolvedValue(deployed(Date.now() + 1));
    await waitAMinute();
    expect(card.current()).toMatchObject({ deploying: false, done: true, error: null });

    fetchStageReport.mockClear();
    await waitAMinute();
    expect(fetchStageReport).not.toHaveBeenCalled();
    await card.unmount();
  });

  it("stops waiting on a deploy once another environment is picked, and after unmounting", async () => {
    vi.useFakeTimers();
    const fetchStageReport = vi.fn(async () => null);
    const card = setup({ fetchStageReport } as unknown as ApiProvider);
    await card.render(testEnv);
    await deployNow(card);
    expect(card.current().deploying).toBe(true);

    await card.render(prodEnv);
    expect(card.current().deploying).toBe(false);
    fetchStageReport.mockClear();
    await waitAMinute();
    expect(fetchStageReport).not.toHaveBeenCalled();

    await deployNow(card);
    await card.unmount();
    await waitAMinute();
    expect(fetchStageReport).not.toHaveBeenCalled();
  });
});
