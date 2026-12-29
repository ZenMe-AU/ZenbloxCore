/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import type { AzureAccount } from "../../../types";
import { deployZipToFunctionApp, fetchDeployedBackend, findFunctionAppGroup, formatAzureAccessError, updateFunctionAppSettings } from "../azureArm";
import { readDeployedSite, recordDeployedSite, uploadStaticSite } from "../azureBlob";

vi.mock("../../../auth/msal", () => ({ getToken: vi.fn().mockResolvedValue("token") }));

const account = {} as AzureAccount;
const json = (value: unknown) => new Response(JSON.stringify(value));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("finds the Function App across ARM pages and rejects an untrusted continuation", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(json({ value: [], nextLink: "https://management.azure.com/next?page=2" }))
    .mockResolvedValueOnce(json({ value: [{ name: "APP", id: "/subscriptions/sub/resourceGroups/target/providers/Microsoft.Web/sites/APP" }] }))
    .mockResolvedValueOnce(json({ value: [], nextLink: "https://other.example/next" }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(findFunctionAppGroup(account, "sub", "app", "tenant")).resolves.toBe("target");
  expect(fetchMock.mock.calls[1][0]).toBe("https://management.azure.com/next?page=2");
  await expect(findFunctionAppGroup(account, "sub", "app", "tenant")).rejects.toThrow("unexpected resource list URL");
});

it("preserves existing Function App settings and reads the deployed version", async () => {
  const settings = { EXISTING: "keep", BACKEND_VERSION: "v1", BACKEND_SHA: "abc", BACKEND_BUILT_AT: "123" };
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(json({ properties: settings }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(json({ properties: settings }))
    .mockResolvedValueOnce(json({ value: [{ properties: { end_time: "2026-01-01T00:00:00Z", status: 4 } }] }));
  vi.stubGlobal("fetch", fetchMock);
  await updateFunctionAppSettings(account, "sub", "group", "app", { BACKEND_VERSION: "v2" }, "tenant");
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ properties: { ...settings, BACKEND_VERSION: "v2" } });
  await expect(fetchDeployedBackend(account, "sub", "group", "app", "tenant")).resolves.toEqual({
    version: "v1", sha: "abc", builtAt: 123, deployedAt: Date.parse("2026-01-01T00:00:00Z") / 1000,
  });
});

it("waits for the new Function App deployment rather than an older successful deployment", async () => {
  vi.useFakeTimers();
  const startedAt = Date.parse("2026-01-01T00:00:00Z");
  vi.setSystemTime(startedAt);
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 200 }))
    .mockResolvedValueOnce(json({ value: [{ properties: { end_time: new Date(startedAt - 1000).toISOString(), status: 4 } }] }))
    .mockResolvedValueOnce(json({ value: [{ properties: { end_time: new Date(startedAt + 1000).toISOString(), status: 4 } }] }));
  vi.stubGlobal("fetch", fetchMock);
  const progress = vi.fn();
  let completed = false;
  const deployment = deployZipToFunctionApp(account, "sub", "group", "app", new Blob(["zip"]), "tenant", progress)
    .then(() => { completed = true; });
  await vi.advanceTimersByTimeAsync(5000);
  expect(completed).toBe(false);
  await vi.advanceTimersByTimeAsync(5000);
  await deployment;
  expect(completed).toBe(true);
  expect(progress.mock.calls).toEqual([["uploading"], ["deploying"]]);
});

it("reports an unavailable deployment history without losing the recorded version", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(json({ properties: { BACKEND_VERSION: "v1", BACKEND_SHA: "abc", BACKEND_BUILT_AT: "123" } }))
    .mockResolvedValueOnce(new Response(null, { status: 500 })));
  try {
    await expect(fetchDeployedBackend(account, "sub", "group", "app", "tenant")).resolves.toMatchObject({ version: "v1", deployedAt: null });
    expect(warn).toHaveBeenCalledWith("[private_zeninstaller_v2] Could not read deployment history", { status: 500 });
  } finally {
    warn.mockRestore();
  }
});

it("guides the user to obtain Azure access without referring them to an administrator", () => {
  const message = formatAzureAccessError(new Error("403 /subscriptions/sub: denied"));
  expect(message).toContain("Obtain the required access");
  expect(message).not.toContain("administrator");
});

it("uploads site files with their content types and preserves deployment metadata", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 201 }))
    .mockResolvedValueOnce(new Response(null, { status: 201 }))
    .mockResolvedValueOnce(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  const progress = vi.fn();
  await uploadStaticSite(account, "storage", [
    { path: "index.html", body: new Blob(["html"]) },
    { path: "images/a b.svg", body: new Blob(["svg"]) },
  ], "tenant", progress);
  expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ "Content-Type": "text/html; charset=utf-8", "x-ms-blob-type": "BlockBlob" });
  expect(fetchMock.mock.calls[1][0]).toContain("/$web/images/a%20b.svg");
  expect(fetchMock.mock.calls[1][1].headers).toMatchObject({ "Content-Type": "image/svg+xml" });
  expect(progress.mock.calls).toEqual([[1, 2], [2, 2]]);
  await recordDeployedSite(account, "storage", { version: "v1", sha: "abc", builtAt: 123 }, "tenant");
  expect(fetchMock.mock.calls[2][1].headers).toMatchObject({ "x-ms-meta-version": "v1", "x-ms-meta-sha": "abc", "x-ms-meta-builtat": "123" });
});

it("reads the deployed site through ARM only, as a closed site refuses the blob endpoint", async () => {
  const id = "/subscriptions/sub/resourceGroups/web-rg/providers/Microsoft.Storage/storageAccounts/storage";
  let container = () => json({ properties: { metadata: { version: "v1", sha: "abc", builtat: "123" } } });
  const fetchMock = vi.fn(async (url: string) => url.includes("/resources?") ? json({ value: [{ name: "storage", id }] }) : container());
  vi.stubGlobal("fetch", fetchMock);
  const read = () => readDeployedSite(account, "sub", "storage", "tenant");
  await expect(read()).resolves.toEqual({ version: "v1", sha: "abc", builtAt: 123 });
  expect(fetchMock.mock.calls[1][0]).toContain(`${id}/blobServices/default/containers/$web?`);
  expect(fetchMock.mock.calls.every(([url]) => url.startsWith("https://management.azure.com/"))).toBe(true);

  container = () => json({ properties: {} }); // Nothing deployed yet.
  await expect(read()).resolves.toBeNull();
  container = () => new Response("missing", { status: 404 });
  await expect(read()).resolves.toBeNull();
  container = () => new Response("denied", { status: 403 });
  await expect(read()).rejects.toThrow("403");
});
