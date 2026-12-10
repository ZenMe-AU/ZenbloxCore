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

test.skip(process.env.RUN_INSTALLER_CLOUD_INTEGRATION !== "true", "Creates or modifies an Entra enterprise app and GitHub variables.");
test.use({ screenshot: "off", trace: "off" });

test("Happy path", async ({ page, context }, testInfo) => {
  test.setTimeout(600_000);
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
  await expectCardComplete(page, "github_login_v2");
  await expectCardComplete(page, "repo_v2");
  await expectCardComplete(page, "azure_login_v2");
  await expectCardComplete(page, "azure_subscription_v2");
  await expectCardComplete(page, "create_admin_users_v2");
  const subscriptionCard = page.locator("#card-azure_subscription_v2");
  await expandCard(subscriptionCard);
  await expect(subscriptionCard.getByRole("textbox", { name: "AZURE_TENANT_ID" })).toHaveValue(tenant!);
  await expect(subscriptionCard.getByRole("textbox", { name: "AZURE_SUBSCRIPTION_ID" })).toHaveValue(subscription!);
  const card = page.locator("#card-aws_sso_v2");
  await expandCard(card);
  await expect(card.getByRole("textbox", { name: "AWS_ACCOUNT_ID" })).toBeVisible();
  return card;
}

async function runHappyPath(page: Page, card: Locator, testInfo: TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  const accountId = process.env.PW_TEST_AWS_ACCOUNT_ID;
  expect(accountId, "Set PW_TEST_AWS_ACCOUNT_ID to the approved 12-digit AWS account ID").toMatch(/^\d{12}$/);
  await expectSnapshot(page, card, testInfo, "start", viewportName);
  await test.step("Save the AWS account", async () => {
    await card.getByRole("textbox", { name: "AWS_ACCOUNT_ID" }).fill(accountId!);
    const save = card.getByRole("button", { name: /^Save(?: \d+)? variables?$/ });
    if (await save.isEnabled()) await save.click();
    await expect(save).toBeDisabled({ timeout: 60_000 });
    await expect(card.getByRole("button", { name: /^(Set up AWS sign-in|Run AWS sign-in setup again)$/ })).toBeEnabled({ timeout: 120_000 });
    await expectSnapshot(page, card, testInfo, "account-saved", viewportName);
  });
  await test.step("Configure AWS sign-in", async () => {
    await card.getByRole("button", { name: /^(Set up AWS sign-in|Run AWS sign-in setup again)$/ }).click();
    await expectCardComplete(page, "aws_sso_v2");
    await expect(card.getByText("Send the AWS roles in the SAML sign-in", { exact: true })).toBeVisible();
    await expectSnapshot(page, card, testInfo, "end", viewportName);
  });
}
