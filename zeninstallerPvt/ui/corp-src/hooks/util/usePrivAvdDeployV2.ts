/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ApiProvider } from "../../api/github";
import type { AzureTokenGetter } from "../../auth/msal";
import type { GithubSession } from "../../components/baseGithubActions/api";
import { useRemoteTerminal, type UseRemoteTerminal } from "../../components/RemoteTerminal/useRemoteTerminal";
import type { Account, CardHook, CardStatus, GhEnv, Stage, StageReport } from "../../types";

export type PrivAvdTarget = {
  account: Account | null;
  repoName: string;
  selectedEnv: GhEnv | null;
};

type PrivAvdGithub = { githubApi: ApiProvider | null; githubSession: GithubSession | null };
type PrivAvdAzure = { getAzureToken: AzureTokenGetter };

export const DEPLOY_WORKFLOW = "deployPrivAvd.yml";
const POLL_MS = 60_000;
const MAX_WAIT_MS = 3 * 60 * 60_000; // The golden-image build alone runs for over an hour


// The deploy state every PrivAVD card shares; each card adds its own cardId, requirements and label.
export interface PrivAvdDeploy extends Pick<CardHook, "done" | "status" | "summary"> {
  report: Stage | null;
  deploying: boolean;
  error: string | null;
  terminal: UseRemoteTerminal;
  deploy: () => Promise<void>;
}

function awaitingReport(startedAt: number, read: { data?: StageReport | null; dataUpdatedAt: number; errorUpdatedAt: number }): boolean {
  if (read.data && read.data.createdAt > startedAt) return false;
  if (read.errorUpdatedAt > Math.max(startedAt, read.dataUpdatedAt)) return false;
  return Math.max(read.dataUpdatedAt, read.errorUpdatedAt) < startedAt + MAX_WAIT_MS;
}

export function usePrivAvdDeployV2({ dir, account, repoName, selectedEnv, githubApi, githubSession, getAzureToken }: PrivAvdTarget & PrivAvdGithub & PrivAvdAzure & { dir: string }): PrivAvdDeploy {
  const terminal = useRemoteTerminal({ account, repoName, workflowId: DEPLOY_WORKFLOW, dir, planRunId: undefined, selectedEnv, githubSession, getAzureToken });
  const startTerminal = terminal.start;

  const envName = selectedEnv?.name;
  const readable = !!githubApi && !!account && !!repoName && !!envName;
  const queryKey = ["privavd_deploy", "report", account?.id, repoName, envName, dir] as const;
  const targetKey = JSON.stringify(queryKey);

  const [started, setStarted] = useState<{ targetKey: string; at: number } | null>(null);
  const startedHere = started?.targetKey === targetKey ? started : null;

  const query = useQuery({
    queryKey,
    enabled: readable,
    staleTime: Infinity,
    retry: false,
    queryFn: () => githubApi!.fetchStageReport(account!, repoName, envName!, dir, "deploy"),
    refetchInterval: (current) => (startedHere && awaitingReport(startedHere.at, current.state) ? POLL_MS : false),
  });
  const report = query.data ?? null;
  const loading = query.isLoading;
  const deploying = !!startedHere && awaitingReport(startedHere.at, query);
  const timedOut = !!startedHere && !deploying && !query.error && !(report && report.createdAt > startedHere.at);
  const error = deploying ? null
    : query.error ? (query.error instanceof Error ? query.error.message : "Could not read the deploy result")
    : timedOut ? "The deploy is taking longer than expected — check GitHub Actions."
    : null;

  const deploy = useCallback(async () => {
    if (!readable) return;
    const run = { targetKey, at: Date.now() };
    setStarted(run);
    if (!(await startTerminal())) setStarted((current) => (current === run ? null : current));
  }, [readable, targetKey, startTerminal]);

  const deployStatus = report?.stage.deployStatus;
  const done = deployStatus === "success";
  const status: CardStatus =
    loading || deploying ? "loading" : done ? "complete" : deployStatus === "failed" ? "error" : deployStatus === "cancelled" ? "warning" : "idle";
  const summary = deploying
    ? "Deploying..."
    : loading
      ? "Loading status..."
      : done
        ? "Deployed"
        : deployStatus === "failed"
          ? "Last deploy failed"
          : deployStatus === "cancelled"
            ? "Last deploy cancelled"
            : "Not deployed";

  return {
    done,
    status,
    summary,
    report: report?.stage ?? null,
    deploying,
    error,
    terminal,
    deploy,
  };
}
