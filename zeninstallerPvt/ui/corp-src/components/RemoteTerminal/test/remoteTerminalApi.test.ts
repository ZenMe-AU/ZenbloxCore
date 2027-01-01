/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import { ARM_SCOPES } from "../../../config/azureConfig";
import { deleteSession, negotiateSession, registerSession } from "../api";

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
