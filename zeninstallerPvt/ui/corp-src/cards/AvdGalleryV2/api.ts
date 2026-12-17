/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ARM, azFetch, GRAPH } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import { ARM_SCOPES } from "../../config/azureConfig";
import { toStageReport } from "../../logic/stage";
import type { Account, AzureAccount, StageReport } from "../../types";
import { PRIVAVD_GALLERY_DIR, USER_READ_SCOPES } from "./config";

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

// The user's country code, null when unset.
export async function getUsageLocation(account: AzureAccount, tenantId?: string): Promise<string | null> {
  const token = await getToken(account, USER_READ_SCOPES, tenantId);
  const user: { usageLocation?: string | null } = await azFetch(token, GRAPH, "/me?$select=usageLocation");
  return user.usageLocation || null;
}

// Region names offering the resource type.
export async function listServiceLocations(account: AzureAccount, subscriptionId: string, service: `${string}/${string}`, tenantId?: string): Promise<string[]> {
  const token = await getToken(account, ARM_SCOPES, tenantId);
  const [namespace, type] = service.split("/");
  const data: { resourceTypes?: { resourceType: string; locations?: string[] }[] } = await azFetch(token, ARM, `/subscriptions/${subscriptionId}/providers/${namespace}?api-version=2021-04-01`);
  const locations = data.resourceTypes?.find(({ resourceType }) => resourceType.toLowerCase() === type.toLowerCase())?.locations ?? [];
  return locations.map((name) => name.toLowerCase().replaceAll(" ", ""));
}
