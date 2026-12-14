/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { CORP_URL } from "../../testInit";
import { restoreAzureV2SessionStorage, restoreGithubV2SessionStorage } from "../util/setupHelperV2.mts";
import { expandCard } from "../util/cardHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  const { card, viewportName } = await prepare(page, context, testInfo);

  await test.step("Add and remove an administrator row without creating accounts", async () => {
    const create = card.getByRole("button", { name: "Create groups and admin accounts", exact: true });
    await card.getByRole("button", { name: "Add user", exact: true }).click();
    await expect(card.getByText("2 to add", { exact: false })).toBeVisible();
    await expect(create).toBeDisabled();
    await card.getByRole("button", { name: "Remove user 2", exact: true }).click();
    await expect(card.getByText("1 to add", { exact: false })).toBeVisible();
    await expect(create).toBeDisabled();
    await expectSnapshot(page, card, testInfo, "admin-form-ready", viewportName);
  });
  await expectSnapshot(page, card, testInfo, "end", viewportName);
});

async function prepare(page: Page, context: BrowserContext, testInfo: TestInfo) {
  const viewportName = getViewportName(testInfo);
  await restoreGithubV2SessionStorage(context);
  await restoreAzureV2SessionStorage(context);
  await page.goto(CORP_URL);
  for (const id of ["azure_login_v2", "azure_subscription_v2"]) {
    await expect(page.locator(`#card-${id} .visually-hidden`), `${id} must be complete before admin setup`).toHaveText("Complete", { timeout: 120_000 });
  }
  const card = page.locator("#card-create_admin_users_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Add user", exact: true })).toBeVisible({ timeout: 120_000 });
  await expectSnapshot(page, card, testInfo, "start", viewportName);
  return { card, viewportName };
}
