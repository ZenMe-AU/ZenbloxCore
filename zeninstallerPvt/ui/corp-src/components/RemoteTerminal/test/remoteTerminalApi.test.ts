/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import { ARM_SCOPES } from "../../../config/azureConfig";
import { deleteSession, fetchRunSession, negotiateSession, reconnectSession, registerSession } from "../api";
import type { Account } from "../../../types";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("registers the session with the Microsoft token the card's getter returns", async () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  const getAzureToken = vi.fn(async () => "arm-token");
  vi.stubEnv("VITE_API_URL", "https://wrong.example");
  vi.stubEnv("VITE_TERMINAL_API_URL", "https://also-wrong.example");

  await registerSession("https://core.example/", { sessionId: "session", accessToken: "terminal-token" }, getAzureToken);

  expect(getAzureToken).toHaveBeenCalledWith(ARM_SCOPES);
  expect(fetchMock).toHaveBeenCalledWith("https://core.example/terminal/register", expect.objectContaining({
    method: "POST",
    headers: expect.objectContaining({ "Zb.Msal.Authorization": "Bearer arm-token", "X-CSRF-Token": "1" }),
  }));
});

it("uses the supplied endpoint for negotiation and cleanup", async () => {
  const fetchMock = vi.fn(async () => Response.json({ url: "wss://relay.example" }));
  vi.stubGlobal("fetch", fetchMock);
  const getAzureToken = vi.fn(async () => "arm-token");
  const creds = { sessionId: "session", accessToken: "terminal-token" };

  expect(await negotiateSession("https://core.example", creds, getAzureToken)).toBe("wss://relay.example");
  await deleteSession("https://core.example", creds.sessionId, getAzureToken);
  expect(fetchMock).toHaveBeenNthCalledWith(1, "https://core.example/terminal/negotiate?session=session&token=terminal-token", expect.any(Object));
  expect(fetchMock).toHaveBeenNthCalledWith(2, "https://core.example/terminal/session/session", expect.objectContaining({ method: "DELETE" }));
});

it("rejects a missing endpoint without fetching or acquiring a token", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const getAzureToken = vi.fn();

  await expect(registerSession("", { sessionId: "session", accessToken: "terminal-token" }, getAzureToken)).rejects.toThrow("Core Infra API URL is unavailable");
  expect(fetchMock).not.toHaveBeenCalled();
  expect(getAzureToken).not.toHaveBeenCalled();
});

it("reconnects with only the session id, and reports a session that is gone", async () => {
  const fetchMock = vi.fn(async () => Response.json({ url: "wss://relay.example" }));
  vi.stubGlobal("fetch", fetchMock);
  const getAzureToken = vi.fn(async () => "arm-token");

  expect(await reconnectSession("https://core.example", "session", getAzureToken)).toBe("wss://relay.example");
  expect(fetchMock).toHaveBeenCalledWith("https://core.example/terminal/reconnect?session=session", expect.objectContaining({ method: "POST" }));
  for (const status of [404, 410]) {
    fetchMock.mockResolvedValueOnce(new Response(null, { status }));
    expect(await reconnectSession("https://core.example", "session", getAzureToken)).toBeNull();
  }
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
  await expect(reconnectSession("https://core.example", "session", getAzureToken)).rejects.toThrow("500");
});

it("reads the session id from the run's step name", async () => {
  const id = "11111111-2222-3333-4444-555555555555";
  const setUp = { number: 1, name: "Set up job", status: "completed" };
  const read = (jobs: object[]) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ jobs })));
    return fetchRunSession("token", { login: "owner" } as Account, "repo", "51");
  };

  expect(await read([{ status: "in_progress", steps: [setUp, { number: 2, name: `Terminal session #${id}`, status: "completed" }] }])).toEqual({ status: "found", sessionId: id });
  expect(await read([{ status: "queued", steps: [] }])).toEqual({ status: "pending" });
  expect(await read([{ status: "in_progress", steps: [setUp] }])).toEqual({ status: "pending" });
  // A workflow from before the step was added.
  expect(await read([{ status: "in_progress", steps: [setUp, { number: 2, name: "Run actions/checkout@v5", status: "in_progress" }] }])).toEqual({ status: "none" });
  expect(await read([{ status: "completed", steps: [{ number: 2, name: `Terminal session #${id}`, status: "completed" }] }])).toEqual({ status: "none" });
});
