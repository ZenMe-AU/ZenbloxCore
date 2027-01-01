/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ARM_SCOPES } from "../../config/azureConfig";
import { REMOTE_TERMINAL_TTL_SECONDS } from "../../config/remoteTerminal";
import { requireMsToken, type AzureTokenGetter } from "../../auth/msal";
import { githubResponseError } from "../../api/githubError";
import type { SessionCredentials } from "../../logic/remoteTerminal";
import type { Account } from "../../types";

async function relayFetch(apiUrl: string, path: string, init: RequestInit, getAzureToken: AzureTokenGetter): Promise<Response> {
  if (!apiUrl.trim()) throw new Error("Core Infra API URL is unavailable. Recheck Private Zeninstaller Environment before deploying.");
  const headers: Record<string, string> = {
    ...((init.headers as Record<string, string>) ?? {}),
    "Zb.Msal.Authorization": `Bearer ${await getAzureToken(ARM_SCOPES)}`,
    ...((init.method ?? "GET").toUpperCase() === "POST" ? { "X-CSRF-Token": "1" } : {}),
  };
  return fetch(`${apiUrl.replace(/\/+$/, "")}${path}`, { ...init, headers });
}

export async function registerSession(apiUrl: string, { sessionId, accessToken }: SessionCredentials, getAzureToken: AzureTokenGetter = requireMsToken): Promise<void> {
  const res = await relayFetch(apiUrl, "/terminal/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, accessToken, ttlSeconds: REMOTE_TERMINAL_TTL_SECONDS }),
  }, getAzureToken);
  if (!res.ok) throw new Error(`Failed to register the terminal session: ${res.status}`);
}

async function readClientUrl(res: Response): Promise<string> {
  if (!res.ok) throw new Error(`Failed to negotiate the terminal session: ${res.status}`);
  const data = await res.json();
  const clientUrl = typeof data.url === "string" ? data.url : data.url?.url;
  if (typeof clientUrl !== "string") throw new Error("Unexpected negotiate response");
  return clientUrl;
}

export async function negotiateSession(apiUrl: string, { sessionId, accessToken }: SessionCredentials, getAzureToken: AzureTokenGetter = requireMsToken): Promise<string> {
  const params = new URLSearchParams({ session: sessionId, token: accessToken });
  const res = await relayFetch(apiUrl, `/terminal/negotiate?${params}`, { method: "POST" }, getAzureToken);
  return readClientUrl(res);
}

// For a browser that didn't start the session and has only its id. Null once the session is gone or expired.
export async function reconnectSession(apiUrl: string, sessionId: string, getAzureToken: AzureTokenGetter = requireMsToken): Promise<string | null> {
  const params = new URLSearchParams({ session: sessionId });
  const res = await relayFetch(apiUrl, `/terminal/reconnect?${params}`, { method: "POST" }, getAzureToken);
  if (res.status === 404 || res.status === 410) return null;
  return readClientUrl(res);
}

// Must match the step name in deploy.yml and deployPrivAvd.yml.
const SESSION_STEP = /^Terminal session #([0-9a-f-]{36})$/i;

export type RunSession = { status: "found"; sessionId: string } | { status: "pending" } | { status: "none" };

// The terminal session a deploy run belongs to, which the workflow puts in its first step's name.
export async function fetchRunSession(token: string, account: Account, repo: string, runId: string): Promise<RunSession> {
  const res = await fetch(`https://api.github.com/repos/${account.login}/${repo}/actions/runs/${runId}/jobs`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!res.ok) throw await githubResponseError(res, "Could not read the run's jobs");
  const data = (await res.json()) as { jobs?: { status: string; steps?: { number: number; name: string; status: string }[] }[] };
  const jobs = data.jobs ?? [];
  if (jobs.length > 0 && jobs.every((job) => job.status === "completed")) return { status: "none" };
  const steps = jobs.flatMap((job) => job.steps ?? []);
  for (const step of steps) {
    const sessionId = SESSION_STEP.exec(step.name)?.[1];
    if (sessionId) return { status: "found", sessionId };
  }
  // Step 1 is GitHub's own setup; past it, this workflow has no session step.
  const pastFirstStep = steps.some((step) => step.number > 1 && (step.status === "in_progress" || step.status === "completed"));
  return { status: pastFirstStep ? "none" : "pending" };
}

export async function deleteSession(apiUrl: string, sessionId: string, getAzureToken: AzureTokenGetter = requireMsToken): Promise<void> {
  try {
    const res = await relayFetch(apiUrl, `/terminal/session/${sessionId}`, { method: "DELETE" }, getAzureToken);
    if (!res.ok) throw new Error(`Failed to delete the terminal session: ${res.status}`);
  } catch (error) {
    console.warn("Failed to clean up the terminal session; it will expire automatically:", error);
  }
}
