/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/AvdGalleryV2/AvdGalleryV2.tsx
import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { AZURE_MANAGEMENT_URL, MICROSOFT_GRAPH_URL } from "../../testInit";
import { expandCard } from "../util/cardHelperV2.mts";
import { prepareInstallerCards } from "./InstallerCardsV2.mock.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath(page, context, testInfo);
});

test("Suggests a supported location for the user's country", async ({ page, context }, testInfo) => {
  test.setTimeout(180_000);
  const { github, dispatches, unexpected } = await prepareInstallerCards(page, context);
  delete github.variables.TF_VAR_PAW_LOCATION;
  await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/v1.0/me" && url.searchParams.get("$select") === "usageLocation") {
      return route.fulfill({ json: { usageLocation: "JP" } });
    }
    return route.fallback();
  });
  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.toLowerCase();
    if (path.endsWith("/locations")) {
      return route.fulfill({ json: { value: [
        { name: "australiaeast", displayName: "Australia East", metadata: { regionType: "Physical" } },
        { name: "japaneast", displayName: "Japan East", metadata: { regionType: "Physical" } },
      ] } });
    }
    if (path.endsWith("/providers/microsoft.desktopvirtualization")) {
      return route.fulfill({ json: { resourceTypes: [{ resourceType: "hostPools", locations: ["Japan East"] }] } });
    }
    return route.fallback();
  });
  await page.reload();
  await expect(page.locator("#card-title-core_infra_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
  const card = page.locator("#card-avd_gallery_v2");
  await expandCard(card);
  const location = card.locator("#variable-TF_VAR_PAW_LOCATION");
  await expect(location).toHaveValue("Japan East");
  await location.click();
  await expect(page.getByRole("option", { name: /Japan East/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /Australia East/ })).toHaveCount(0);
  await location.press("Escape");
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeDisabled();
  expect(github.variables.TF_VAR_PAW_LOCATION).toBeUndefined();
  await card.getByRole("button", { name: "Save 1 variable", exact: true }).click();
  await expect.poll(() => github.variables.TF_VAR_PAW_LOCATION).toBe("japaneast");
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled();
  expect(dispatches).toEqual([]);
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "suggested-location-saved", getViewportName(testInfo));
});

test("An empty location blocks deployment", async ({ page, context }, testInfo) => {
  test.setTimeout(180_000);
  const { dispatches, github, unexpected } = await prepareInstallerCards(page, context, { emptyLocations: true });
  await expect(page.locator("#card-title-core_infra_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
  const card = page.locator("#card-avd_gallery_v2");
  await expandCard(card);
  await card.getByRole("button", { name: "Prerequisites" }).click();
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 60_000 });
  const location = card.locator("#variable-TF_VAR_PAW_LOCATION");
  await expect(location).toHaveValue("australiaeast");
  await location.fill("");
  await expect(location).toHaveValue("");
  await card.getByRole("button", { name: "Save 1 variable" }).click();
  await expect.poll(() => github.variables.TF_VAR_PAW_LOCATION).toBeUndefined();
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeDisabled();
  expect(dispatches).toEqual([]);
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "empty-location", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  test.setTimeout(180_000);
  const { dispatches, unexpected } = await prepareInstallerCards(page, context);
  await expect(page.locator("#card-title-core_infra_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
  const card = page.locator("#card-avd_gallery_v2");
  await expandCard(card);
  await expect(card.getByRole("row").filter({ hasText: "Compute gallery" })).toContainText("paw_gallery");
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
    await expect(page.locator("#card-title-avd_gallery_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
    await expect(reloaded.getByText("Last Deploy", { exact: true })).toBeVisible();
    await expect(reloaded.getByRole("button", { name: "Re-deploy", exact: true })).toBeEnabled();
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, reloaded, testInfo, "end", viewport);
  });
}
