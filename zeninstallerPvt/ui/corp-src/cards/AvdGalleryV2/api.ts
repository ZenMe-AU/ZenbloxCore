/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { toStageReport } from "../../logic/stage";
import type { Account, StageReport } from "../../types";
import { PRIVAVD_GALLERY_DIR } from "./config";

// One page of this card's deploy reports, newest first.
export async function fetchDeployReports(token: string, account: Account, repo: string, envName: string, perPage: number, page: number): Promise<(StageReport | null)[]> {
  const params = new URLSearchParams({ environment: envName, task: `deploy:${PRIVAVD_GALLERY_DIR}`, per_page: perPage.toString(), page: page.toString() });
  const res = await fetch(`https://api.github.com/repos/${account.login}/${repo}/deployments?${params}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!res.ok) throw new Error(`Failed to fetch the deploy reports: ${res.status}`);
  const deployments = (await res.json()) as { payload: unknown; created_at: string; sha?: string }[];
  return deployments.map((deployment) => toStageReport(deployment.payload, deployment.created_at, deployment.sha));
}
