/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import JSZip from "jszip";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { AZURE_MANAGEMENT_URL, CORP_URL, GITHUB_API_URL, MICROSOFT_GRAPH_URL } from "../../testInit";
import { expandCard } from "../util/cardHelperV2.mts";
import { installMockAzure, installMockGitHubV2, installRelayNetworkGuard, mockSubscriptionId, mockTenantId } from "../util/mockTestHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath(page, context, testInfo);
});

test("Requires the AWS role before planning", async ({ page, context }, testInfo) => {
  const { card, unexpected, dispatches } = await prepare(page, context, false);
  await card.locator('button[aria-controls="stage_GA_CloudFront-prerequisites"]').click();
  await expect(card.getByText("AWS_ROLE_ARN: not set", { exact: true })).toBeVisible();
  await expect(card.getByRole("region", { name: "Plan", exact: true })).toHaveCount(0);
  expect(dispatches).toEqual([]);
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "missing-aws-role", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  test.setTimeout(180_000);
  const { card, unexpected, dispatches, deployDispatches } = await prepare(page, context, true);
  const viewport = getViewportName(testInfo);
  const plan = card.getByRole("button", { name: "Get Updated Plan", exact: true });
  await expect(plan).toBeEnabled({ timeout: 60_000 });
  await expectSnapshot(page, card, testInfo, "start", viewport);
  await test.step("Request and review the CloudFront plan", async () => {
    await plan.click();
    await expect.poll(() => dispatches.length).toBe(1);
    expect(dispatches[0]).toEqual({ ref: "PROD", inputs: { github_env_name: "PROD", dir: "CloudFront" } });
    await expect(card.getByText(/Operation: plan active/)).toBeVisible();
    await expect(card.getByRole("button", { name: /Running\.\.\. 3m/ })).toBeVisible();
    await page.clock.fastForward(150_001);
    await expect(card.getByText("Operation: idle", { exact: true })).toBeVisible();
    await expect(card.getByText("aws_cloudfront_distribution.site", { exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 60_000 });
    await expectSnapshot(page, card, testInfo, "planned", viewport);
  });
  await test.step("Deploy the planned CloudFront changes", async () => {
    await card.getByRole("button", { name: "Deploy", exact: true }).click();
    await expect.poll(() => deployDispatches.length).toBe(1);
    expect(deployDispatches[0]).toMatchObject({
      ref: "PROD",
      inputs: { github_env_name: "PROD", dir: "CloudFront", plan_run_id: "101" },
    });
    await expect(card.getByRole("button", { name: "Running... 3m" })).toBeVisible();
    await page.clock.fastForward(150_001);
    await expect(card.getByText("Operation: idle", { exact: true })).toBeVisible();
    await expect(page.locator("#card-title-stage_GA_CloudFront .visually-hidden")).toHaveText("Complete");
    await expect(card.getByText("Last Deploy", { exact: true })).toBeVisible();
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "end", viewport, { mask: [card.locator(".xterm").locator("../..")] });
  });
}

async function prepare(page: Page, context: BrowserContext, includeRole: boolean) {
  await page.clock.install();
  const unexpected = await installRelayNetworkGuard(context);
  const repo = "mock-cloudfront";
  await installMockGitHubV2(page, context, {
    repositoryName: repo,
    branches: ["main", "PROD"],
    initialVariables: {
      NAME: "pwtests",
      DNS: "pwtests.example.com",
      AZURE_CLIENT_ID: "00000000-0000-0000-0000-000000000002",
      AZURE_PLAN_CLIENT_ID: "00000000-0000-0000-0000-000000000002",
      AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
      AZURE_TENANT_ID: mockTenantId,
      VITE_AZURE_TENANT_ID: mockTenantId,
      TF_STATE_RESOURCE_GROUP: "zbcore-pwtests-rg",
      TF_STATE_STORAGE_ACCOUNT: "zbcorepwtestsstor",
      TF_STATE_CONTAINER: "terraformstate",
      AWS_ROLE_ARN: includeRole ? "arn:aws:iam::123456789012:role/mock" : "",
    },
  });
  await installMockAzure(page, { servicePrincipalCreated: true });
  await context.addInitScript((tenant) => sessionStorage.setItem("zeninstaller_arm_tenant_v2", tenant), mockTenantId);
  await page.route(/\/corp-src\/auth\/msal\.ts(?:\?.*)?$/, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
      export const MSA_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";
      export const PINNED_TENANT_ID = "${mockTenantId}";
      export const LOGIN_AUTHORITY = "https://login.microsoftonline.com/${mockTenantId}";
      export const cleanTenantId = tenant => tenant?.trim().toLowerCase();
      export const isSessionExpired = () => false;
      export const reportSessionExpired = () => {};
      export const sessionExpiry = { subscribe: () => () => {}, getSnapshot: () => null };
      export const renewSession = async () => {};
      export const hasScopeConsent = async () => true;
      const account = { homeAccountId: "mock-home", environment: "login.microsoftonline.com", tenantId: "${mockTenantId}",
        localAccountId: "mock-user", username: "mock@example.test", name: "Mock", tenantProfiles: new Map([["${mockTenantId}", {}]]) };
      const reject = async () => { throw new Error("Unexpected authentication redirect"); };
      export const getMsal = async () => ({ handleRedirectPromise: async () => null, getAllAccounts: () => [account],
        acquireTokenSilent: async () => ({ account, accessToken: "mock-token" }), loginRedirect: reject, acquireTokenRedirect: reject,
        clearCache: async () => {} });
      export const ensureScopeConsent = async () => false;
      export const getToken = async () => "mock-token";
      export const setActiveAzureIdentity = () => {};
      export const getMsToken = async () => "mock-token";
      export const requireMsToken = async () => "mock-token";
    `,
    })
  );
  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "GET" && /^\/subscriptions\/[^/]+\/providers$/i.test(path)) {
      return route.fulfill({
        json: {
          value: [
            "Microsoft.Network",
            "Microsoft.Storage",
            "Microsoft.Web",
            "Microsoft.SignalRService",
            "Microsoft.OperationalInsights",
            "Microsoft.Insights",
          ].map((namespace) => ({ namespace, registrationState: "Registered" })),
        },
      });
    }
    if (request.method() === "GET" && /\/roleAssignments$/i.test(path)) {
      return route.fulfill({
        json: {
          value: [
            {
              properties: {
                roleDefinitionId: "/providers/Microsoft.Authorization/roleDefinitions/mock-plan-reader",
                scope: path.slice(0, path.toLowerCase().indexOf("/providers/microsoft.authorization/roleassignments")),
              },
            },
          ],
        },
      });
    }
    if (request.method() === "GET" && /\/roleDefinitions\/[^/]+$/i.test(path)) {
      return route.fulfill({
        json: {
          properties: {
            permissions: [
              {
                actions: ["*/read"],
                notActions: [],
                dataActions: ["Microsoft.Storage/storageAccounts/blobServices/containers/blobs/read"],
                notDataActions: [],
              },
            ],
          },
        },
      });
    }
    if (request.method() === "GET" && /\/storageAccounts\/zbcorepwtestsstor$/i.test(path)) {
      return route.fulfill({ json: { id: path, name: "zbcorepwtestsstor", properties: { provisioningState: "Succeeded" } } });
    }
    if (request.method() === "GET" && /\/providers\/Microsoft\.[^/]+$/i.test(path)) {
      return route.fulfill({ json: { registrationState: "Registered" } });
    }
    if (
      request.method() !== "GET" &&
      !(request.method() === "POST" && (/\/checknameavailability$/i.test(path) || /\/config\/appsettings\/list$/i.test(path)))
    ) {
      unexpected.push(`${request.method()} ${request.url()}`);
      return route.abort("blockedbyclient");
    }
    return route.fallback();
  });
  await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
    if (route.request().method() === "GET") return route.fallback();
    unexpected.push(`${route.request().method()} ${route.request().url()}`);
    return route.abort("blockedbyclient");
  });

  const deployDispatches: unknown[] = [];
  let sessionId = "";
  await page.route(/\/terminal\/(?:register|negotiate|session\/[^/?]+)(?:\?.*)?$/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "POST" && url.pathname.endsWith("/terminal/register")) {
      sessionId = request.postDataJSON().sessionId;
      return route.fulfill({ json: {} });
    }
    if (request.method() === "POST" && url.pathname.endsWith("/terminal/negotiate")) {
      expect(url.searchParams.get("session")).toBe(sessionId);
      return route.fulfill({ json: { url: "wss://mock.webpubsub.azure.com/client/hubs/terminal" } });
    }
    if (request.method() === "DELETE" && url.pathname.endsWith(`/terminal/session/${sessionId}`)) {
      return route.fulfill({ status: 204 });
    }
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });
  await page.routeWebSocket("wss://mock.webpubsub.azure.com/**", (socket) => {
    socket.onMessage((message) => {
      const frame = JSON.parse(String(message)) as { type: string };
      if (frame.type === "joinGroup") socket.send(JSON.stringify({ type: "ack", success: true }));
    });
    socket.send(JSON.stringify({ type: "system", event: "connected" }));
  });
  const zip = await new JSZip()
    .file(
      "plan.json",
      JSON.stringify({
        resource_changes: [{ address: "aws_cloudfront_distribution.site", change: { actions: ["create"] } }],
      })
    )
    .generateAsync({ type: "nodebuffer" });
  const dispatches: unknown[] = [];
  await page.route(`${GITHUB_API_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (request.method() === "GET" && path.endsWith("/deployments")) {
      const planned = dispatches.length && url.searchParams.get("task") === "plan:CloudFront";
      const deployed = deployDispatches.length && url.searchParams.get("task") === "deploy:CloudFront";
      return route.fulfill({
        json: deployed
          ? [
              {
                created_at: "2099-01-02T00:00:00Z",
                payload: {
                  deployStatus: "success",
                  deployRunId: "202",
                  deployPlanRunId: "101",
                  deployedAt: 1800000000,
                },
              },
            ]
          : planned
            ? [
                {
                  created_at: "2099-01-01T00:00:00Z",
                  sha: "prod-mock-sha",
                  payload: { stage: "CloudFront", status: "success", runId: "101", planJsonId: "2001", planJsonUrl: "mock" },
                },
              ]
            : [],
      });
    }
    if (request.method() === "POST" && path === `/repos/mock-user/${repo}/actions/workflows/plan.yml/dispatches`) {
      dispatches.push(request.postDataJSON());
      return route.fulfill({ status: 204 });
    }
    if (request.method() === "POST" && path === `/repos/mock-user/${repo}/actions/workflows/deploy.yml/dispatches`) {
      const body = request.postDataJSON();
      expect(body.inputs.session_id).toBe(sessionId);
      deployDispatches.push(body);
      return route.fulfill({ status: 204 });
    }
    if (request.method() === "GET" && path === `/repos/mock-user/${repo}/actions/artifacts/2001/zip`) {
      return route.fulfill({ contentType: "application/zip", body: zip });
    }
    if (
      request.method() === "GET" &&
      (path === "/user" ||
        path === "/user/orgs" ||
        path === "/user/repos" ||
        path === `/repos/mock-user/${repo}` ||
        path === `/repos/mock-user/${repo}/branches` ||
        path.startsWith(`/repos/mock-user/${repo}/environments`) ||
        path.startsWith(`/repos/mock-user/${repo}/git/ref/`))
    ) {
      return route.fallback();
    }
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });
  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({ account: "mock-user", repo, env: "PROD", tenant: mockTenantId, subscription: mockSubscriptionId }).toString();
  await page.goto(url.toString());
  for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2"]) {
    await expect(page.locator(`#card-title-${id} .visually-hidden`)).toHaveText("Complete", { timeout: 60_000 });
  }
  const card = page.locator("#card-stage_GA_CloudFront");
  await expandCard(card);
  await expect(card.locator('button[aria-controls="stage_GA_CloudFront-prerequisites"]')).toBeVisible();
  return { card, dispatches, deployDispatches, unexpected };
}
