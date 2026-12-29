/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { coreInfraVerification } from "../verification";
import { RBAC_ROLE_IDS } from "../azureConfig";
import type { TaskContext } from "../provisioning";

vi.mock("../../../auth/msal", () => ({ getToken: async () => "token" }));

afterEach(() => vi.unstubAllGlobals());

const context: TaskContext = { correlationId: "1234567890abcdef1234567890abcdef", output: () => { throw new Error("No dependencies"); } };
const verify = coreInfraVerification({ subscriptionId: "sub", tenantId: "tenant", location: "australiaeast" }, () => ({ tenantId: "tenant" } as AccountInfo));
const storageId = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/storage";

function responses(...bodies: unknown[]) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const body of bodies) fetch.mockResolvedValueOnce(new Response(JSON.stringify(body), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

it("verifies diagnostics categories and destination, not merely their existence", async () => {
  const properties = { workspaceId: "/workspace", logs: [{ category: "Administrative", enabled: true }, { category: "Security", enabled: true }] };
  const fetch = responses({ properties }, { properties: { ...properties, workspaceId: "/other" } }, { properties: { ...properties, logs: [] } });
  await expect(verify.diagnostics(context, "/diagnostic", "/WORKSPACE", ["Administrative", "Security"])).resolves.toBe(true);
  await expect(verify.diagnostics(context, "/diagnostic", "/workspace", ["Administrative", "Security"])).resolves.toBe(false);
  await expect(verify.diagnostics(context, "/diagnostic", "/workspace", ["Administrative", "Security"])).resolves.toBe(false);
  const request = fetch.mock.calls[0][1]!;
  expect(request).toMatchObject({ method: "GET", cache: "no-store" });
  expect(new Headers(request.headers).get("traceparent")).toMatch(/^00-1234567890abcdef1234567890abcdef-/);
});

it("checks static hosting and CORS together", async () => {
  const staticWebsite = { enabled: true, indexDocument: "index.html", errorDocument404Path: "index.html" };
  const rule = { allowedOrigins: ["https://site"], allowedMethods: ["GET", "HEAD", "OPTIONS", "PUT"], allowedHeaders: ["*"], exposedHeaders: ["*"], maxAgeInSeconds: 3600 };
  responses(
    { properties: { staticWebsite, cors: { corsRules: [rule] } } },
    { properties: { staticWebsite, cors: { corsRules: [{ ...rule, allowedMethods: ["GET"] }] } } },
    { properties: { staticWebsite: { ...staticWebsite, enabled: false }, cors: { corsRules: [rule] } } },
  );
  await expect(verify.staticWebsite(context, "rg", "storage", ["https://site"])).resolves.toBe(true);
  await expect(verify.staticWebsite(context, "rg", "storage", ["https://site"])).resolves.toBe(false);
  await expect(verify.staticWebsite(context, "rg", "storage", ["https://site"])).resolves.toBe(false);
});

it("checks the Function App runtime, deployment, identity, CORS and app settings without writing", async () => {
  const deploymentUrl = "https://storage/deployment";
  const app = {
    location: "australiaeast", kind: "functionapp,linux", identity: { type: "SystemAssigned", principalId: "identity" },
    properties: {
      provisioningState: "Succeeded", serverFarmId: "/plan",
      functionAppConfig: {
        runtime: { name: "node", version: "22" },
        scaleAndConcurrency: { maximumInstanceCount: 100, instanceMemoryMB: 2048 },
        deployment: { storage: { type: "blobContainer", value: deploymentUrl, authentication: { type: "SystemAssignedIdentity" } } },
      },
    },
  };
  const web = { properties: { cors: { allowedOrigins: ["https://site"] } } };
  const fetch = responses(app, web, { properties: { HUB_NAME: "terminal", ALLOWED_ORIGINS: "https://extra,https://site" } },
    app, web, { properties: { HUB_NAME: "wrong", ALLOWED_ORIGINS: "https://site" } }, app, web, { properties: { HUB_NAME: "terminal", ALLOWED_ORIGINS: "https://extra" } });
  const check = () => verify.functionApp(context, "rg", "app", "/plan", deploymentUrl, { HUB_NAME: "terminal", ALLOWED_ORIGINS: "https://site" }, ["https://site"]);
  await expect(check()).resolves.toBe(true);
  await expect(check()).resolves.toBe(false);
  await expect(check()).resolves.toBe(false);
  expect(fetch.mock.calls[2][0]).toContain("/config/appsettings/list?");
  expect(fetch.mock.calls[2][1]).toMatchObject({ method: "POST", cache: "no-store" });
  expect(fetch.mock.calls.every(([, request]) => request?.method === "GET" || request?.method === "POST")).toBe(true);
});

it("requires the exact principal, role and scope and follows fresh role-assignment pages", async () => {
  const assignment = { properties: { principalId: "identity", scope: storageId, roleDefinitionId: `/roles/${RBAC_ROLE_IDS["Storage Blob Data Contributor"]}` } };
  responses(
    { value: [{ properties: { ...assignment.properties, scope: "/wrong" } }], nextLink: "https://management.azure.com/next" },
    { value: [assignment] },
    { value: [{ properties: { ...assignment.properties, principalId: "someone-else" } }] },
  );
  await expect(verify.role(context, storageId, "identity", "Storage Blob Data Contributor")).resolves.toBe(true);
  await expect(verify.role(context, storageId, "identity", "Storage Blob Data Contributor")).resolves.toBe(false);
});

it("does not treat denied or malformed reads as confirmed", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("denied", { status: 403 })));
  await expect(verify.storageAccount(context, "rg", "storage")).rejects.toThrow("403");
  responses(null);
  await expect(verify.storageAccount(context, "rg", "storage")).rejects.toThrow("Invalid verification response");
  vi.stubGlobal("fetch", vi.fn(async () => new Response("missing", { status: 404 })));
  await expect(verify.storageAccount(context, "rg", "storage")).resolves.toBe(false);
});

