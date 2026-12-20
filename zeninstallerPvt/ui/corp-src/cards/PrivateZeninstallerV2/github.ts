/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Account, Stage, StageReport } from "../../types";
import { readBlobWithProgress, type DownloadProgress } from "./download";
import { githubResponseError } from "./githubError";

const GH = "https://api.github.com";

export function getWorkflowUrl(repoFullName: string, workflowId: string): string {
  return `https://github.com/${repoFullName}/actions/workflows/${workflowId}`;
}

export function getWorkflowRunUrl(repoFullName: string, runId: string): string {
  return `https://github.com/${repoFullName}/actions/runs/${runId}`;
}

/** Accept both payload shapes returned by the GitHub Deployments API. */
function toStageReport(payload: unknown, createdAt: string, sha?: string): StageReport | null {
  let data: unknown = payload;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const at = new Date(createdAt).getTime();
  return { stage: data as Stage, createdAt: Number.isNaN(at) ? 0 : at, sha };
}

export function createGithubApi(token: string) {
  function hdr(extra: Record<string, string> = {}): Record<string, string> {
    return {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...extra,
    };
  }

  async function gh(path: string, init: RequestInit = {}): Promise<Response> {
    const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes((init.method ?? "GET").toUpperCase());
    return fetch(`${GH}${path}`, {
      ...init,
      headers: { ...hdr(isWrite ? { "Content-Type": "application/json" } : {}), ...init.headers },
    });
  }

  async function paginate<T>(path: string): Promise<T[]> {
    const results: T[] = [];
    let url: string | null = `${GH}${path}${path.includes("?") ? "&" : "?"}per_page=100`;
    while (url) {
      const res = await fetch(url, { headers: hdr() });
      if (!res.ok) throw await githubResponseError(res, "GitHub API request failed");
      const data = await res.json();
      const page: T[] = Array.isArray(data) ? data : ((Object.values(data as object).find(Array.isArray) as T[]) ?? []);
      results.push(...page);
      const link = res.headers.get("Link");
      url = link?.match(/<([^>]+)>;\s*rel="next"/)?.[1] ?? null;
    }
    return results;
  }

  async function fetchVariables(account: Account, repo: string, envName: string): Promise<Record<string, string>> {
    const all = await paginate<{ name: string; value: string }>(`/repos/${account.login}/${repo}/environments/${encodeURIComponent(envName)}/variables`);
    return Object.fromEntries(all.map((v) => [v.name, v.value]));
  }

  async function createVariable(account: Account, repo: string, name: string, value: string, envName: string): Promise<void> {
    const res = await gh(`/repos/${account.login}/${repo}/environments/${encodeURIComponent(envName)}/variables`, {
      method: "POST",
      body: JSON.stringify({ name, value }),
    });
    if (!res.ok) throw new Error(`Failed to create variable "${name}": ${res.status}`);
  }

  async function updateVariable(account: Account, repo: string, name: string, value: string, envName: string): Promise<void> {
    const res = await gh(`/repos/${account.login}/${repo}/environments/${encodeURIComponent(envName)}/variables/${name}`, {
      method: "PATCH",
      body: JSON.stringify({ name, value }),
    });
    if (!res.ok) throw new Error(`Failed to update variable "${name}": ${res.status}`);
  }

  async function deleteVariable(account: Account, repo: string, name: string, envName: string): Promise<void> {
    const res = await gh(`/repos/${account.login}/${repo}/environments/${encodeURIComponent(envName)}/variables/${name}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error(`Failed to delete variable "${name}": ${res.status}`);
  }

  async function fetchStageReport(
    account: Account,
    repo: string,
    envName: string,
    dir: string,
    kind: "plan" | "deploy" | "build",
    perPage: number = 1
  ): Promise<StageReport | null> {
    const params = new URLSearchParams({ environment: envName, task: `${kind}:${dir}`, per_page: perPage.toString() });
    const res = await gh(`/repos/${account.login}/${repo}/deployments?${params}`);
    if (!res.ok) throw new Error(`Failed to fetch the report for "${dir}": ${res.status}`);
    const [latest] = (await res.json()) as { payload: unknown; created_at: string; sha?: string }[];
    return latest ? toStageReport(latest.payload, latest.created_at, latest.sha) : null;
  }

  /** Download raw bytes for deployment and report progress when requested. */
  async function fetchArtifactZip(account: Account, repo: string, artifactId: number, onProgress?: DownloadProgress): Promise<Blob> {
    const res = await gh(`/repos/${account.login}/${repo}/actions/artifacts/${artifactId}/zip`);
    if (!res.ok) throw new Error(`Failed to download the package: ${res.status}`);
    return readBlobWithProgress(res, onProgress);
  }

  async function triggerWorkflow(account: Account, repo: string, workflowId: string, githubEnvName: string, ref: string, dir?: string): Promise<void> {
    const res = await gh(`/repos/${account.login}/${repo}/actions/workflows/${workflowId}/dispatches`, {
      method: "POST",
      body: JSON.stringify({ ref, inputs: { github_env_name: githubEnvName, dir } }), // Workflows without a dir input reject it.
    });
    if (res.status === 404) throw new Error(`Build workflow for ${workflowId} is not found.`);
    if (!res.ok) throw new Error(`Failed to trigger workflow: ${res.status}`);
  }

  return { fetchVariables, createVariable, updateVariable, deleteVariable, fetchStageReport, fetchArtifactZip, triggerWorkflow };
}

export type ApiProvider = ReturnType<typeof createGithubApi>;
