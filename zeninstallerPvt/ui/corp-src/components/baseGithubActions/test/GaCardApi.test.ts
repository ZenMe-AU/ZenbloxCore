/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCurrentStep, fetchGaReport, getPlanEnv, triggerRemoteLogin, triggerWorkflow } from "../api";
import { SensitiveToken } from "../../../appContext";

vi.mock("../../../auth/msal", () => ({ requireMsToken: vi.fn().mockResolvedValue("ms-token") }));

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

describe("GA card API", () => {
  it("propagates plan environment download failures instead of reporting a missing file", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 403 })));
    const session = { mode: "direct" as const, token: new SensitiveToken("token") };
    await expect(getPlanEnv(account, "repo", 42, session)).rejects.toThrow("Failed to download the package");
  });

  it.each(["object", "string"] as const)("reads an existing workflow report with a stage field (%s payload)", async (format) => {
    const payload = { stage: "SubscriptionBudget", status: "success", runId: "123" };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      payload: format === "string" ? JSON.stringify(payload) : payload,
      created_at: "2026-01-01T00:00:00Z",
    }]), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const session = { mode: "direct" as const, token: new SensitiveToken("token") };

    await expect(fetchGaReport(account, "repo", "PROD", "SubscriptionBudget", "plan", session))
      .resolves.toMatchObject({ stage: payload });
    expect(fetchMock.mock.calls[0][0]).toContain("task=plan%3ASubscriptionBudget");
  });

  it("uses the copied direct GitHub workflow API for direct sign-in", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    sessionStorage.setItem(authRecordKey, JSON.stringify({ mode: "direct", token: "test-token" }));

    await triggerWorkflow(account, "repo", "deploy.yml", "PROD", "main", "GaExample");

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

    await triggerWorkflow(account, "repo", "deploy.yml", "PROD", "main", "GaExample");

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

    await triggerWorkflow(account, "repo", "plan.yml", "PROD", "main", "GaExample", session);
    await triggerRemoteLogin(account, "repo", { workflowId: "deploy.yml", githubEnvName: "PROD", ref: "main", sessionId: "session", dir: "GaExample" }, session);

    for (const [url, options] of fetchMock.mock.calls) {
      expect(url).toMatch(mode === "direct" ? /^https:\/\/api\.github\.com\// : /\/triggerActions$/);
      expect(options.headers).toMatchObject(mode === "direct" ? { Authorization: "Bearer v2-token" } : { "Zb.Github.Authorization": "Bearer v2-token" });
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["direct", { workflow_run_id: 43 }, "43"],
    ["backend", { success: true, id: 43 }, "43"],
    ["direct", null, null],
  ] as const)("returns the run a %s dispatch started", async (mode, body, runId) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body && JSON.stringify(body))));
    const session = { mode, token: new SensitiveToken("v2-token") };
    expect(await triggerRemoteLogin(account, "repo", { workflowId: "deploy.yml", githubEnvName: "PROD", ref: "main", sessionId: "session", dir: "GaExample" }, session)).toBe(runId);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body && JSON.stringify(body))));
    expect(await triggerWorkflow(account, "repo", "plan.yml", "PROD", "main", "GaExample", session)).toBe(runId);
  });

  it("names the step a run is on, and nothing while it is queued", async () => {
    const session = { mode: "direct" as const, token: new SensitiveToken("token") };
    const read = (jobs: object[]) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ jobs })));
      return fetchCurrentStep(account, "repo", "51", session);
    };
    expect(await read([{ steps: [{ name: "Set up job", status: "completed" }, { name: "Run ./.github/actions/remote-login", status: "in_progress" }] }])).toBe("Run ./.github/actions/remote-login");
    expect(await read([{ status: "queued", steps: [] }])).toBeNull();
  });

  it("does not fall back to legacy credentials when the V2 session is missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    sessionStorage.setItem(authRecordKey, JSON.stringify({ mode: "direct", token: "old-token" }));
    await expect(triggerWorkflow(account, "repo", "plan.yml", "PROD", "main", "GaExample", null)).rejects.toThrow("GitHub sign-in is required");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // Deprecated: Moved to ../../RemoteTerminal/test/remoteTerminalApi.test.ts; kept for reference.
  // it("uses only Microsoft credentials for terminal registration", async () => {
  //   const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  //   vi.stubGlobal("fetch", fetchMock);
  //   sessionStorage.setItem(authRecordKey, JSON.stringify({ mode: "direct", token: "old-token" }));
  //   await registerSession({ sessionId: "session", accessToken: "terminal-token" });
  //   expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ "Zb.Msal.Authorization": "Bearer ms-token" });
  //   expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty("Zb.Github.Authorization");
  // });
});
