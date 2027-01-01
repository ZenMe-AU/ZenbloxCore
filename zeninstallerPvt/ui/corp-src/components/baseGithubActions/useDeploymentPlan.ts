/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchActiveRun, type ActiveRun } from "../../api/github";
import { fetchGaReport, getPlanEnv, triggerWorkflow } from "./api";
import type { GithubSession } from "./api";
import type { Account, Branch, GaResult, GhEnv, PlanSummary, GaReport, GaCardDefinition } from "./types";

// Workflow reports and dispatches use the deployment directory; card IDs are UI-only identities.
type GaKey = GaCardDefinition["dir"];

interface PollContext {
  attempt: number;
  triggerTime: number;
  cardKey: GaKey;
  kind: "plan" | "deploy";
  generation: number;
}

type OperationKind = "plan" | "deploy";
export type StartDeployment = (isCurrent: () => boolean, onDispatched: (runId: string | null) => void) => Promise<boolean>;
export type GaRun =
  | { state: "active"; kind: OperationKind; countdown: number; retryCount: number; runId?: string | null }
  | { state: "error"; kind: OperationKind; error: string; runId?: string | null };
export type GaOperation = GaRun | { state: "idle" };
export type PlanEnvironmentStatus = "not-needed" | "pending" | "missing" | "error" | "ready";

export interface UseDeploymentPlan {
  latestSha?: string;
  reports: GaReport[];
  reportSummaries: Record<string, PlanSummary>;
  hasPlan: boolean;
  reportsLoading: boolean;
  reportsError: boolean;
  retryReports: () => void;
  runs: Partial<Record<GaKey, GaRun>>;
  deployedEnv: Record<string, string> | null;
  planEnvironmentStatus: PlanEnvironmentStatus;
  retryPlanEnvironment: () => void;
  // Both take just the card key: the hook already holds the definitions, selected
  // env and the branches, so handing them back in would be a second source for the same value.
  onRun: (cardKey: GaKey) => Promise<void>;
  deployCard: (cardKey: GaKey, start: StartDeployment) => Promise<void>;
  forcePlan: (cardKey: GaKey) => Promise<void>;
  forceDeploy: (cardKey: GaKey, start: StartDeployment) => Promise<void>;
  forceIdle: (cardKey: GaKey) => void;
  forceError: (cardKey: GaKey, kind: OperationKind) => void;
  setReportSummary: (key: GaKey, summary: PlanSummary) => void;
}

const POLL_DELAYS = [150, 180, 200, 300];
// Must match run-name in plan.yml and deploy.yml.
const RUN_NAME_PREFIXES = { plan: "Plan", deploy: "Priv Apply" } as const;

type GaResults = Map<GaKey, { plan: GaResult | null; deploy: GaResult | null }>;

async function readGaResults(
  account: Account,
  repoName: string,
  envName: string,
  cardDefinitions: readonly GaCardDefinition[],
  githubSession?: GithubSession | null,
): Promise<GaResults> {
  const readResult = async (cardKey: GaKey, kind: "plan" | "deploy") => {
    try {
      return await fetchGaReport(account, repoName, envName, cardKey, kind, githubSession);
    } catch (error) {
      console.error(`[BaseGithubActions ${cardKey}] Failed to read ${kind} report`, { error: { name: "UnexpectedError" } });
      throw error;
    }
  };
  const entries = await Promise.all(cardDefinitions.map(async ({ dir }) => {
    const [plan, deploy] = await Promise.all([
      readResult(dir, "plan"),
      readResult(dir, "deploy"),
    ]);
    return [dir, { plan, deploy }] as const;
  }));
  return new Map(entries);
}

type ActiveCardRun = ActiveRun & { dir: GaKey; kind: OperationKind };

