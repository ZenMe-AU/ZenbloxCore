/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { armExists, armResourceId, resourceGroupScope } from "../../api/azureArm";
import { fetchActiveRun, fetchFailedStepUrl } from "../../api/github";
import { ARM_SCOPES } from "../../config/azureConfig";
import type { AzureTokenGetter } from "../../auth/msal";
import type { GithubSession } from "../../components/baseGithubActions/api";
import { useRemoteTerminal, type UseRemoteTerminal } from "../../components/RemoteTerminal/useRemoteTerminal";
import type { Account, CardHook, CardStatus, GhEnv, Stage, StageReport } from "../../types";
import type { PrivAvdResource } from "../../components/PrivAvdDeployCard/PrivAvdDeployCard";

export type PrivAvdTarget = {
  account: Account | null;
  repoName: string;
  selectedEnv: GhEnv | null;
};

// The card's own deploy reports, newest first.
export type FetchDeployReports = (token: string, account: Account, repo: string, envName: string, perPage: number, page: number) => Promise<(StageReport | null)[]>;
type PrivAvdGithub = { githubSession: GithubSession | null; fetchDeployReports: FetchDeployReports };
type PrivAvdAzure = { getAzureToken: AzureTokenGetter; apiUrl: string | undefined };

export const DEPLOY_WORKFLOW = "deployPrivAvd.yml";
// Must match run-name in deployPrivAvd.yml.
const DEPLOY_SCRIPTS: Record<string, string> = { initImageGallery: "init.ps1", buildImage: "build.ps1", deployPaw: "deployPAW.ps1" };
const deployRunName = (dir: string, envName: string) => `Priv Run PrivAVD/${DEPLOY_SCRIPTS[dir]} @ ${envName}`;
const POLL_MS = 60_000;
const MAX_WAIT_MS = 3 * 60 * 60_000; // The golden-image build alone runs for over an hour


// The deploy state every PrivAVD card shares; each card adds its own cardId, requirements and label.
export interface PrivAvdDeploy extends Pick<CardHook, "done" | "status" | "summary"> {
  report: Stage | null;
  lastSuccess: Stage | null | undefined; // Looked up only after a failure; undefined while looking.
  failedStepUrl: string | null; // Where a failed deploy stopped in GitHub Actions, once looked up.
  deploying: boolean;
  runningRunId: string | null; // The run being waited on; null until GitHub returns its id.
  error: string | null;
  terminal: UseRemoteTerminal;
  deploy: () => Promise<void>;
  refresh: () => Promise<void>; // Reads the deploy result from GitHub again, e.g. after a run started elsewhere.
}

const REPORTS_PER_PAGE = 100; // GitHub's maximum.

async function findLastSuccess(read: (page: number) => Promise<(StageReport | null)[]>): Promise<StageReport | null> {
  for (let page = 1; ; page++) {
    const reports = await read(page);
    const success = reports.find((report) => report?.stage.deployStatus === "success");
    if (success) return success;
    if (reports.length < REPORTS_PER_PAGE) return null;
  }
}

function awaitingReport(startedAt: number, read: { data?: StageReport | null; dataUpdatedAt: number; errorUpdatedAt: number }): boolean {
  if (read.data && read.data.createdAt > startedAt) return false;
  if (read.errorUpdatedAt > Math.max(startedAt, read.dataUpdatedAt)) return false;
  return Math.max(read.dataUpdatedAt, read.errorUpdatedAt) < startedAt + MAX_WAIT_MS;
}

