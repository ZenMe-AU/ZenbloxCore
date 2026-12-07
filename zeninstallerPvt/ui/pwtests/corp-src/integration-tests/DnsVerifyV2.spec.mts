/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test, viewports } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot, safePathSegment } from "../../../../../.playwright/testHelper.js";
import { COMPANY_SHORT_CODE, CORP_URL, SUBSCRIPTION_ID, TEST_DNS_DOMAIN, TEST_REPO_MAIN } from "../../testInit";
import { restoreAzureV2SessionStorage, restoreGithubV2SessionStorage } from "../util/setupHelperV2.mts";
import {
  appRegistrationAction,
  completeAppRegistrationPrerequisites,
  expectCardComplete,
  recheckAppRegistrationAccess,
} from "../util/appRegistrationV2Helper.mts";
import { expandAzureAppRegistrationCardV2, expandCoreInfraCardV2, expandCard } from "../util/cardHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  test.setTimeout(1_800_000);
  const viewportName = getViewportName(testInfo);

  await test.step("Capture the locked DNS card", async () => {
    await page.goto(CORP_URL);
    const lockedCard = page.locator("#card-dns_verify_v2");
    await expandCard(lockedCard);
    await expect(page.locator("#card-title-dns_verify_v2 .visually-hidden")).toHaveText("Blocked", { timeout: 120_000 });
    await expectSnapshot(page, lockedCard, testInfo, "locked", viewportName);
  });

  const authenticatedPage = await context.newPage();
  await authenticatedPage.setViewportSize(viewports[viewportName === "Mobile" ? "Mobile" : "Desktop"]);
  const card = await test.step("Complete the DNS card prerequisites", async () => {
    const card = await prepare(authenticatedPage, context, testInfo);
    await expectSnapshot(authenticatedPage, card, testInfo, "start", viewportName);
    return card;
  });

  await runHappyPath(authenticatedPage, card, testInfo);
});

async function prepare(page: Page, context: BrowserContext, testInfo: TestInfo) {
  const viewportName = getViewportName(testInfo);
  const repoName = safePathSegment(`${TEST_REPO_MAIN}-${viewportName}`);
  await restoreGithubV2SessionStorage(context);
  await restoreAzureV2SessionStorage(context);
  await page.goto(CORP_URL);

  await completeAppRegistrationPrerequisites(page, repoName, SUBSCRIPTION_ID, { requireExistingRepo: true });
  const appCard = await expandAzureAppRegistrationCardV2(page);
  const appStatus = page.locator("#card-title-azure_app_registration_v2 .visually-hidden");
  await expect(appStatus).toHaveText(/^(Ready|Complete|Error|Commit)$/, { timeout: 120_000 });
  await expect(appStatus, "Azure app registration must be ready or complete").toHaveText(/^(Ready|Complete)$/);
  if ((await appStatus.textContent())?.trim() !== "Complete") {
    const action = appRegistrationAction(appCard);
    const prerequisites = appCard.locator('button[aria-controls="azure-app-registration-v2-prerequisites"]');
    if ((await prerequisites.getAttribute("aria-expanded")) === "false") await prerequisites.click();
    const appName = appCard.getByRole("textbox", { name: "App registration name", exact: true });
    await expect(appName).toBeVisible();
    if (!(await appName.inputValue()).trim()) await appName.fill(safePathSegment(`zeninstaller-${repoName}`));
    await recheckAppRegistrationAccess(appCard, action, testInfo);
    await action.click();
    await expect(appCard.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 300_000 });
  }

  for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2", "azure_app_registration_v2"]) {
    await expectCardComplete(page, id);
  }

  const coreCard = await expandCoreInfraCardV2(page);
  await expect(page.locator("#card-title-core_infra_v2 .visually-hidden")).toHaveText(/^(Ready|Complete|Error)$/, { timeout: 120_000 });
  await expect(page.locator("#card-title-core_infra_v2 .visually-hidden"), "Core infrastructure must be ready or complete").toHaveText(/^(Ready|Complete)$/);
  const settings = coreCard.locator('button[aria-controls="core-environment-v2-settings"]');
  await expect(settings).toBeVisible({ timeout: 120_000 });
  if ((await settings.getAttribute("aria-expanded")) === "false") await settings.click();
  const settingsPanel = coreCard.locator("#core-environment-v2-settings");
  await expect(settingsPanel.getByRole("progressbar", { name: "Loading variables" })).toBeHidden({ timeout: 60_000 });
  const companyCode = coreCard.getByRole("textbox", { name: "COMPANY_SHORT_CODE", exact: true });
  const domain = coreCard.getByRole("textbox", { name: "DNS Domain", exact: true });
  for (const [input, value, label] of [
    [companyCode, COMPANY_SHORT_CODE, "company code"],
    [domain, TEST_DNS_DOMAIN, "domain"],
  ] as const) {
    const saved = await input.inputValue();
    expect(saved === "" || saved === value, `The existing ${label} differs from the configured test value`).toBe(true);
    if (!saved) await input.fill(value);
  }
  const save = settingsPanel.getByRole("button", { name: /^Save(?: \d+)? variables?$/ });
  if (await save.isEnabled()) await save.click();
  await expect(settingsPanel.getByRole("button", { name: "Save variables", exact: true })).toBeDisabled({ timeout: 60_000 });
  await expect(coreCard.getByRole("button", { name: /^(Create private hosting environment|Re-run)$/ })).toBeEnabled({ timeout: 120_000 });

  if ((await page.locator("#card-title-core_infra_v2 .visually-hidden").textContent())?.trim() !== "Complete") {
    const create = coreCard.getByRole("button", { name: /^(Create private hosting environment|Re-run)$/ });
    await create.click();
    for (const stage of ["core_infra", "create_domain", "private_frontend_infra", "remote_terminal_infra"]) {
      const stageButton = coreCard.locator(`button[aria-controls="deployment-stage-${stage}"]`);
      await expect(stageButton).toContainText("Completed", { timeout: 900_000 });
    }
  }
  await expectCardComplete(page, "core_infra_v2");

  const card = page.locator("#card-dns_verify_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Verify domain now", exact: true })).toBeVisible({ timeout: 120_000 });
  await expect(page.locator("#card-title-dns_verify_v2 .visually-hidden")).toHaveText(/^(Ready|Complete)$/, { timeout: 120_000 });
  return card;
}

async function runHappyPath(page: Page, card: Locator, testInfo: TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  await test.step("Verify the DNS domain", async () => {
    const verify = card.getByRole("button", { name: "Verify domain now", exact: true });
    if (await verify.isEnabled()) {
      await expect(card).toContainText(TEST_DNS_DOMAIN);
      const nameServers = card.getByRole("list", { name: "Azure name servers" });
      await expect(nameServers).toBeVisible();
      await expect(nameServers.getByRole("listitem")).toHaveCount(4);
      await verify.click();
    }
    await expect(card.getByRole("status").getByText("Domain verified successfully.", { exact: true })).toBeVisible();
    const setPrimary = card.getByRole("button", { name: "Set as primary domain", exact: true });
    if (!(await setPrimary.isEnabled())) {
      await expect(card.getByRole("status").getByText("Primary domain set successfully.", { exact: true })).toBeVisible();
    }
    await expectSnapshot(page, card, testInfo, "domain-verified", viewportName);
  });
  await expectSnapshot(page, card, testInfo, "end", viewportName);
}
