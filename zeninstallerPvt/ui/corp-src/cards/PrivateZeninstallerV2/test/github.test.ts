/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import { createGithubApi } from "../github";
import { shouldReportBuildFailure } from "../buildStatus";

afterEach(() => vi.unstubAllGlobals());

it("reads settings and build reports, triggers a workflow, and downloads its artifact", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ variables: [{ name: "CLIENT_ID", value: "client" }] })))
    .mockResolvedValueOnce(new Response(JSON.stringify([{ payload: { version: "2" }, created_at: "2026-01-01T00:00:00Z" }])))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response("package"));
  vi.stubGlobal("fetch", fetchMock);
  const api = createGithubApi("token");
  const account = { id: 1, login: "org", type: "Organization" as const };

  expect(await api.fetchVariables(account, "repo", "production")).toEqual({ CLIENT_ID: "client" });
  expect(await api.fetchStageReport(account, "repo", "production", "backend", "build")).toMatchObject({ stage: { version: "2" } });
  await api.triggerWorkflow(account, "repo", "buildBackend.yml", "production", "main");
  expect(await (await api.fetchArtifactZip(account, "repo", 7)).text()).toBe("package");

  expect(fetchMock.mock.calls[0][0]).toContain("/environments/production/variables?per_page=100");
  expect(fetchMock.mock.calls[1][0]).toContain("task=build%3Abackend");
  expect(fetchMock.mock.calls[2][1]).toMatchObject({
    method: "POST",
    body: JSON.stringify({ ref: "main", inputs: { github_env_name: "production" } }),
    headers: expect.objectContaining({ Authorization: "Bearer token" }),
  });
  expect(fetchMock.mock.calls[3][0]).toContain("/actions/artifacts/7/zip");
});

it("propagates a missing workflow instead of treating dispatch as successful", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
  const account = { id: 1, login: "org", type: "Organization" as const };
  await expect(createGithubApi("token").triggerWorkflow(account, "repo", "missing.yml", "production", "main"))
    .rejects.toThrow("Build workflow for missing.yml is not found.");
});

it("preserves API error details when reading settings fails", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"message":"Forbidden"}', { status: 403 })));
  const account = { id: 1, login: "org", type: "Organization" as const };
  await expect(createGithubApi("token").fetchVariables(account, "repo", "production"))
    .rejects.toThrow("GitHub API request failed: 403 - Forbidden");
});

it("reports artifact download progress and reads string-encoded build reports", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify([{ payload: '{"version":"2"}', created_at: "2026-01-01T00:00:00Z" }])))
    .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Length": "3" } }));
  vi.stubGlobal("fetch", fetchMock);
  const account = { id: 1, login: "org", type: "Organization" as const };
  const api = createGithubApi("token");
  const onProgress = vi.fn();

  expect(await api.fetchStageReport(account, "repo", "production", "backend", "build")).toMatchObject({ stage: { version: "2" } });
  expect(await (await api.fetchArtifactZip(account, "repo", 7, onProgress)).arrayBuffer())
    .toEqual(new Uint8Array([1, 2, 3]).buffer);
  expect(onProgress).toHaveBeenLastCalledWith(3, 3);
});

it("reads all variable pages and saves changes using the correct methods", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ variables: [{ name: "FIRST", value: "1" }] }), {
      headers: { Link: '<https://api.github.com/next>; rel="next"' },
    }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ variables: [{ name: "SECOND", value: "2" }] })))
    .mockResolvedValueOnce(new Response(null, { status: 201 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  const account = { id: 1, login: "org", type: "Organization" as const };
  const api = createGithubApi("token");

  expect(await api.fetchVariables(account, "repo", "prod env")).toEqual({ FIRST: "1", SECOND: "2" });
  await api.createVariable(account, "repo", "KEY", "value", "prod env");
  await api.updateVariable(account, "repo", "KEY", "updated", "prod env");
  await api.deleteVariable(account, "repo", "KEY", "prod env");

  expect(fetchMock.mock.calls[0][0]).toContain("/environments/prod%20env/variables?per_page=100");
  expect(fetchMock.mock.calls[1][0]).toBe("https://api.github.com/next");
  expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: "POST", body: '{"name":"KEY","value":"value"}' });
  expect(fetchMock.mock.calls[3][1]).toMatchObject({ method: "PATCH", body: '{"name":"KEY","value":"updated"}' });
  expect(fetchMock.mock.calls[4][1]).toMatchObject({ method: "DELETE" });
});

it.each(["invalid JSON", "[]", "null"])("ignores an invalid stage payload: %s", async (payload) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{ payload, created_at: "2026-01-01" }]))));
  const account = { id: 1, login: "org", type: "Organization" as const };
  await expect(createGithubApi("token").fetchStageReport(account, "repo", "production", "backend", "build")).resolves.toBeNull();
});

it("uses run IDs to distinguish failures from successes reported in the same second", () => {
  expect(shouldReportBuildFailure({ runId: "9", reportedAt: 100 }, null, { runId: "10" }, 100)).toBe(false);
  expect(shouldReportBuildFailure({ runId: "11", reportedAt: 100 }, null, { runId: "10" }, 100)).toBe(true);
});
