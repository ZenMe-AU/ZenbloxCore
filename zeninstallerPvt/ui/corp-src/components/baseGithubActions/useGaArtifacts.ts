/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useQuery } from "@tanstack/react-query";
import { fetchLogArtifact, fetchPlan } from "./api";
import type { GithubSession } from "./api";
import type { Account, PlanItem, PlanSummary, GaReport } from "./types";
import { computePlanSummary } from "../../logic/stage";

type GaArtifactsOptions = {
  account: Account | null;
  repoName: string;
  report: GaReport;
  readingDuringStatusUpdate: boolean;
  githubSession?: GithubSession | null;
  githubSessionKey?: string | null;
};

export function useGaArtifacts({
  account,
  repoName,
  report,
  readingDuringStatusUpdate,
  githubSession,
  githubSessionKey,
}: GaArtifactsOptions) {
  const readPlanQuery = useQuery({
    queryKey: ["ga-card", "plan-artifact", githubSessionKey, account?.login, repoName, report.planJsonId],
    enabled: !!account && !!repoName && report.status === "success" && !!report.planJsonId && !readingDuringStatusUpdate,
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<{ items: PlanItem[]; summary: PlanSummary }> => {
      try {
        const data = await fetchPlan(report.planJsonId!, account!, repoName, githubSession);
        const items: PlanItem[] = data.resource_changes || [];
        return { items, summary: computePlanSummary(items) };
      } catch (error) {
        console.error(`[BaseGithubActions ${report.stage}] Failed to read plan details`, { error: { name: "UnexpectedError" } });
        throw error;
      }
    },
  });

  const readPlanLogQuery = useQuery({
    queryKey: ["ga-card", "plan-log", githubSessionKey, account?.login, repoName, report.planLogId],
    enabled: !!account && !!repoName && report.status === "failed" && !!report.planLogId,
    staleTime: Infinity,
    retry: false,
    queryFn: () => fetchLogArtifact(account!, repoName, report.planLogId!, githubSession),
  });

  const readDeployLogQuery = useQuery({
    queryKey: ["ga-card", "deploy-log", githubSessionKey, account?.login, repoName, report.deployLogId],
    enabled: !!account && !!repoName && report.deployStatus === "failed" && !!report.deployLogId,
    staleTime: Infinity,
    retry: false,
    queryFn: () => fetchLogArtifact(account!, repoName, report.deployLogId!, githubSession),
  });

  return {
    readPlan: readPlanQuery.data,
    readPlanPending: readPlanQuery.isPending,
    readPlanError: readPlanQuery.isError ? "Couldn't read the plan details. Update the plan and try again." : null,
    readPlanLog: readPlanLogQuery.data ?? null,
    readPlanLogPending: readPlanLogQuery.isPending,
    readDeployLog: readDeployLogQuery.data ?? null,
    readDeployLogPending: readDeployLogQuery.isPending,
  };
}
