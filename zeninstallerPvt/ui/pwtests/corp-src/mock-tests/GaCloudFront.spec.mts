/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import JSZip from "jszip";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { GITHUB_API_URL } from "../../testInit";
import { expandCard } from "../util/cardHelperV2.mts";
import { prepareInstallerCards } from "./InstallerCardsV2.mock.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath(page, context, testInfo);
});

test("Requires the AWS SSO stack before planning", async ({ page, context }, testInfo) => {
  const { card, unexpected, dispatches } = await prepare(page, context, false);
  await expect(page.locator("#card-title-aws_sso_stack_v2 .visually-hidden")).not.toHaveText("Complete");
  await expect(card.getByRole("button", { name: /AWS Single Sign-on Stack/ })).toBeVisible();
  await expect(card.getByRole("region", { name: "Plan", exact: true })).toHaveCount(0);
  expect(dispatches).toEqual([]);
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "aws-stack-required", getViewportName(testInfo));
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
    await expect(card.getByRole("button", { name: /Running\.\.\. 3m/ })).toBeVisible();
    await page.clock.fastForward(150_001);
    await expect(plan).toBeEnabled();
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
    await expect(card.getByRole("button", { name: /Running\.\.\. 3m/ })).toBeVisible();
    await page.clock.fastForward(150_001);
    await expect(page.locator("#card-title-GA_CloudFront .visually-hidden")).toHaveText("Complete");
    await expect(card.getByText("Last Deploy", { exact: true })).toBeVisible();
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "end", viewport, { mask: [card.locator(".xterm").locator("../..")] });
  });
}

async function prepare(page: Page, context: BrowserContext, awsReady: boolean) {
  await page.clock.install();
  const prepared = await prepareInstallerCards(page, context, {
    awsReady,
    ...(awsReady ? { roleArn: "arn:aws:iam::123456789012:role/zeninstaller-github" } : {}),
  });
  const { unexpected } = prepared;
  const repo = "mock-installer-cards";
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
    return route.fallback();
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
      const task = url.searchParams.get("task");
      if (task !== "plan:CloudFront" && task !== "deploy:CloudFront") return route.fallback();
      const planned = dispatches.length && task === "plan:CloudFront";
      const deployed = deployDispatches.length && task === "deploy:CloudFront";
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
    if (request.method() === "GET" && /\/actions\/workflows\/(plan|deploy)\.yml\/runs$/.test(path)) return route.fulfill({ json: { workflow_runs: [] } });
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
    return route.fallback();
  });
  await page.reload();
  for (const id of ["repo_v2", "azure_subscription_v2", "azure_app_registration_v2", "core_infra_v2"]) {
    await expect(page.locator(`#card-title-${id} .visually-hidden`)).toHaveText("Complete", { timeout: 60_000 });
  }
  if (awsReady) await expect(page.locator("#card-title-aws_sso_stack_v2 .visually-hidden")).toHaveText("Complete", { timeout: 60_000 });
  const card = page.locator("#card-GA_CloudFront");
  await expandCard(card);
  if (awsReady) {
    await expect(card.locator('button[aria-controls="GA_CloudFront-action-prerequisites"]')).toBeVisible();
  }
  return { card, dispatches, deployDispatches, unexpected };
}