export function usePrivAvdDeployV2({ dir, account, repoName, selectedEnv, githubSession, fetchDeployReports, getAzureToken, apiUrl }: PrivAvdTarget & PrivAvdGithub & PrivAvdAzure & { dir: string }): PrivAvdDeploy {
  const terminal = useRemoteTerminal({ apiUrl, account, repoName, workflowId: DEPLOY_WORKFLOW, dir, planRunId: undefined, selectedEnv, githubSession, getAzureToken });
  const startTerminal = terminal.start;

  const envName = selectedEnv?.name;
  const readable = !!githubSession && !!account && !!repoName && !!envName;
  const queryKey = ["privavd_deploy", "report", account?.id, repoName, envName, dir] as const;
  const targetKey = JSON.stringify(queryKey);

  const [started, setStarted] = useState<{ targetKey: string; at: number; runId: string | null } | null>(null);
  const startedHere = started?.targetKey === targetKey ? started : null;

  // Finds a run started before a page reload or from GitHub.
  const activeRunQuery = useQuery({
    queryKey: ["privavd_deploy", "active-run", account?.id, repoName, envName, dir],
    enabled: readable,
    staleTime: Infinity,
    retry: false,
    queryFn: () => fetchActiveRun(githubSession!.token.reveal(), account!, repoName, DEPLOY_WORKFLOW, deployRunName(dir, envName!)).catch((error: unknown) => {
      console.warn(`[${dir}] couldn't look for a running deploy:`, error);
      throw error;
    }),
  });
  const activeRun = activeRunQuery.data;
  const waitingOn = activeRun && (!startedHere || activeRun.createdAt > startedHere.at)
    ? { at: activeRun.createdAt, runId: activeRun.id }
    : startedHere;

  const query = useQuery({
    queryKey,
    enabled: readable,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => (await fetchDeployReports(githubSession!.token.reveal(), account!, repoName, envName!, 1, 1))[0] ?? null,
    refetchInterval: (current) => (waitingOn && awaitingReport(waitingOn.at, current.state) ? POLL_MS : false),
  });
  const report = query.data ?? null;
  const loading = query.isLoading || activeRunQuery.isLoading;
  const deploying = !!waitingOn && awaitingReport(waitingOn.at, query);
  const timedOut = !!waitingOn && !deploying && !query.error && !(report && report.createdAt > waitingOn.at);
  const error = deploying ? null
    : query.error ? (query.error instanceof Error ? query.error.message : "Could not read the deploy result")
    : timedOut ? "The deploy is taking longer than expected — check GitHub Actions."
    : null;

  const deploy = useCallback(async () => {
    if (!readable) return;
    const at = Date.now();
    setStarted({ targetKey, at, runId: null });
    const onDispatched = (runId: string | null) => setStarted((current) => (current?.at === at ? { ...current, runId } : current));
    if (!(await startTerminal(undefined, onDispatched))) setStarted((current) => (current?.at === at ? null : current));
  }, [readable, targetKey, startTerminal]);

  const refetchReport = query.refetch;
  const refetchActiveRun = activeRunQuery.refetch;
  const refresh = useCallback(async () => {
    if (readable) await Promise.all([refetchReport(), refetchActiveRun()]);
  }, [readable, refetchReport, refetchActiveRun]);

  const deployStatus = report?.stage.deployStatus;
  const failedRunId = deployStatus === "failed" ? report?.stage.deployRunId : undefined;
  const failedStep = useQuery({
    queryKey: ["privavd_deploy", "failed-step", account?.id, repoName, failedRunId],
    enabled: !!githubSession && !!account && !!failedRunId,
    staleTime: Infinity,
    retry: false,
    queryFn: () => fetchFailedStepUrl(githubSession!.token.reveal(), account!, repoName, failedRunId!),
  });
  const lastSuccess = useQuery({
    queryKey: ["privavd_deploy", "last-success", account?.id, repoName, envName, dir, report?.createdAt],
    enabled: readable && !!report && deployStatus !== "success",
    staleTime: Infinity,
    retry: false,
    queryFn: () => findLastSuccess((page) => fetchDeployReports(githubSession!.token.reveal(), account!, repoName, envName!, REPORTS_PER_PAGE, page)),
  });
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
    lastSuccess: lastSuccess.isLoading ? undefined : (lastSuccess.data?.stage ?? null),
    failedStepUrl: failedStep.data ?? null,
    deploying,
    runningRunId: deploying ? waitingOn.runId : null,
    error,
    terminal,
    deploy,
    refresh,
  };
}

