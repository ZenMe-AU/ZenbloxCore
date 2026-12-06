/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/AzureLoginV2/AzureLoginV2.tsx
import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { restoreAzureV2SessionStorage } from "../util/setupHelperV2.mts";
import { CORP_URL } from "../../testInit";
import { expectSnapshot, expectVisibleWithin } from "../../../../../.playwright/testHelper.js";
import { expandAzureLoginCardV2 as expandAzureLoginCard, expandAzureSubscriptionCardV2, waitForConfirmedAzureTenantV2 } from "../util/cardHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath(page, context, testInfo);
});

test("Sign out current user", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  await restoreAzureV2SessionStorage(context);
  await page.goto(CORP_URL);
  const azureCard = await expandAzureLoginCard(page);
  await expectVisibleWithin(azureCard.getByText(/Signed in as/i), "Azure signed-in status", 50_000);
  await azureCard.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(azureCard.getByText(/Signed in as/i)).toHaveCount(0);
  await expect(azureCard.getByRole("button", { name: "Sign in with Azure", exact: true })).toBeVisible();
  await expectSnapshot(page, azureCard, testInfo, "signed-out", viewportName);
  await page.reload();
  await expandAzureLoginCard(page);
  await expect(azureCard.getByText(/Signed in as/i)).toHaveCount(0);
  await expect(azureCard.getByRole("button", { name: "Sign in with Azure", exact: true })).toBeVisible();
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  await page.goto(CORP_URL);

  const azureCard = await test.step("Expand Unauthenticated Azure Login Card", async () => {
    const card = await expandAzureLoginCard(page);
    await expect(card.getByRole("button", { name: "Sign in with Azure" })).toBeVisible();
    await expectSnapshot(page, card, testInfo, "start", viewportName);
    return card;
  });

  await test.step("Shows authenticated Azure card and selects a tenant", async () => {
    await restoreAzureV2SessionStorage(context);
    await page.reload();
    await expandAzureLoginCard(page);
    await expectVisibleWithin(azureCard.getByText(/Signed in as/i), "Azure signed-in status", 50_000);
    const username = azureCard.getByText(/Signed in as/i).locator('[data-sensitive="true"]');
    await expectVisibleWithin(username, "Azure username", 50_000);
    await expect(username).toContainText(/\S/);
    await expectVisibleWithin(azureCard.getByRole("button", { name: "Sign out", exact: true }), "Sign out button", 50_000);
    await expect(azureCard.getByRole("button", { name: "Sign in with Azure", exact: true })).toHaveCount(0);
    await expectVisibleWithin(azureCard.getByText(/^Tenant/), "Tenant label", 50_000);
    await expectVisibleWithin(azureCard.getByRole("combobox", { name: /^Tenant\b/ }), "Stored tenant selector", 50_000);
    const tenantSelect = azureCard.getByRole("combobox", { name: "Tenant" });
    const tenantId = await waitForConfirmedAzureTenantV2(page);
    if (await tenantSelect.isEnabled()) {
      await tenantSelect.click();
      await page.getByRole("option").filter({ hasText: tenantId }).click();
      expect(await waitForConfirmedAzureTenantV2(page)).toBe(tenantId);
    }
    const subscriptionCard = await expandAzureSubscriptionCardV2(page);
    await expect(subscriptionCard.getByText(/The following prerequisites are incomplete/)).toBeVisible();
    await expect(subscriptionCard.getByRole("button", { name: "Azure login 2 (azure_login_v2)", exact: true })).toHaveCount(0);
    await expectSnapshot(page, azureCard, testInfo, "end", viewportName);
  });
}
