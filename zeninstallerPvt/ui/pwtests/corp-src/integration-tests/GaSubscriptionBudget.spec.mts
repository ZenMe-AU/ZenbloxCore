/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/GaSubscriptionBudget/GaSubscriptionBudget.tsx
import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot, safePathSegment } from "../../../../../.playwright/testHelper.js";
import { CORP_URL, TEST_REPO_MAIN } from "../../testInit";
import { expandCard, expandRepoCardV2 } from "../util/cardHelperV2.mts";
import { restoreAzureV2SessionStorage, restoreGithubV2SessionStorage } from "../util/setupHelperV2.mts";
import { checkRepoExists, chooseExistingRepo } from "../util/testHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  test.skip(
    process.env.RUN_GA_SUBSCRIPTION_BUDGET_INTEGRATION !== "true",
    "Set RUN_GA_SUBSCRIPTION_BUDGET_INTEGRATION=true to permit live GitHub workflow dispatch."
  );
  test.setTimeout(1_200_000);
  await runHappyPath(page, context, testInfo);
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  await restoreGithubV2SessionStorage(context);
  await restoreAzureV2SessionStorage(context);
  await page.goto(CORP_URL);
  const repo = safePathSegment(`${TEST_REPO_MAIN}-${getViewportName(testInfo)}`);
  const repoCard = await expandRepoCardV2(page);
  if (!(await checkRepoExists(page, repoCard, repo))) throw new Error(`Required test repository "${repo}" does not exist.`);
  await chooseExistingRepo(page, repoCard, repo);
  const prod = repoCard.getByRole("button", { name: "PROD", exact: true });
  await expect(prod).toBeVisible();
  if ((await prod.getAttribute("aria-pressed")) !== "true") await prod.click();
  await expect(page.locator("#card-title-repo_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });

  const card = page.locator("#card-stage_GA_SubscriptionBudget");
  await expandCard(card);
  const plan = card.getByRole("button", { name: "Get Updated Plan", exact: true });
  await expect(plan, "The existing environment must contain all budget settings and permissions").toBeEnabled({ timeout: 120_000 });
  const viewport = getViewportName(testInfo);
  await expectSnapshot(page, card, testInfo, "start", viewport);

  await test.step("Request a budget plan", async () => {
    await plan.click();
    await expect(card.getByText(/Operation: plan active/)).toBeVisible();
    await expect(card.getByText("Operation: idle", { exact: true })).toBeVisible({ timeout: 900_000 });
    await expect(card.getByRole("region", { name: "Plan", exact: true })).toBeVisible();
    await expect(card.getByText("Failed to trigger workflow", { exact: true })).toHaveCount(0);
    await expectSnapshot(page, card, testInfo, "end", viewport);
  });
}
