/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot, safePathSegment } from "../../../../../.playwright/testHelper.js";
import { CORP_URL, TEST_REPO_MAIN } from "../../testInit";
import { expectCardComplete } from "../util/appRegistrationV2Helper.mts";
import { expandCard, expandRepoCardV2 } from "../util/cardHelperV2.mts";
import { restoreAzureV2SessionStorage, restoreGithubV2SessionStorage } from "../util/setupHelperV2.mts";
import { checkRepoExists, chooseExistingRepo } from "../util/testHelperV2.mts";

test.skip(process.env.RUN_INSTALLER_CLOUD_INTEGRATION !== "true", "Plans and changes CloudFront and related cloud resources.");
test.use({ screenshot: "off", trace: "off" });

test("Happy path", async ({ page, context }, testInfo) => {
  test.setTimeout(11_400_000);
  const card = await prepareCard(page, context, testInfo);
  await runHappyPath(page, card, testInfo);
});

async function prepareCard(page: Page, context: BrowserContext, testInfo: TestInfo): Promise<Locator> {
  const { PW_TEST_GITHUB_ACCOUNT: account, PW_TEST_AZURE_TENANT_ID: tenant, PW_TEST_AZURE_SUBSCRIPTION_ID: subscription } = process.env;
  expect(account && tenant && subscription, "Set PW_TEST_GITHUB_ACCOUNT, PW_TEST_AZURE_TENANT_ID and PW_TEST_AZURE_SUBSCRIPTION_ID").toBeTruthy();
  await restoreGithubV2SessionStorage(context);
  await restoreAzureV2SessionStorage(context);
  const repoName = safePathSegment(`${TEST_REPO_MAIN}-${getViewportName(testInfo)}`);
  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({ account: account!, repo: repoName, env: "PROD", tenant: tenant!, subscription: subscription! }).toString();
  await page.goto(url.toString());
  const repo = await expandRepoCardV2(page);
  expect(await checkRepoExists(page, repo, repoName), `Missing test repository ${repoName}`).toBe(true);
  await chooseExistingRepo(page, repo, repoName);
  await expect(repo.getByRole("button", { name: "PROD", exact: true })).toHaveAttribute("aria-pressed", "true");
  for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2"]) await expectCardComplete(page, id);
  const subscriptionCard = page.locator("#card-azure_subscription_v2");
  await expandCard(subscriptionCard);
  await expect(subscriptionCard.getByRole("textbox", { name: "AZURE_TENANT_ID" })).toHaveValue(tenant!);
  await expect(subscriptionCard.getByRole("textbox", { name: "AZURE_SUBSCRIPTION_ID" })).toHaveValue(subscription!);
  const card = page.locator("#card-stage_GA_CloudFront");
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Get Updated Plan", exact: true })).toBeEnabled({ timeout: 120_000 });
  return card;
}

async function runHappyPath(page: Page, card: Locator, testInfo: TestInfo): Promise<void> {
  const viewport = getViewportName(testInfo);
  const terminalMask = { mask: [card.locator(".xterm").locator("../..")] };
  await expectSnapshot(page, card, testInfo, "start", viewport);
  await test.step("Create a CloudFront plan", async () => {
    await card.getByRole("button", { name: "Get Updated Plan", exact: true }).click();
    await expect(card.getByText(/Operation: plan active/)).toBeVisible();
    await expect(card.getByText("Operation: idle", { exact: true })).toBeVisible({ timeout: 900_000 });
    await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 120_000 });
    await expectSnapshot(page, card, testInfo, "planned", viewport);
  });
  await test.step("Deploy the CloudFront plan", async () => {
    await card.getByRole("button", { name: "Deploy", exact: true }).click();
    await expect(card.getByRole("button", { name: "End terminal session" })).toBeVisible({ timeout: 120_000 });
    await expect(card.getByText(/Operation: deploy active/)).toBeVisible();
    await expect(card.getByText("Operation: idle", { exact: true })).toBeVisible({ timeout: 10_800_000 });
    await expect(page.locator("#card-title-stage_GA_CloudFront .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
    await expect(card.getByText("Last Deploy", { exact: true })).toBeVisible({ timeout: 10_800_000 });
    await expect(card.getByRole("link", { name: "Open deployment run in GitHub" })).toBeVisible();
    await expectSnapshot(page, card, testInfo, "end", viewport, terminalMask);
  });
}
