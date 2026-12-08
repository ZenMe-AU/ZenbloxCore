/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerSession, triggerRemoteLogin, triggerWorkflow } from "../components/baseGithubActions/api";
import { SensitiveToken } from "../appContext";

vi.mock("../auth/msal", () => ({ requireMsToken: vi.fn().mockResolvedValue("ms-token") }));

const authRecordKey = "zeninstaller_github_auth";
const account = { login: "owner", type: "Organization", id: 1 } as const;
let previousAuthRecord: string | null;

beforeEach(() => {
  previousAuthRecord = sessionStorage.getItem(authRecordKey);
});

afterEach(() => {
  if (previousAuthRecord === null) sessionStorage.removeItem(authRecordKey);
  else sessionStorage.setItem(authRecordKey, previousAuthRecord);
  vi.unstubAllGlobals();
});

describe("GaStage API", () => {
  it("uses the copied direct GitHub workflow API for direct sign-in", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    sessionStorage.setItem(authRecordKey, JSON.stringify({ mode: "direct", token: "test-token" }));

    await triggerWorkflow(account, "repo", "deploy.yml", "PROD", "main", "GaStage");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/owner/repo/actions/workflows/deploy.yml/dispatches",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer test-token" }),
      }),
    );
  });

  it("uses the copied backend workflow API for backend sign-in", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    sessionStorage.setItem(authRecordKey, JSON.stringify({ mode: "backend" }));

    await triggerWorkflow(account, "repo", "deploy.yml", "PROD", "main", "GaStage");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/triggerActions$/),
      expect.objectContaining({ method: "POST" }),
    );
  });

  it.each(["direct", "backend"] as const)("uses the V2 %s session instead of legacy credentials", async (mode) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    sessionStorage.setItem(authRecordKey, JSON.stringify({ mode: "direct", token: "old-token" }));
    const session = { mode, token: new SensitiveToken("v2-token") };

    await triggerWorkflow(account, "repo", "plan.yml", "PROD", "main", "GaStage", session);
    await triggerRemoteLogin(account, "repo", { workflowId: "deploy.yml", githubEnvName: "PROD", ref: "main", sessionId: "session", dir: "GaStage" }, session);

    for (const [url, options] of fetchMock.mock.calls) {
      expect(url).toMatch(mode === "direct" ? /^https:\/\/api\.github\.com\// : /\/triggerActions$/);
      expect(options.headers).toMatchObject(mode === "direct" ? { Authorization: "Bearer v2-token" } : { "Zb.Github.Authorization": "Bearer v2-token" });
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not fall back to legacy credentials when the V2 session is missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    sessionStorage.setItem(authRecordKey, JSON.stringify({ mode: "direct", token: "old-token" }));
    await expect(triggerWorkflow(account, "repo", "plan.yml", "PROD", "main", "GaStage", null)).rejects.toThrow("GitHub sign-in is required");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses only Microsoft credentials for terminal registration", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    sessionStorage.setItem(authRecordKey, JSON.stringify({ mode: "direct", token: "old-token" }));
    await registerSession({ sessionId: "session", accessToken: "terminal-token" });
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ "Zb.Msal.Authorization": "Bearer ms-token" });
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty("Zb.Github.Authorization");
  });
});
