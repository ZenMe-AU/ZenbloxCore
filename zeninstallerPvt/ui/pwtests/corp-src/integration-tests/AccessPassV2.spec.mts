/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { CORP_URL } from "../../testInit";
import { restoreAzureV2SessionStorage } from "../util/setupHelperV2.mts";
import { expandCard } from "../util/cardHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  const { card, viewportName } = await prepare(page, context, testInfo);

  await test.step("Confirm the managed user's identity without issuing a pass", async () => {
    const userRow = card
      .getByRole("row")
      .filter({ hasText: /Create Access Pass/ })
      .first();
    await expect(userRow).toBeVisible();
    await userRow.getByRole("button", { name: "Create Access Pass", exact: true }).click();
    const identityConfirmed = card.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID.", exact: true });
    await expect(identityConfirmed).toBeVisible();
    const create = card.getByRole("button", { name: "Create Access Pass", exact: true }).last();
    await expect(create).toBeDisabled();
    await identityConfirmed.check();
    await expect(create).toBeEnabled();
    await card.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(card.getByText("New Temporary Access Pass:", { exact: true })).toHaveCount(0);
    await expectSnapshot(page, card, testInfo, "identity-confirmed-and-cancelled", viewportName);
  });
  await expectSnapshot(page, card, testInfo, "end", viewportName);
});

async function prepare(page: Page, context: BrowserContext, testInfo: TestInfo) {
  const viewportName = getViewportName(testInfo);
  await restoreAzureV2SessionStorage(context);
  await page.goto(CORP_URL);
  await expect(page.locator("#card-azure_login_v2 .visually-hidden"), "Azure login 2 must be complete before issuing a pass").toHaveText("Complete", {
    timeout: 120_000,
  });
  const card = page.locator("#card-access_pass_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: /Create Access Pass/ }).first()).toBeVisible({ timeout: 120_000 });
  await expectSnapshot(page, card, testInfo, "start", viewportName);
  return { card, viewportName };
}
