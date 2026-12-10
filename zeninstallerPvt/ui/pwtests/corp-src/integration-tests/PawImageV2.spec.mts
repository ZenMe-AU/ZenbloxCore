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

test.skip(process.env.RUN_INSTALLER_CLOUD_INTEGRATION !== "true", "Dispatches a workflow that builds and publishes an Azure image.");
test.use({ screenshot: "off", trace: "off" });

test("Happy path", async ({ page, context }, testInfo) => {
  test.setTimeout(11_400_000);
  const card = await prepareCard(page, context, testInfo);
  await runHappyPath(page, card, testInfo);
});

async function prepareCard(page: Page, context: BrowserContext, testInfo: TestInfo): Promise<Locator> {
  const account = process.env.PW_TEST_GITHUB_ACCOUNT;
  const tenant = process.env.PW_TEST_AZURE_TENANT_ID;
  const subscription = process.env.PW_TEST_AZURE_SUBSCRIPTION_ID;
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
  for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2", "azure_app_registration_v2", "core_infra_v2", "avd_gallery_v2"]) {
    await expectCardComplete(page, id);
  }
  const subscriptionCard = page.locator("#card-azure_subscription_v2");
  await expandCard(subscriptionCard);
  await expect(subscriptionCard.getByRole("textbox", { name: "AZURE_TENANT_ID" })).toHaveValue(tenant!);
  await expect(subscriptionCard.getByRole("textbox", { name: "AZURE_SUBSCRIPTION_ID" })).toHaveValue(subscription!);
  const card = page.locator("#card-paw_image_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: /^(Deploy|Re-deploy)$/ })).toBeEnabled({ timeout: 120_000 });
  return card;
}

async function runHappyPath(page: Page, card: Locator, testInfo: TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  await expectSnapshot(page, card, testInfo, "start", viewportName);
  await test.step("Start the image build", async () => {
    await card.getByRole("button", { name: /^(Deploy|Re-deploy)$/ }).click();
    await expect(card.getByRole("button", { name: "End terminal session" })).toBeVisible({ timeout: 120_000 });
    await expectSnapshot(page, card, testInfo, "started", viewportName, { mask: [card.locator(".xterm").locator("../..")] });
  });
  await test.step("Verify the image build report", async () => {
    await expect(page.locator("#card-title-paw_image_v2 .visually-hidden")).toHaveText("Complete", { timeout: 10_800_000 });
    await expect(card.getByText("Last Deploy", { exact: true })).toBeVisible();
    await expectSnapshot(page, card, testInfo, "end", viewportName, { mask: [card.locator(".xterm").locator("../..")] });
  });
}
