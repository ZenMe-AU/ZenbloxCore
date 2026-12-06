/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { expandCard } from "../util/cardHelperV2.mts";
import { prepareInstallerCards } from "./InstallerCardsV2.mock.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath(page, context, testInfo);
});

test("An empty location cannot be confirmed or deployed", async ({ page, context }, testInfo) => {
  test.setTimeout(180_000);
  const { dispatches, unexpected } = await prepareInstallerCards(page, context);
  await expect(page.locator("#card-title-core_infra_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  const card = page.locator("#card-avd_gallery_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 60_000 });
  await card.getByRole("button", { name: "Edit Location" }).click();
  await card.getByRole("textbox", { name: "Location" }).fill("");
  await card.getByRole("button", { name: "Confirm Location" }).click();
  await expect(card.getByText("Required", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeDisabled();
  expect(dispatches).toEqual([]);
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "empty-location", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  test.setTimeout(180_000);
  const { dispatches, unexpected } = await prepareInstallerCards(page, context);
  await expect(page.locator("#card-title-core_infra_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  const card = page.locator("#card-avd_gallery_v2");
  await expandCard(card);
  await expect(card.getByText(/Compute gallery:/)).toContainText("paw_gallery");
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 60_000 });
  const viewport = getViewportName(testInfo);
  await expectSnapshot(page, card, testInfo, "start", viewport);

  await test.step("Deploy the gallery", async () => {
    await card.getByRole("button", { name: "Deploy", exact: true }).click();
    await expect.poll(() => dispatches.length).toBe(1);
    expect(dispatches[0]).toMatchObject({ ref: "PROD", inputs: { dir: "initImageGallery", github_env_name: "PROD" } });
    expect(dispatches[0].inputs.session_id).toBeTruthy();
    await expect(card.getByRole("button", { name: "End terminal session" })).toBeVisible();
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "started", viewport, { mask: [card.locator(".xterm").locator("../..")] });
  });
  await test.step("Read the saved deploy report", async () => {
    await page.reload();
    const reloaded = page.locator("#card-avd_gallery_v2");
    await expandCard(reloaded);
    await expect(page.locator("#card-title-avd_gallery_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
    await expect(reloaded.getByText("Last Deploy", { exact: true })).toBeVisible();
    await expect(reloaded.getByRole("button", { name: "Re-deploy", exact: true })).toBeEnabled();
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, reloaded, testInfo, "end", viewport);
  });
}