// Each card's newest unfinished plan or deploy run.
async function readActiveRuns(account: Account, repoName: string, envName: string, cardDefinitions: readonly GaCardDefinition[], githubSession: GithubSession): Promise<ActiveCardRun[]> {
  const readRun = async ({ dir, workflowId, deployWorkflowId }: GaCardDefinition, kind: OperationKind) => {
    const run = await fetchActiveRun(
      githubSession.token.reveal(), account, repoName, kind === "plan" ? workflowId : deployWorkflowId, `${RUN_NAME_PREFIXES[kind]} ${dir} @ ${envName}`,
    ).catch(() => {
      console.warn(`[BaseGithubActions ${dir}] Couldn't look for a running ${kind}`, { error: { name: "UnexpectedError" } });
      return null;
    });
    return run && { ...run, dir, kind };
  };
  const runs = await Promise.all(cardDefinitions.map(async (definition) => {
    const [plan, deploy] = await Promise.all([readRun(definition, "plan"), readRun(definition, "deploy")]);
    return plan && deploy ? (deploy.createdAt > plan.createdAt ? deploy : plan) : plan ?? deploy;
  }));
  return runs.filter((run) => run !== null);
}

function mergeGaResults(cardDefinitions: readonly GaCardDefinition[], results: GaResults): GaReport[] {
  return cardDefinitions.map(({ dir }) => {
    const { plan, deploy } = results.get(dir) ?? { plan: null, deploy: null };
    if (!plan && !deploy) return { stage: dir, status: "pending" as const };
    return { ...plan?.stage, ...deploy?.stage, stage: dir, planSha: plan?.sha } as GaReport;
  });
}

function reportedEnvironmentId(results: GaResults): number | null {
  const newestPlan = [...results.values()]
    .map(({ plan }) => plan)
    .filter((result): result is GaResult => !!result)
    .sort((left, right) => right.createdAt - left.createdAt)[0];
  return typeof newestPlan?.stage.envId === "number" ? newestPlan.stage.envId : null;
}

function gaResultKey(report: GaReport): string {
  return `${report.runId ?? ""}|${report.planJsonId ?? ""}|${report.planSha ?? ""}`;
}

