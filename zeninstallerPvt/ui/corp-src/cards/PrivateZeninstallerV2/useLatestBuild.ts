/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Dispatch } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiProvider } from "./github";
import type { SharedCard } from "../../appContext";
import { shouldReportBuildFailure, type BuildFailureReport } from "./buildStatus";
import { POLL_DELAYS_MS } from "./config";
import { cardId, repoCardId, type PartError, type PartEvent } from "./stateMachine";
import { reportError } from "./errors";

export type GithubTarget = NonNullable<SharedCard<typeof repoCardId>["githubRepository"]>;

// What a build workflow recorded, as the card reads it back off the Deployments API.
export type Build = { version: string; sha: string; runId: string; artifactId: number | null; builtAt: number };

type BuildReports<Built extends Build> = { build: Built | null; buildReportedAt: number; failure: BuildFailureReport | null };

// A part's latest build and its Build command. A failure report newer than the last build stands for the part's latest attempt.
export function useLatestBuild<Built extends Build>({ api, repository, dir, workflow, partName, dispatch }: {
  api: ApiProvider | null;
  repository: GithubTarget | null;
  dir: "backend" | "frontend"; // The reports' task, as the workflow records it.
  workflow: string;
  partName: string; // For the messages: backend or frontend.
  dispatch: Dispatch<PartEvent>;
}) {
  const queryClient = useQueryClient();
  const queryKey = [cardId, "build", dir, repository?.account.login, repository?.repository.name, repository?.environment.name];
  // Both reports, so an unsuccessful run is visible without losing the last usable artifact.
  const read = async (): Promise<BuildReports<Built>> => {
    const { account, repository: repo, environment } = repository!;
    const [report, failure] = await Promise.all([
      api!.fetchStageReport(account, repo.name, environment.name, dir, "build"),
      api!.fetchStageReport(account, repo.name, environment.name, `${dir}-failure`, "build"),
    ]);
    return {
      build: (report?.stage as unknown as Built) ?? null,
      buildReportedAt: report?.createdAt ?? 0,
      failure: failure ? { runId: (failure.stage as unknown as { runId: string }).runId, reportedAt: failure.createdAt } : null,
    };
  };
  const query = useQuery({ queryKey, enabled: !!api && !!repository, staleTime: Infinity, retry: false, queryFn: async () => {
    const correlationId = crypto.randomUUID().replaceAll("-", "");
    try { return await read(); } catch (error) { reportError(`read ${partName} build`, error, correlationId, true); throw error; }
  } });
  const reports = query.data;
  const failed = reports?.failure && shouldReportBuildFailure(reports.failure, null, reports.build, reports.buildReportedAt) ? reports.failure : null;

  // Starts the workflow, then waits for a new build or a new failure; the report it finds becomes the latest.
  const build = async (correlationId: string) => {
    if (!api || !repository) return;
    const { account, repository: repo, environment } = repository;
    dispatch({ type: "build-started", correlationId });
    const before = reports;
    try {
      await api.triggerWorkflow(account, repo.name, workflow, environment.name, environment.name);
      for (const delay of POLL_DELAYS_MS) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        const latest = await read();
        const newFailure = !!latest.failure && shouldReportBuildFailure(latest.failure, before?.failure ?? null, latest.build, latest.buildReportedAt);
        if (newFailure || (latest.build && latest.build.builtAt > (before?.build?.builtAt ?? 0))) {
          queryClient.setQueryData(queryKey, latest);
          dispatch({ type: "build-finished", correlationId });
          return;
        }
      }
      dispatch({ type: "build-finished", correlationId, error: { message: "The build is taking longer than expected — check GitHub Actions.", summary: "Build status unavailable" } });
    } catch (error) {
      reportError(`build ${partName}`, error, correlationId);
      dispatch({ type: "build-finished", correlationId, error: { message: "Could not start or check the build. Check the browser console for details.", summary: "Build error" } });
    }
  };

  const error: PartError | null = failed ? { message: `The ${partName} build failed. Check the workflow run in GitHub.`, summary: "Build error" }
    : query.isError ? { message: "Could not read the latest build. Check the browser console for details.", summary: "Build status unavailable" }
    : null;
  return { latest: reports?.build ?? null, loading: query.isLoading, failedRunId: failed?.runId ?? null, error, build };
}