it("checks the full OIDC trust rather than accepting a matching subject alone", async () => {
  const credential = { subject: "repo:org@1/repo@2:environment:dev", issuer: "https://token.actions.githubusercontent.com", audiences: ["api://AzureADTokenExchange"] };
  responses({ value: [credential] }, { value: [{ ...credential, audiences: ["wrong"] }] });
  await expect(verify.credential(context, "app", credential.subject)).resolves.toBe(true);
  await expect(verify.credential(context, "app", credential.subject)).resolves.toBe(false);
});

it("does not verify an installer app with correct redirects but missing delegated permissions", async () => {
  responses(
    { appId: "client", displayName: "Installer", signInAudience: "AzureADMyOrg", api: { requestedAccessTokenVersion: 2 }, spa: { redirectUris: ["https://site/core/"] }, requiredResourceAccess: [] },
    { value: [{ oauth2PermissionScopes: [{ id: "user-read", value: "User.Read", isEnabled: true }] }] },
  );
  await expect(verify.application(context, "client", "Installer", ["https://site/core/"])).resolves.toBe(false);
});

it("checks the TXT content and hub policy rather than accepting existing resources", async () => {
  responses(
    { properties: { TXTRecords: [{ value: ["MS=", "token"] }] } },
    { properties: { TXTRecords: [{ value: ["wrong"] }] } },
    { properties: { anonymousConnectPolicy: "deny" } },
    { properties: { anonymousConnectPolicy: "allow" } },
  );
  await expect(verify.dnsTxt(context, "rg", "example.com", "MS=token")).resolves.toBe(true);
  await expect(verify.dnsTxt(context, "rg", "example.com", "MS=token")).resolves.toBe(false);
  await expect(verify.hub(context, "rg", "pubsub", "terminal")).resolves.toBe(true);
  await expect(verify.hub(context, "rg", "pubsub", "terminal")).resolves.toBe(false);
});