export function useDeploymentPlan(opts: {
  account: Account | null;
  repoName: string | null;
  cardDefinitions: readonly GaCardDefinition[];
  selectedEnv: GhEnv | null;
  branches: Branch[];
  branchMatchError: string | null;
  envReady: boolean;
  githubSession?: GithubSession | null;
  githubSessionKey?: string | null;
}): UseDeploymentPlan {
  const accountRef = useRef(opts.account);
  const repoNameRef = useRef(opts.repoName);
  const cardDefinitionsRef = useRef(opts.cardDefinitions);
  const selectedEnvRef = useRef(opts.selectedEnv);
  const branchesRef = useRef(opts.branches);
  const envReadyRef = useRef(opts.envReady);
  useLayoutEffect(() => {
    accountRef.current = opts.account;
    repoNameRef.current = opts.repoName;
    cardDefinitionsRef.current = opts.cardDefinitions;
    selectedEnvRef.current = opts.selectedEnv;
    branchesRef.current = opts.branches;
    envReadyRef.current = opts.envReady;
  });

  const queryClient = useQueryClient();
  const matchedBranchName = opts.branches.find(
    (branch) => branch.name.toLowerCase() === opts.selectedEnv?.name.toLowerCase(),
  )?.name;
  const canReadResults = opts.githubSession !== null && !!opts.account && !!opts.repoName && !!opts.selectedEnv && !!matchedBranchName && !opts.branchMatchError;
  const gaResultsQueryKey = [
    "ga-card", "results", opts.githubSessionKey, opts.account?.login, opts.repoName, opts.selectedEnv?.name,
    opts.cardDefinitions.map(({ dir }) => dir),
  ];
  const resultsQuery = useQuery({
    queryKey: gaResultsQueryKey,
    enabled: canReadResults,
    retry: false,
    queryFn: () => readGaResults(opts.account!, opts.repoName!, opts.selectedEnv!.name, opts.cardDefinitions, opts.githubSession),
  });
  const results = useMemo(() => resultsQuery.data ?? new Map<GaKey, { plan: GaResult | null; deploy: GaResult | null }>(), [resultsQuery.data]);
  const reports = useMemo(() => mergeGaResults(opts.cardDefinitions, results), [opts.cardDefinitions, results]);
  const reportsRef = useRef<GaReport[]>(reports);
  useLayoutEffect(() => {
    reportsRef.current = reports;
  });
  const hasPlan = resultsQuery.isPending ? true : [...results.values()].some(({ plan, deploy }) => !!plan || !!deploy);
  const reportsLoading = canReadResults && resultsQuery.isPending;
  const reportsError = canReadResults && resultsQuery.isError;

  // Finds a run started before a page reload or from GitHub.
  const activeRunsQuery = useQuery({
    queryKey: ["ga-card", "active-runs", ...gaResultsQueryKey.slice(2)],
    enabled: canReadResults && !!opts.githubSession,
    staleTime: 0,
    queryFn: () => readActiveRuns(opts.account!, opts.repoName!, opts.selectedEnv!.name, opts.cardDefinitions, opts.githubSession!),
  });
  const activeRuns = activeRunsQuery.isFetching ? undefined : activeRunsQuery.data;

  const environmentId = reportedEnvironmentId(results);
  const deployedEnvironmentQuery = useQuery({
    queryKey: ["ga-card", "deployed-environment", opts.githubSessionKey, opts.account?.login, opts.repoName, environmentId],
    enabled: canReadResults && !!environmentId,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      try {
        return await getPlanEnv(opts.account!, opts.repoName!, environmentId!, opts.githubSession);
      } catch (error) {
        console.error(`[BaseGithubActions ${opts.cardDefinitions.map(({ dir }) => dir).join(", ")}] Failed to read plan inputs`, { error: { name: "UnexpectedError" } });
        throw error;
      }
    },
  });
  const deployedEnv = deployedEnvironmentQuery.data ?? null;
  const needsPlanEnvironment = reports.some((report) => report.status === "success");
  const planEnvironmentStatus: PlanEnvironmentStatus = !needsPlanEnvironment
    ? "not-needed"
    : !environmentId
      ? "missing"
      : deployedEnvironmentQuery.isError
        ? "error"
        : deployedEnvironmentQuery.isPending
          ? "pending"
          : deployedEnv === null ? "missing" : "ready";

  const [summaryEntries, setSummaryEntries] = useState<Partial<Record<GaKey, { resultKey: string; summary: PlanSummary }>>>({});
  const reportSummaries = useMemo(() => Object.fromEntries(reports.flatMap((report) => {
    const entry = summaryEntries[report.stage as GaKey];
    return entry && entry.resultKey === gaResultKey(report) ? [[report.stage, entry.summary]] : [];
  })), [reports, summaryEntries]);
  const environmentKey = JSON.stringify([opts.githubSessionKey, opts.account?.id, opts.repoName, opts.selectedEnv?.id]);
  const [runState, setRunState] = useState<{
    environmentKey: string;
    runs: Partial<Record<GaKey, GaRun>>;
  }>({ environmentKey, runs: {} });
  const runs = runState.environmentKey === environmentKey ? runState.runs : {};
  const setRuns = (updateRuns: (previous: Partial<Record<GaKey, GaRun>>) => Partial<Record<GaKey, GaRun>>) => {
    setRunState((previous) => ({
      environmentKey,
      runs: updateRuns(previous.environmentKey === environmentKey ? previous.runs : {}),
    }));
  };
  // One interval per card, so a second card starting a run cannot cancel the first one's.
  const tickers = useRef<Partial<Record<GaKey, ReturnType<typeof setInterval>>>>({});
  const generations = useRef<Partial<Record<GaKey, number>>>({});
  const operationNames = useRef<Partial<Record<GaKey, string>>>({});
  const trace = (cardKey: GaKey, event: string, generation: number) =>
    console.info(`[BaseGithubActions ${cardKey}] ${event} (operation ${generation})`);
  const stateName = (state: GaOperation) => state.state === "idle" ? "idle" : `${state.kind} ${state.state}`;

  const stopTicker = (cardKey: GaKey) => {
    clearInterval(tickers.current[cardKey]);
    delete tickers.current[cardKey];
  };
  const begin = (cardKey: GaKey, state: GaOperation, reason: string) => {
    stopTicker(cardKey);
    const generation = (generations.current[cardKey] ?? 0) + 1;
    generations.current[cardKey] = generation;
    const next = stateName(state);
    trace(cardKey, `${operationNames.current[cardKey] ?? "idle"} -> ${next} (${reason})`, generation);
    operationNames.current[cardKey] = next;
    setRuns((previous) => {
      const next = { ...previous };
      if (state.state === "idle") delete next[cardKey];
      else next[cardKey] = state;
      return next;
    });
    return generation;
  };
  const update = (cardKey: GaKey, generation: number, state: GaOperation) => {
    if (generations.current[cardKey] !== generation) {
      trace(cardKey, "ignored stale operation update", generation);
      return;
    }
    const next = stateName(state);
    if (operationNames.current[cardKey] !== next) {
      trace(cardKey, `${operationNames.current[cardKey] ?? "idle"} -> ${next}`, generation);
      operationNames.current[cardKey] = next;
    }
    setRuns((previous) => {
      const next = { ...previous };
      if (state.state === "idle") delete next[cardKey];
      else next[cardKey] = { runId: previous[cardKey]?.runId, ...state };
      return next;
    });
  };
  const setRunId = (cardKey: GaKey, generation: number, runId: string | null) => {
    if (generations.current[cardKey] !== generation) return;
    setRuns((previous) => {
      const current = previous[cardKey];
      return current ? { ...previous, [cardKey]: { ...current, runId } } : previous;
    });
  };
  const fail = (cardKey: GaKey, generation: number, kind: OperationKind, error: string) => {
    console.error(`[BaseGithubActions ${cardKey}] ${error}`);
    update(cardKey, generation, { state: "error", kind, error });
  };
  useEffect(() => () => {
    cardDefinitionsRef.current.forEach(({ dir }) => {
      stopTicker(dir);
      generations.current[dir] = (generations.current[dir] ?? 0) + 1;
      if (operationNames.current[dir] && operationNames.current[dir] !== "idle") {
        trace(dir, `${operationNames.current[dir]} -> idle (unmounted; stopped tracking)`, generations.current[dir]);
      }
      delete operationNames.current[dir];
    });
  }, []);
  const implRef = useRef<{
    readResultsForPoll: (ref: string, poll: PollContext) => void;
    startPollingImpl: (ref: string, attempt: number, triggerTime: number, cardKey: GaKey, kind: OperationKind, generation: number) => void;
    resumeRuns: (ref: string, active: ActiveCardRun[]) => void;
  }>({ readResultsForPoll: () => {}, startPollingImpl: () => {}, resumeRuns: () => {} });

  const startPollingImpl = (ref: string, attempt: number, triggerTime: number, cardKey: GaKey, kind: OperationKind, generation: number) => {
    if (generations.current[cardKey] !== generation) return;
    const delay = POLL_DELAYS[attempt] ?? POLL_DELAYS[POLL_DELAYS.length - 1];
    trace(cardKey, `${kind} result poll ${attempt + 1} scheduled in ${delay}s`, generation);
    stopTicker(cardKey);
    update(cardKey, generation, { state: "active", kind, countdown: delay, retryCount: attempt });
    const deadline = Date.now() + delay * 1000;
    tickers.current[cardKey] = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      update(cardKey, generation, { state: "active", kind, countdown: remaining, retryCount: attempt });
      if (remaining <= 0) {
        stopTicker(cardKey);
        implRef.current.readResultsForPoll(ref, { attempt, triggerTime, cardKey, kind, generation });
      }
    }, 1000);
  };

  const readResultsForPoll = (ref: string, poll: PollContext) => {
    const account = accountRef.current;
    const repoName = repoNameRef.current;
    const envName = selectedEnvRef.current?.name;
    const definitions = cardDefinitionsRef.current;
    if (!account || !repoName || !envName) return;

    void readGaResults(account, repoName, envName, definitions, opts.githubSession).then((byKey) => {
      if (generations.current[poll.cardKey] !== poll.generation) {
        trace(poll.cardKey, "ignored stale result response", poll.generation);
        return;
      }
      queryClient.setQueryData(gaResultsQueryKey, byKey);
      const reported = byKey.get(poll.cardKey)?.[poll.kind]?.createdAt ?? 0;
      if (reported <= poll.triggerTime) {
        const next = poll.attempt + 1;
        if (next >= POLL_DELAYS.length) {
          fail(poll.cardKey, poll.generation, poll.kind, "Workflow is taking too long. Please check GitHub Actions.");
        } else {
          implRef.current.startPollingImpl(ref, next, poll.triggerTime, poll.cardKey, poll.kind, poll.generation);
        }
        return;
      }
      trace(poll.cardKey, `${poll.kind} result received; polling complete`, poll.generation);
      update(poll.cardKey, poll.generation, { state: "idle" });
    }).catch(() => {
      if (generations.current[poll.cardKey] !== poll.generation) {
        trace(poll.cardKey, "ignored stale result failure", poll.generation);
        return;
      }
      fail(poll.cardKey, poll.generation, poll.kind, "Could not read the GitHub Actions results");
    });
  };

  const resumeRuns = (ref: string, active: ActiveCardRun[]) => active.forEach(({ dir, kind, id, createdAt }) => {
    const reported = results.get(dir)?.[kind]?.createdAt ?? 0;
    if (reported > createdAt || (operationNames.current[dir] ?? "idle") !== "idle") return;
    const generation = begin(dir, { state: "active", kind, countdown: 0, retryCount: 0, runId: id }, "found a running workflow");
    startPollingImpl(ref, 0, createdAt, dir, kind, generation);
  });

  useLayoutEffect(() => {
    implRef.current.readResultsForPoll = readResultsForPoll;
    implRef.current.startPollingImpl = startPollingImpl;
    implRef.current.resumeRuns = resumeRuns;
  });

  useEffect(() => {
    cardDefinitionsRef.current.forEach(({ dir }) => {
      stopTicker(dir);
      generations.current[dir] = (generations.current[dir] ?? 0) + 1;
      if (operationNames.current[dir] && operationNames.current[dir] !== "idle") {
        trace(dir, `${operationNames.current[dir]} -> idle (environment changed; stopped tracking)`, generations.current[dir]);
      }
      delete operationNames.current[dir];
    });
  }, [opts.selectedEnv?.id, opts.account?.id, opts.repoName, opts.githubSession]);

  useEffect(() => {
    if (activeRuns && matchedBranchName && !resultsQuery.isPending) implRef.current.resumeRuns(matchedBranchName, activeRuns);
  }, [activeRuns, matchedBranchName, resultsQuery.isPending]);

  const runPlan = async (cardKey: GaKey, forced: boolean) => {
    const acc = accountRef.current;
    const repo = repoNameRef.current;
    const env = selectedEnvRef.current;
    const definition = cardDefinitionsRef.current.find((item) => item.dir === cardKey);
    if (!forced && (!acc || !repo || !envReadyRef.current || !env || !definition)) return;
    const generation = begin(cardKey, { state: "active", kind: "plan", countdown: 0, retryCount: 0 }, forced ? "forced" : "plan requested");
    if (!acc || !repo || !env || !definition?.workflowId) {
      fail(cardKey, generation, "plan", "Cannot start plan: account, repository, environment, and workflow are required.");
      return;
    }
    // Starting a new plan invalidates any summary computed from the previous report.
    setSummaryEntries((previous) => {
      const next = { ...previous };
      delete next[cardKey];
      return next;
    });
    const triggerTime = Date.now();
    try {
      const runId = await triggerWorkflow(acc, repo, definition.workflowId, env.name, env.name, definition.dir, opts.githubSession);
      setRunId(cardKey, generation, runId);
    } catch {
      console.error(`[BaseGithubActions ${cardKey}] Failed to trigger workflow`, { error: { name: "UnexpectedError" } });
      fail(cardKey, generation, "plan", "Failed to trigger workflow");
      return;
    }
    if (generations.current[cardKey] !== generation) {
      trace(cardKey, "ignored stale plan dispatch result", generation);
      return;
    }
    trace(cardKey, "plan workflow dispatched", generation);

    const matchedBranch = branchesRef.current.find((b) => b.name.toLowerCase() === env.name.toLowerCase());
    if (!matchedBranch) {
      fail(cardKey, generation, "plan", `No branch found matching env "${env.name}"`);
      return;
    }
    implRef.current.startPollingImpl(matchedBranch.name, 0, triggerTime, cardKey, "plan", generation);
  };
  const onRun = (cardKey: GaKey) => runPlan(cardKey, false);
  const forcePlan = (cardKey: GaKey) => runPlan(cardKey, true);

  const startDeploy = async (cardKey: GaKey, start: StartDeployment, forced: boolean) => {
    const generation = begin(cardKey, { state: "active", kind: "deploy", countdown: 0, retryCount: 0 }, forced ? "forced" : "deploy requested");
    const env = selectedEnvRef.current;
    const report = reportsRef.current.find((item) => item.stage === cardKey);
    const definition = cardDefinitionsRef.current.find((item) => item.dir === cardKey);
    if (!accountRef.current || !repoNameRef.current || !env || !report?.runId || !definition?.deployWorkflowId) {
      fail(cardKey, generation, "deploy", "Cannot start deployment: account, repository, environment, and plan run are required.");
      return;
    }
    const triggerTime = Date.now();
    trace(cardKey, "starting deployment terminal and workflow", generation);
    try {
      if (!await start(() => generations.current[cardKey] === generation, (runId) => setRunId(cardKey, generation, runId))) {
        if (generations.current[cardKey] !== generation) {
          trace(cardKey, "ignored stale deploy startup result", generation);
          return;
        }
        fail(cardKey, generation, "deploy", "Failed to start the deployment terminal.");
        return;
      }
    } catch {
      console.error(`[BaseGithubActions ${cardKey}] Failed to start the deployment terminal`, { error: { name: "UnexpectedError" } });
      fail(cardKey, generation, "deploy", "Failed to start the deployment terminal.");
      return;
    }
    if (generations.current[cardKey] !== generation) {
      trace(cardKey, "ignored stale deploy startup result", generation);
      return;
    }
    trace(cardKey, "deployment workflow dispatched", generation);
    const ref = branchesRef.current.find((b) => b.name.toLowerCase() === env.name.toLowerCase())?.name ?? env.name;
    implRef.current.startPollingImpl(ref, 0, triggerTime, cardKey, "deploy", generation);
  };
  const deployCard = (cardKey: GaKey, start: StartDeployment) => startDeploy(cardKey, start, false);
  const forceDeploy = (cardKey: GaKey, start: StartDeployment) => startDeploy(cardKey, start, true);

  const forceIdle = (cardKey: GaKey) => { begin(cardKey, { state: "idle" }, "forced"); };
  const forceError = (cardKey: GaKey, kind: OperationKind) => {
    begin(cardKey, { state: "error", kind, error: `Forced ${kind} error state; no workflow failure is implied.` }, "forced");
  };

  const setReportSummary = useCallback((key: GaKey, summary: PlanSummary) => {
    const report = reportsRef.current.find((item) => item.stage === key);
    if (!report) return;
    setSummaryEntries((previous) => ({
      ...previous,
      [key]: { resultKey: gaResultKey(report), summary },
    }));
  }, []);

  const latestSha = opts.branches.find((b) => b.name.toLowerCase() === opts.selectedEnv?.name.toLowerCase())?.commit;

  return {
    latestSha,
    reports,
    reportSummaries,
    hasPlan,
    reportsLoading,
    reportsError,
    retryReports: () => { void resultsQuery.refetch(); },
    runs,
    deployedEnv,
    planEnvironmentStatus,
    retryPlanEnvironment: () => { void deployedEnvironmentQuery.refetch(); },
    onRun,
    deployCard,
    forcePlan,
    forceDeploy,
    forceIdle,
    forceError,
    setReportSummary,
  };
}
