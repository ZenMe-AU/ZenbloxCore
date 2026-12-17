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

test("An empty image version cannot be saved or deployed", async ({ page, context }, testInfo) => {
  test.setTimeout(180_000);
  const { github, dispatches, unexpected } = await prepareInstallerCards(page, context, { galleryReady: true });
  await expect(page.locator("#card-title-avd_gallery_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
  const card = page.locator("#card-paw_image_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 60_000 });
  await card.getByRole("button", { name: "View prerequisites", exact: true }).click();
  const version = card.locator("#variable-TF_VAR_IMAGE_VERSION");
  await version.fill("");
  await card.getByRole("button", { name: "Save 1 variable", exact: true }).click();
  await expect.poll(() => github.variables.TF_VAR_IMAGE_VERSION).toBeUndefined();
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeDisabled();
  expect(dispatches).toEqual([]);
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "empty-version", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  test.setTimeout(180_000);
  const { github, dispatches, unexpected } = await prepareInstallerCards(page, context, { galleryReady: true });
  await expect(page.locator("#card-title-avd_gallery_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
  const card = page.locator("#card-paw_image_v2");
  await expandCard(card);
  await card.getByRole("button", { name: "View prerequisites", exact: true }).click();
  await expect(card.locator("#variable-TF_VAR_IMAGE_VERSION")).toHaveValue("1.0");
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 60_000 });
  const viewport = getViewportName(testInfo);
  await expectSnapshot(page, card, testInfo, "start", viewport);

  await test.step("Start the image build", async () => {
    await card.getByRole("button", { name: "Deploy", exact: true }).click();
    await expect.poll(() => dispatches.length).toBe(1);
    expect(dispatches[0]).toMatchObject({ ref: "PROD", inputs: { dir: "buildImage", github_env_name: "PROD" } });
    expect(github.variables.TF_VAR_IMAGE_VERSION).toBe("1.0");
    await expect(card.getByRole("button", { name: "End terminal session" })).toBeVisible();
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "started", viewport, { mask: [card.locator(".xterm").locator("../..")] });
  });
  await test.step("Read the saved image report", async () => {
    await page.reload();
    const reloaded = page.locator("#card-paw_image_v2");
    await expandCard(reloaded);
    await expect(page.locator("#card-title-paw_image_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
    await expect(reloaded.getByText("Last Deploy", { exact: true })).toBeVisible();
    await expect(reloaded.getByRole("button", { name: "Re-deploy", exact: true })).toBeEnabled();
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, reloaded, testInfo, "end", viewport);
  });
}
