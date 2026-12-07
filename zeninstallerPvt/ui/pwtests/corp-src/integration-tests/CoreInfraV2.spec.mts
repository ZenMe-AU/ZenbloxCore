/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/CoreInfraV2/CoreInfraV2.tsx
import { expect, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot, safePathSegment } from "../../../../../.playwright/testHelper.js";
import { COMPANY_SHORT_CODE, CORP_URL, SUBSCRIPTION_ID, TEST_DNS_DOMAIN, TEST_REPO_MAIN } from "../../testInit";
import { getCoreResourceGroupName, getCoreStorageAccountName } from "../../../corp-src/logic/naming.ts";
import {
  appRegistrationAction,
  completeAppRegistrationPrerequisites,
  expectCardComplete,
  recheckAppRegistrationAccess,
} from "../util/appRegistrationV2Helper.mts";
import { expandAzureAppRegistrationCardV2, expandCoreInfraCardV2 } from "../util/cardHelperV2.mts";
import { restoreAzureV2SessionStorage, restoreGithubV2SessionStorage } from "../util/setupHelperV2.mts";

test.describe.configure({ mode: "serial", retries: 0 });

test("Happy path", async ({ page, context }, testInfo) => {
  test.setTimeout(1_800_000);
  const card = await test.step("Complete prerequisite cards and prepare the hosting card", () =>
    prepareCoreInfraCard(page, context, testInfo));
  await runHappyPath(page, card, testInfo);
});

async function prepareCoreInfraCard(page: Page, context: BrowserContext, testInfo: TestInfo): Promise<Locator> {
  const repoName = safePathSegment(`${TEST_REPO_MAIN}-${getViewportName(testInfo)}`);
  await restoreGithubV2SessionStorage(context);
  await restoreAzureV2SessionStorage(context);
  await page.goto(CORP_URL);
  await completeAppRegistrationPrerequisites(page, repoName, SUBSCRIPTION_ID, { requireExistingRepo: true });

  const appCard = await expandAzureAppRegistrationCardV2(page);
  const appStatus = page.locator("#card-title-azure_app_registration_v2 .visually-hidden");
  const appAction = appRegistrationAction(appCard);
  await expect(appStatus, "App registration did not finish checking its prerequisites")
    .toHaveText(/^(Ready|Complete|Error|Commit)$/, { timeout: 120_000 });
  await expect(appStatus, "App registration must be ready or complete").toHaveText(/^(Ready|Complete)$/);
  if ((await appStatus.textContent())?.trim() !== "Complete") {
    const prerequisites = appCard.locator('button[aria-controls="azure-app-registration-v2-prerequisites"]');
    if (await prerequisites.getAttribute("aria-expanded") === "false") await prerequisites.click();
    const appName = appCard.getByRole("textbox", { name: "App registration name", exact: true });
    await expect(appName).toBeVisible();
    if (!(await appName.inputValue()).trim()) await appName.fill(safePathSegment(`zeninstaller-${repoName}`));
    await recheckAppRegistrationAccess(appCard, appAction, testInfo);
    await appAction.click();
    await expect(appCard.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 300_000 });
  }
  for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2", "azure_app_registration_v2"]) {
    await expectCardComplete(page, id);
  }

  const card = await expandCoreInfraCardV2(page);
  const settings = card.locator('button[aria-controls="core-environment-v2-settings"]');
  await expect(settings).toBeVisible({ timeout: 120_000 });
  if (await settings.getAttribute("aria-expanded") === "false") await settings.click();
  const settingsPanel = card.locator("#core-environment-v2-settings");
  await expect(page.locator("#card-title-core_infra_v2 .visually-hidden")).toHaveText(/^(Ready|Complete|Error)$/, { timeout: 120_000 });
  await expect(settingsPanel.getByRole("progressbar", { name: "Loading variables" })).toBeHidden({ timeout: 60_000 });
  const companyCode = card.getByRole("textbox", { name: "COMPANY_SHORT_CODE", exact: true });
  const domain = card.getByRole("textbox", { name: "DNS Domain", exact: true });
  await expect(companyCode).toBeVisible();
  await expect(domain).toBeVisible();
  for (const [input, value, label] of [[companyCode, COMPANY_SHORT_CODE, "company code"], [domain, TEST_DNS_DOMAIN, "domain"]] as const) {
    const saved = await input.inputValue();
    expect(saved === "" || saved === value, `The existing ${label} differs from the configured test value`).toBe(true);
    if (!saved) await input.fill(value);
  }
  const save = settingsPanel.getByRole("button", { name: /^Save(?: \d+)? variables?$/ });
  await expect(save).toBeVisible();
  if (await save.isEnabled()) await save.click();
  await expect(settingsPanel.getByRole("button", { name: "Save variables", exact: true })).toBeDisabled({ timeout: 60_000 });
  await expect(companyCode).toHaveValue(COMPANY_SHORT_CODE);
  await expect(domain).toHaveValue(TEST_DNS_DOMAIN);
  await expect(card.getByRole("button", { name: /^(Create private hosting environment|Re-run)$/ }))
    .toBeEnabled({ timeout: 120_000 });
  return card;
}

