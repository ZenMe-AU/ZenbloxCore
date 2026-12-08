/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ARM_SCOPES } from "../../config/azureConfig";
import { REMOTE_TERMINAL_TTL_SECONDS } from "../../config/remoteTerminal";
import { requireMsToken, type AzureTokenGetter } from "../../auth/msal";
import type { SessionCredentials } from "../../logic/remoteTerminal";

const terminalUrl = import.meta.env.VITE_TERMINAL_API_URL || import.meta.env.VITE_API_URL;

async function relayFetch(path: string, init: RequestInit, getAzureToken: AzureTokenGetter): Promise<Response> {
  const headers: Record<string, string> = {
    ...((init.headers as Record<string, string>) ?? {}),
    "Zb.Msal.Authorization": `Bearer ${await getAzureToken(ARM_SCOPES)}`,
    ...((init.method ?? "GET").toUpperCase() === "POST" ? { "X-CSRF-Token": "1" } : {}),
  };
  return fetch(`${terminalUrl}${path}`, { ...init, headers });
}

export async function registerSession({ sessionId, accessToken }: SessionCredentials, getAzureToken: AzureTokenGetter = requireMsToken): Promise<void> {
  const res = await relayFetch("/terminal/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, accessToken, ttlSeconds: REMOTE_TERMINAL_TTL_SECONDS }),
  }, getAzureToken);
  if (!res.ok) throw new Error(`Failed to register the terminal session: ${res.status}`);
}

export async function negotiateSession({ sessionId, accessToken }: SessionCredentials, getAzureToken: AzureTokenGetter = requireMsToken): Promise<string> {
  const params = new URLSearchParams({ session: sessionId, token: accessToken });
  const res = await relayFetch(`/terminal/negotiate?${params}`, { method: "POST" }, getAzureToken);
  if (!res.ok) throw new Error(`Failed to negotiate the terminal session: ${res.status}`);
  const data = await res.json();
  const clientUrl = typeof data.url === "string" ? data.url : data.url?.url;
  if (typeof clientUrl !== "string") throw new Error("Unexpected negotiate response");
  return clientUrl;
}

export async function deleteSession(sessionId: string, getAzureToken: AzureTokenGetter = requireMsToken): Promise<void> {
  try {
    await relayFetch(`/terminal/session/${sessionId}`, { method: "DELETE" }, getAzureToken);
  } catch {
    // The session row expires automatically if cleanup fails.
  }
}
