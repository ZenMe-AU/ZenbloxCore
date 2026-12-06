/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/AzureAppRegistrationV2/AzureAppRegistrationCardV2.tsx
import { expect, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot, safePathSegment } from "../../../../../.playwright/testHelper.js";
import { CORP_URL, SUBSCRIPTION_ID, TEST_REPO_MAIN } from "../../testInit";
import { restoreAzureV2SessionStorage, restoreGithubV2SessionStorage } from "../util/setupHelperV2.mts";
import { appRegistrationAction, completeAppRegistrationPrerequisites, recheckAppRegistrationAccess, verifySavedClientIds } from "../util/appRegistrationV2Helper.mts";
import { expandAzureAppRegistrationCardV2 } from "../util/cardHelperV2.mts";

test.describe.configure({ mode: "default" });

test("Happy path", async ({ page, context }, testInfo) => {
  const { card, viewportName, appName } = await prepareTest(page, context, testInfo);
  await runAppRegistration(card, appName, testInfo);
  await verifySavedClientIds(card);
  await expectSnapshot(page, card, testInfo, "end", viewportName);
});

test("Reuses existing app", async ({ page, context }, testInfo) => {
  const { card, viewportName, appName } = await prepareTest(page, context, testInfo);
  await runAppRegistration(card, appName, testInfo);
  await verifySavedClientIds(card);
  await card.getByRole("button", { name: "Try again" }).click();
  await card.getByRole("button", { name: "Re-run app registration", exact: true }).click();
  await expect(card.getByText("Running...", { exact: true })).toBeHidden({ timeout: 300_000 });
  await expect(card.getByText(/Existing:/i)).toBeVisible({ timeout: 50_000 });
  await expect(card.getByText("Already exists", { exact: true })).toBeVisible();
  await verifySavedClientIds(card);
  await expectSnapshot(page, card, testInfo, "existing-app-reused", viewportName);
});

async function prepareTest(page: Page, context: BrowserContext, testInfo: TestInfo) {
  test.setTimeout(600_000);
  const viewportName = getViewportName(testInfo);
  const repoName = safePathSegment(`${TEST_REPO_MAIN}-${viewportName}`);
  const appName = safePathSegment(`zeninstaller-${repoName}-${Date.now().toString(36)}`);
  await restoreGithubV2SessionStorage(context);
  await restoreAzureV2SessionStorage(context);
  await page.goto(CORP_URL);

  await test.step("Complete the prerequisite cards", () =>
    completeAppRegistrationPrerequisites(page, repoName, SUBSCRIPTION_ID));

  const card = await expandAzureAppRegistrationCardV2(page);
  return { card, viewportName, appName };
}

async function runAppRegistration(card: Locator, appName: string, testInfo: TestInfo): Promise<void> {
  await test.step("Check app registration access", async () => {
    const toggle = card.getByRole("button", { name: /^(View|Collapse) prerequisites$/i });
    await expect(toggle).toBeVisible({ timeout: 120_000 });
    if (await toggle.getAttribute("aria-expanded") === "false") await toggle.click();
    await card.getByRole("textbox", { name: "App registration name", exact: true }).fill(appName);
    const action = appRegistrationAction(card);
    await recheckAppRegistrationAccess(card, action, testInfo);
    await action.click();
  });
  await test.step("Verify app registration provisioning", async () => {
    await expect(card.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 300_000 });
    for (const label of [
      "Confirm Microsoft permissions",
      "Create app registration",
      "Create service principal",
      "Link Azure sign-in to this GitHub repository",
      "Add federated credentials",
      "Assign RBAC roles",
    ]) {
      await expect(card.getByText(label, { exact: true }).locator("..").locator(".visually-hidden"))
        .toHaveText(/Status: (Done|Skipped)/, { timeout: 50_000 });
    }
    await expect(card.getByText(/Additional consent required|Consent redirect failed/i)).toHaveCount(0);
  });
}

