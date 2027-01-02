/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import type { Account } from "../../../types";
import { fetchActiveRun, fetchCurrentStep, listServiceLocations } from "../api";

vi.mock("../../../auth/msal", () => ({ getToken: async () => "token" }));

afterEach(() => vi.unstubAllGlobals());

const answer = (body: unknown) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
};
const account = { tenantId: "t" } as AccountInfo;

it("reads a resource type's regions by name, whatever its case", async () => {
  answer({ resourceTypes: [{ resourceType: "workspaces", locations: ["UK South"] }, { resourceType: "hostpools", locations: ["Australia East", "East US 2"] }] });
  await expect(listServiceLocations(account, "s", "Microsoft.DesktopVirtualization/hostPools")).resolves.toEqual(["australiaeast", "eastus2"]);
  await expect(listServiceLocations(account, "s", "Microsoft.DesktopVirtualization/other")).resolves.toEqual([]);
});

const githubAccount = { login: "owner", id: 1 } as Account;
const run = (id: number, status: string, title: string) => ({ id, status, display_title: title, created_at: "2026-12-25T19:28:47Z" });

it("finds the unfinished run with the given name", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    workflow_runs: [run(4, "queued", "build @ PROD"), run(3, "in_progress", "init @ TEST"), run(2, "waiting", "build @ TEST"), run(1, "completed", "build @ TEST")],
  })));
  vi.stubGlobal("fetch", fetchMock);
  expect(await fetchActiveRun("token", githubAccount, "repo", "deploy.yml", "build @ TEST")).toEqual({ id: "2", createdAt: Date.UTC(2026, 11, 25, 19, 28, 47) });
  expect(fetchMock.mock.calls[0][0]).toBe("https://api.github.com/repos/owner/repo/actions/workflows/deploy.yml/runs?per_page=30");
});

it("returns null once every run has completed", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ workflow_runs: [run(1, "completed", "build @ TEST")] }))));
  expect(await fetchActiveRun("token", githubAccount, "repo", "deploy.yml", "build @ TEST")).toBeNull();
});

it("names the step a run is on, and nothing while it is queued", async () => {
  const read = (jobs: object[]) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ jobs })));
    return fetchCurrentStep("token", account, "repo", "51");
  };
  expect(await read([{ steps: [{ name: "Install Terraform", status: "completed" }, { name: "Run the stage script", status: "in_progress" }, { name: "Upload the run log", status: "pending" }] }])).toBe("Run the stage script");
  expect(await read([{ status: "queued", steps: [] }])).toBeNull();
});
