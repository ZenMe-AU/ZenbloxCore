/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import { fetchActiveRun } from "../github";
import type { Account } from "../../types";

const account = { login: "owner", id: 1 } as Account;
const run = (id: number, status: string, title: string) => ({ id, status, display_title: title, created_at: "2026-12-25T19:28:47Z" });

afterEach(() => vi.unstubAllGlobals());

it("finds the unfinished run with the given name", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    workflow_runs: [run(4, "queued", "build @ PROD"), run(3, "in_progress", "init @ TEST"), run(2, "waiting", "build @ TEST"), run(1, "completed", "build @ TEST")],
  })));
  vi.stubGlobal("fetch", fetchMock);
  expect(await fetchActiveRun("token", account, "repo", "deploy.yml", "build @ TEST")).toEqual({ id: "2", createdAt: Date.UTC(2026, 11, 25, 19, 28, 47) });
  expect(fetchMock.mock.calls[0][0]).toBe("https://api.github.com/repos/owner/repo/actions/workflows/deploy.yml/runs?per_page=30");
});

it("returns null once every run has completed", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ workflow_runs: [run(1, "completed", "build @ TEST")] }))));
  expect(await fetchActiveRun("token", account, "repo", "deploy.yml", "build @ TEST")).toBeNull();
});