async function runHappyPath(page: Page, card: Locator, testInfo: TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  await expectSnapshot(page, card, testInfo, "start", viewportName);

  await test.step("Create the private hosting environment", async () => {
    await runHosting(card);
    await expectCardComplete(page, "core_infra_v2");
    await expectSavedResults(card);
    await expectSnapshot(page, card, testInfo, "provisioned", viewportName);
  });

  await test.step("Verify the saved setup after reload", async () => {
    await page.reload();
    card = await expandCoreInfraCardV2(page);
    await expectCardComplete(page, "core_infra_v2");
    const group = card.getByRole("region", { name: getCoreResourceGroupName(COMPANY_SHORT_CODE), exact: true });
    await expect(group.getByRole("row").filter({ hasText: getCoreStorageAccountName(COMPANY_SHORT_CODE) })).toContainText("Exists");
    await expect(group.getByRole("row").filter({ hasText: "terraformstate" })).toContainText("Exists");
    await expect(group.getByRole("row").filter({ hasText: TEST_DNS_DOMAIN })).toContainText("Exists");
    const settings = card.locator('button[aria-controls="core-environment-v2-settings"]');
    if (await settings.getAttribute("aria-expanded") === "false") await settings.click();
    await expect(card.getByRole("textbox", { name: "COMPANY_SHORT_CODE", exact: true })).toHaveValue(COMPANY_SHORT_CODE);
    await expect(card.getByRole("textbox", { name: "DNS Domain", exact: true })).toHaveValue(TEST_DNS_DOMAIN);
    await expectSavedResults(card);
    await expect(card.getByRole("button", { name: "Re-run", exact: true })).toBeEnabled({ timeout: 120_000 });
    await expectSnapshot(page, card, testInfo, "reloaded", viewportName);
  });

  await test.step("Re-run the existing setup", async () => {
    await runHosting(card);
    await expectCardComplete(page, "core_infra_v2");
    await expectSavedResults(card);
    await expectSnapshot(page, card, testInfo, "end", viewportName);
  });
}

async function expectSavedResults(card: Locator): Promise<void> {
  const toggle = card.locator('button[aria-controls="private-hosting-v2-connection-details"]');
  if (await toggle.getAttribute("aria-expanded") === "false") await toggle.click();
  const results = card.getByRole("region", { name: "Results saved to GitHub" });
  for (const name of ["ZenInstaller Private App Client ID", "Web PubSub Endpoint", "Web PubSub Client ID",
    "Web PubSub Tenant ID", "API URL", "App Insights Connection String"]) {
    await expect(results.getByRole("textbox", { name, exact: true })).not.toHaveValue("", { timeout: 120_000 });
  }
  await expect(results.getByRole("button", { name: "Save variables", exact: true })).toBeDisabled({ timeout: 120_000 });
  const settings = card.locator('button[aria-controls="core-environment-v2-settings"]');
  if (await settings.getAttribute("aria-expanded") === "false") await settings.click();
  await expect(card.locator("#core-environment-v2-settings").getByRole("button", { name: "Save variables", exact: true }))
    .toBeDisabled({ timeout: 120_000 });
}

async function runHosting(card: Locator): Promise<void> {
  const action = card.getByRole("button", { name: /^(Create private hosting environment|Re-run)$/ });
  await expect(action).toBeEnabled({ timeout: 120_000 });
  await action.click();
  for (const stage of ["core_infra", "create_domain", "private_frontend_infra", "remote_terminal_infra"]) {
    const stageButton = card.locator(`button[aria-controls="deployment-stage-${stage}"]`);
    await expect(stageButton).toContainText(/Completed|Failed|Action required/, { timeout: 900_000 });
    await expect(stageButton).toContainText("Completed");
  }
}
