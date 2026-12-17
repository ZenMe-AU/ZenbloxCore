/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { sensitiveTextMasks } from "../../../../../.playwright/testHelper.js";
import { checkRepoExists, chooseExistingRepo, createNewRepo, waitForMainBranch } from "./testHelperV2.mts";
import { expandAzureLoginCardV2, expandAzureSubscriptionCardV2, expandRepoCardV2, waitForConfirmedAzureTenantV2 } from "./cardHelperV2.mts";

export async function expectCardComplete(page: Page, id: string): Promise<void> {
  await expect(page.locator(`#card-title-${id} .visually-hidden`), `${id} must be complete`).toHaveText("Complete", { timeout: 120_000 });
}

export async function completeAppRegistrationPrerequisites(page: Page, repoName: string, subscription: string, options: { requireExistingRepo?: boolean } = {}): Promise<void> {
  const azureCard = await expandAzureLoginCardV2(page);
  await expect(azureCard.getByText(/Signed in as/i)).toBeVisible({ timeout: 50_000 });
  const tenantId = await waitForConfirmedAzureTenantV2(page);
  await expectCardComplete(page, "azure_login_v2");
  await expectCardComplete(page, "github_login_v2");

  const repoCard = await expandRepoCardV2(page);
  if (!(await checkRepoExists(page, repoCard, repoName))) {
    if (options.requireExistingRepo) throw new Error(`The required test repository "${repoName}" does not exist.`);
    await createNewRepo(page, repoCard, repoName);
  }
  await chooseExistingRepo(page, repoCard, repoName);
  await expect(repoCard.getByText("Loading environments...", { exact: true })).toBeHidden({ timeout: 120_000 });
  const prod = repoCard.getByRole("button", { name: "PROD", exact: true });
  await expect(prod).toBeVisible({ timeout: 60_000 });
  if (await prod.getAttribute("aria-pressed") !== "true") await prod.click();
  await expect(prod).toHaveAttribute("aria-pressed", "true");
  const createBranch = repoCard.getByRole("button", { name: "Create New Branch: PROD", exact: true });
  const missingBranch = repoCard.getByRole("status").getByText('No branch found matching environment "PROD".', { exact: true });
  await expect.poll(async () => await missingBranch.isVisible() ||
    (await page.locator("#card-title-repo_v2 .visually-hidden").textContent())?.trim() === "Complete", {
    timeout: 60_000,
    message: "PROD branch state did not finish loading",
  }).toBe(true);
  if (await missingBranch.isVisible()) {
    await waitForMainBranch(repoCard, "PROD");
    await expect(createBranch).toBeEnabled();
    await createBranch.click();
    await expect(repoCard.getByText("Failed to create branch", { exact: true })).toHaveCount(0);
  }
  await expectCardComplete(page, "repo_v2");

  const card = await expandAzureSubscriptionCardV2(page);
  const select = card.getByRole("combobox");
  await expect(select).toBeVisible({ timeout: 60_000 });
  await select.click();
  const option = page.getByRole("option").filter({ hasText: subscription });
  await expect(option).toBeVisible({ timeout: 50_000 });
  const subscriptionId = await option.getAttribute("data-value");
  if (!subscriptionId) throw new Error("The selected Azure subscription has no ID.");
  await option.click();
  await expect(card.getByRole("textbox", { name: "AZURE_TENANT_ID", exact: true })).toHaveValue(tenantId);
  await expect(card.getByRole("textbox", { name: "AZURE_SUBSCRIPTION_ID", exact: true })).toHaveValue(subscriptionId);
  const save = card.getByRole("button", { name: /^Save(?: \d+)? variables?$/ });
  await expect(save).toBeVisible();
  if (await save.isEnabled()) await save.click();
  await expect(card.getByRole("button", { name: "Save variables", exact: true })).toBeDisabled({ timeout: 60_000 });
  await expectCardComplete(page, "azure_subscription_v2");
}

export function appRegistrationAction(card: Locator): Locator {
  return card.getByRole("button", {
    name: /^(Create app registration|Re-run app registration|Re-run to assign Reader access on this subscription)$/,
    exact: true,
  });
}

export async function recheckAppRegistrationAccess(card: Locator, action: Locator, testInfo: TestInfo): Promise<void> {
  const recheck = card.getByRole("button", { name: /^Recheck (Entra roles|resource access)$/ });
  try {
    await expect.poll(async () => await recheck.count() > 0 || await action.isEnabled(), {
      timeout: 60_000,
      message: "App registration access check did not finish or requires another action",
    }).toBe(true);
  } finally {
    await testInfo.attach("app-registration-access-check", {
      body: await card.screenshot({ animations: "disabled", mask: sensitiveTextMasks(card) }),
      contentType: "image/png",
    });
  }
  if (await recheck.count() > 0) await recheck.first().click();
  await expect(action, "App registration access is still not ready after rechecking").toBeEnabled({ timeout: 60_000 });
}

export async function verifySavedClientIds(card: Locator): Promise<void> {
  await expect(card.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 120_000 });
  await expectCardComplete(card.page(), "azure_app_registration_v2");
  const appStep = card.getByText("Create app registration", { exact: true }).locator("..");
  const appId = (await appStep.locator('[data-sensitive="true"]').textContent())?.match(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i)?.[0];
  if (!appId) throw new Error("The app registration step did not report a client ID.");
  const toggle = card.getByRole("button", { name: /^(View|Collapse) results$/i });
  await expect(toggle).toBeVisible({ timeout: 60_000 });
  if (await toggle.getAttribute("aria-expanded") === "false") await toggle.click();
  await expect(card.getByRole("textbox", { name: "AZURE_CLIENT_ID", exact: true })).toHaveValue(appId, { timeout: 60_000 });
  await expect(card.getByRole("textbox", { name: "AZURE_PLAN_CLIENT_ID", exact: true })).toHaveValue(appId, { timeout: 60_000 });
  await expect(card.getByRole("button", { name: "Save variables", exact: true })).toBeDisabled({ timeout: 60_000 });
}
