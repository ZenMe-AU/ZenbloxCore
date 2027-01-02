/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { githubResponseError } from "../../api/githubError";
import { toStageReport } from "../../logic/stage";
import type { Account, StageReport } from "../../types";
import { PRIVAVD_IMAGE_DIR } from "./config";

// One page of this card's deploy reports, newest first.
export async function fetchDeployReports(token: string, account: Account, repo: string, envName: string, perPage: number, page: number): Promise<(StageReport | null)[]> {
  const params = new URLSearchParams({ environment: envName, task: `deploy:${PRIVAVD_IMAGE_DIR}`, per_page: perPage.toString(), page: page.toString() });
  const res = await fetch(`https://api.github.com/repos/${account.login}/${repo}/deployments?${params}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!res.ok) throw new Error(`Failed to fetch the deploy reports: ${res.status}`);
  const deployments = (await res.json()) as { payload: unknown; created_at: string; sha?: string }[];
  return deployments.map((deployment) => toStageReport(deployment.payload, deployment.created_at, deployment.sha));
}

// The workflow's newest unfinished run with this run-name.
export async function fetchActiveRun(token: string, account: Account, repo: string, workflowId: string, runName: string): Promise<{ id: string; createdAt: number } | null> {
  const res = await fetch(`https://api.github.com/repos/${account.login}/${repo}/actions/workflows/${workflowId}/runs?per_page=30`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!res.ok) throw await githubResponseError(res, "Could not read the workflow runs");
  const data = (await res.json()) as { workflow_runs?: { id: number; status: string; display_title: string; created_at: string }[] };
  const run = data.workflow_runs?.find((candidate) => candidate.status !== "completed" && candidate.display_title === runName);
  return run ? { id: String(run.id), createdAt: new Date(run.created_at).getTime() } : null;
}

// The step a run is on now; null while it is queued or between steps.
export async function fetchCurrentStep(token: string, account: Account, repo: string, runId: string): Promise<string | null> {
  const res = await fetch(`https://api.github.com/repos/${account.login}/${repo}/actions/runs/${runId}/jobs`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!res.ok) throw await githubResponseError(res, "Could not read the run's jobs");
  const data = (await res.json()) as { jobs?: { steps?: { name: string; status: string }[] }[] };
  return data.jobs?.flatMap((job) => job.steps ?? []).find((step) => step.status === "in_progress")?.name ?? null;
}

// The job page anchored at the first failed step, which GitHub opens with that step's log expanded.
export async function fetchFailedStepUrl(token: string, account: Account, repo: string, runId: string): Promise<string | null> {
  const res = await fetch(`https://api.github.com/repos/${account.login}/${repo}/actions/runs/${runId}/jobs`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!res.ok) throw await githubResponseError(res, "Could not read the run's jobs");
  const data = (await res.json()) as { jobs?: { html_url: string; steps?: { number: number; conclusion: string | null }[] }[] };
  for (const job of data.jobs ?? []) {
    const step = job.steps?.find((candidate) => candidate.conclusion === "failure");
    if (step) return `${job.html_url}#step:${step.number}:1`;
  }
  return null;
}
