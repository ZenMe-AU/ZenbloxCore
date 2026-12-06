/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/GaSubscriptionBudget/GaSubscriptionBudget.tsx
import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import JSZip from "jszip";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { CORP_URL, GITHUB_API_URL } from "../../testInit";
import { expandCard } from "../util/cardHelperV2.mts";
import { installMockGitHubV2, installRelayNetworkGuard } from "../util/mockTestHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath(page, context, testInfo);
});

test("Requires a contact before showing the plan", async ({ page, context }, testInfo) => {
  const { card, unexpected } = await prepare(page, context, "");
  await card.locator('button[aria-controls="stage_GA_SubscriptionBudget-prerequisites"]').click();
  await expect(card.getByRole("textbox", { name: "CONTACT_EMAILS:" })).toHaveValue("");
  await expect(card.getByRole("region", { name: "Plan", exact: true })).toHaveCount(0);
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "missing-contact", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  const { card, github, unexpected, dispatches } = await prepare(page, context, "old@example.com");
  const viewport = getViewportName(testInfo);
  const plan = card.getByRole("button", { name: "Get Updated Plan", exact: true });
  await expect(plan).toBeEnabled();
  await expectSnapshot(page, card, testInfo, "start", viewport);

  await test.step("Update the budget contact", async () => {
    await card.locator('button[aria-controls="stage_GA_SubscriptionBudget-prerequisites"]').click();
    const contact = card.getByRole("textbox", { name: "CONTACT_EMAILS:" });
    await expect(contact).toHaveValue("old@example.com");
    await contact.fill("new@example.com");
    await card.getByRole("button", { name: "Update 1 variable", exact: true }).click();
    await expect.poll(() => github.variables.CONTACT_EMAILS).toBe("new@example.com");
    await expect(card.getByRole("button", { name: "Update variables", exact: true })).toBeDisabled();
    await expect(card.getByRole("region", { name: "Plan", exact: true })).toBeVisible();
    await expect(plan).toBeEnabled();
    await expectSnapshot(page, card, testInfo, "contact-updated", viewport);
  });

  await test.step("Request and review the budget plan", async () => {
    await plan.click();
    await expect.poll(() => dispatches.length).toBe(1);
    expect(dispatches[0]).toEqual({ ref: "PROD", inputs: { github_env_name: "PROD", dir: "SubscriptionBudget" } });
    await expect(card.getByText(/Operation: plan active/)).toBeVisible();
    await expect(card.getByRole("button", { name: /Running\.\.\. 3m/ })).toBeVisible();
    await page.clock.runFor(150_001);
    await expect(card.getByText("Operation: idle", { exact: true })).toBeVisible();
    await expect(card.getByText("azurerm_consumption_budget_subscription.budget", { exact: true })).toBeVisible();
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "end", viewport);
  });
}

async function prepare(page: Page, context: BrowserContext, contact: string) {
  await page.clock.install();
  const unexpected = await installRelayNetworkGuard(context);
  const repo = "mock-budget";
  const github = await installMockGitHubV2(page, context, {
    repositoryName: repo,
    branches: ["main", "PROD"],
    initialVariables: {
      NAME: "pwtests",
      AZURE_CLIENT_ID: "client",
      AZURE_PLAN_CLIENT_ID: "client",
      AZURE_SUBSCRIPTION_ID: "subscription",
      AZURE_TENANT_ID: "tenant",
      CONTACT_EMAILS: contact,
    },
  });
  const dispatches: unknown[] = [];
  const zip = await new JSZip()
    .file(
      "plan.json",
      JSON.stringify({
        resource_changes: [{ address: "azurerm_consumption_budget_subscription.budget", change: { actions: ["create"] } }],
      })
    )
    .generateAsync({ type: "nodebuffer" });
  await page.route(`${GITHUB_API_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (request.method() === "GET" && path.endsWith("/deployments")) {
      const planned = dispatches.length && url.searchParams.get("task") === "plan:SubscriptionBudget";
      return route.fulfill({
        json: planned
          ? [
              {
                created_at: "2099-01-01T00:00:00Z",
                sha: "prod-mock-sha",
                payload: { stage: "SubscriptionBudget", status: "success", runId: "101", planJsonId: "2001", planJsonUrl: "mock" },
              },
            ]
          : [],
      });
    }
    if (request.method() === "POST" && path === `/repos/mock-user/${repo}/actions/workflows/plan.yml/dispatches`) {
      dispatches.push(request.postDataJSON());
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
    )
      return route.fallback();
    if (request.method() === "PATCH" && path === `/repos/mock-user/${repo}/environments/PROD/variables/CONTACT_EMAILS`) {
      expect(request.postDataJSON()).toMatchObject({ name: "CONTACT_EMAILS", value: "new@example.com" });
      return route.fallback();
    }
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });
  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({ account: "mock-user", repo, env: "PROD" }).toString();
  await page.goto(url.toString());
  await expect(page.locator("#card-title-repo_v2 .visually-hidden")).toHaveText("Complete", { timeout: 60_000 });
  const card = page.locator("#card-stage_GA_SubscriptionBudget");
  await expandCard(card);
  await expect(card.locator('button[aria-controls="stage_GA_SubscriptionBudget-prerequisites"]')).toBeVisible();
  return { card, github, unexpected, dispatches };
}
