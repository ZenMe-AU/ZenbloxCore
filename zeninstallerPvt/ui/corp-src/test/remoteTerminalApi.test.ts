/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import { ARM_SCOPES } from "../config/azureConfig";
import { registerSession } from "../components/RemoteTerminal/api";

afterEach(() => vi.unstubAllGlobals());

it("registers the session with the Microsoft token the card's getter returns", async () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  const getAzureToken = vi.fn(async () => "arm-token");

  await registerSession({ sessionId: "session", accessToken: "terminal-token" }, getAzureToken);

  expect(getAzureToken).toHaveBeenCalledWith(ARM_SCOPES);
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/terminal\/register$/), expect.objectContaining({
    method: "POST",
    headers: expect.objectContaining({ "Zb.Msal.Authorization": "Bearer arm-token", "X-CSRF-Token": "1" }),
  }));
});
