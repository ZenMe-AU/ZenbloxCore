/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { expandCard } from "../util/cardHelperV2.mts";
import { preparePrivateMocks } from "./PrivateZeninstallerV2-fixtures.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath(page, context, testInfo);
});

test("Requires the GitHub OAuth client ID before building the frontend", async ({ page, context }, testInfo) => {
  const setup = await preparePrivateMocks(page, context, { missingClient: true });
  await mockConditionalAccessReads(page);
  await page.goto(setup.url);
  const card = page.locator("#card-private_zeninstaller_v2");
  await expandCard(card);
  await expect(page.locator("#card-title-core_infra_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  const frontend = card.locator("#card-private_zeninstaller_v2_frontend");
  await expect(frontend.getByText(/Set VITE_GITHUB_CLIENT_ID on this environment first/)).toBeVisible();
  await expect(frontend.getByRole("button", { name: "Build", exact: true })).toBeDisabled();
  await expect(frontend.getByRole("button", { name: "Deploy", exact: true })).toBeDisabled();
  expect(setup.dispatches).toEqual([]);
  expect(setup.uploads).toEqual([]);
  expect(setup.unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "missing-oauth-client", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  const setup = await preparePrivateMocks(page, context);
  await mockConditionalAccessReads(page);
  await page.goto(setup.url);
  for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2", "azure_app_registration_v2", "core_infra_v2"]) {
    await expect(page.locator(`#card-title-${id} .visually-hidden`)).toHaveText("Complete", { timeout: 120_000 });
  }
  const card = page.locator("#card-private_zeninstaller_v2");
  await expandCard(card);
  const frontend = card.locator("#card-private_zeninstaller_v2_frontend");
  await expect(frontend.getByRole("button", { name: "Build", exact: true })).toBeEnabled({ timeout: 120_000 });
  await expect(frontend.getByRole("button", { name: "Deploy", exact: true })).toBeDisabled();
  const siteBaseUrl = "https://zeninstallerpvtwebmocksu.z1.web.core.windows.net/core/";
  const siteUrl = `${siteBaseUrl}${new URL(page.url()).search}`;
  await expect(frontend.getByText(siteBaseUrl, { exact: true })).toBeVisible();
  await expect(frontend.getByRole("link", { name: "Zeninstaller Private site" })).toHaveAttribute("href", siteUrl);
  const viewport = getViewportName(testInfo);
  await expectSnapshot(page, card, testInfo, "start", viewport);
  await test.step("Build the private frontend", async () => {
    await frontend.getByRole("button", { name: "Build", exact: true }).click();
    await expect.poll(() => setup.dispatches).toContain("buildFrontend.yml");
    await expect(frontend.getByRole("button", { name: "Building...", exact: true })).toBeVisible();
    await page.clock.runFor(30_001);
    await expect(frontend.getByText(/^Latest build:/)).toContainText("abcdef0");
    await expect(frontend.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 60_000 });
    await expectSnapshot(page, card, testInfo, "built", viewport);
  });
  await test.step("Deploy and verify the site", async () => {
    await frontend.getByRole("button", { name: "Deploy", exact: true }).click();
    await expect(frontend.getByText("The site is serving the latest build.", { exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(frontend.getByRole("link", { name: "Zeninstaller Private site" })).toHaveAttribute("href", siteUrl);
    expect(setup.uploads).toEqual(["<html>Mock private installer</html>"]);
    expect(setup.unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "end", viewport);
  });
}

async function mockConditionalAccessReads(page: Page) {
  await page.route(/^https:\/\/graph\.microsoft\.com\/v1\.0\/(?:identity\/conditionalAccess\/policies|devices)(?:\?.*)?$/, (route) =>
    route.request().method() === "GET" ? route.fulfill({ json: { value: [] } }) : route.fallback()
  );
}