export function usePrivAvdFound(paths: readonly string[], getAzureToken: AzureTokenGetter, deployedAt: number | undefined) {
  return useQuery({
    queryKey: ["privavd_deploy", "found", paths, deployedAt],
    enabled: paths.length > 0,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const token = await getAzureToken(ARM_SCOPES);
      const exists = await Promise.all(paths.map((path) => armExists(token, path)));
      return paths.filter((_, index) => exists[index]);
    },
  });
}

// A resource's value as the workflow will read it: unsaved edits first, then GitHub, then the default.
export const privAvdValue = (resources: readonly PrivAvdResource[], values: Record<string, string>, overrides: Record<string, string> = {}) => {
  const value = (key: string): string => {
    const resource = resources.find((candidate) => candidate.key === key);
    if (!resource) return (values[key] ?? "").trim();
    return resource.display ? resource.display(value)
      : resource.hidden ? resource.defaultValue // Not shown, so a saved value can't be checked; always the default.
        : (overrides[key] ?? (values[key] || resource.defaultValue)).trim();
  };
  return value;
};

export function privAvdArmPath(resource: PrivAvdResource, value: (key: string) => string, subscriptionId: string): string | null {
  const target = resource.arm?.(value);
  if (!target || !subscriptionId) return null;
  const id = target.type && target.name
    ? armResourceId(subscriptionId, target.resourceGroup, target.type, target.name)
    : resourceGroupScope(subscriptionId, target.resourceGroup);
  return `${id}?api-version=${target.apiVersion}`;
}

// What the workflow creates, as Private hosting environment 2 lists it: one group and what goes in it.
export const createdResources = (resources: readonly PrivAvdResource[]): PrivAvdResource[] =>
  resources.filter((resource) => !resource.lead && !resource.setting && !resource.hidden);

// A deploy that isn't a success still counts as done while everything it creates is in Azure and an earlier one succeeded.
export function usePrivAvdDone(deploy: PrivAvdDeploy, resources: readonly PrivAvdResource[], values: Record<string, string> | null, getAzureToken: AzureTokenGetter): PrivAvdDeploy {
  const fallback = !deploy.done && !!deploy.report;
  const value = privAvdValue(resources, values ?? {});
  const paths = fallback && values
    ? createdResources(resources).map((resource) => privAvdArmPath(resource, value, values.AZURE_SUBSCRIPTION_ID ?? "")).filter((path): path is string => !!path)
    : [];
  const found = usePrivAvdFound(paths, getAzureToken, deploy.report?.deployedAt);
  if (!fallback) return deploy;
  const loading = { ...deploy, status: "loading", summary: "Loading status..." } as const;
  if (found.isLoading) return loading;
  const allFound = paths.length > 0 && paths.every((path) => found.data?.includes(path));
  if (!allFound) return deploy;
  if (deploy.lastSuccess === undefined) return loading;
  if (!deploy.lastSuccess) return deploy;
  const summary = `Deployed · last deploy ${deploy.report?.deployStatus === "cancelled" ? "cancelled" : "failed"}`;
  return { ...deploy, done: true, status: "complete", summary };
}

// A setting filled in from the Prerequisites table, before Deploy.
const isSetting = (resource: PrivAvdResource): boolean => !!resource.setting && !resource.lead && !resource.hidden;
// The variables Deploy saves to GitHub: every resource except the names shown only for display and the settings,
// which the Prerequisites table saves and shows, so Results doesn't list them again.
export const savedVariableKeys = (resources: readonly PrivAvdResource[]): string[] =>
  resources.filter((resource) => !resource.display && !isSetting(resource)).map((resource) => resource.key);
// Of those, the ones saved but never shown, e.g. an image definition's publisher.
export const hiddenVariableKeys = (resources: readonly PrivAvdResource[]): string[] =>
  resources.filter((resource) => resource.hidden && !resource.display).map((resource) => resource.key);
export const settingResources = (resources: readonly PrivAvdResource[]): PrivAvdResource[] => resources.filter(isSetting);
// Of the settings, the ones GitHub doesn't hold yet: the card waits in configure until they are saved.
export const unsavedSettingKeys = (resources: readonly PrivAvdResource[], values: Record<string, string>): string[] =>
  settingResources(resources).filter((resource) => !values[resource.key]).map((resource) => resource.key);
