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

test("Keeps the access group fixed to PrivilegedAccounts", async ({ page, context }, testInfo) => {
  const { card, setup } = await prepare(page, context);
  expect(setup.github.variables.TF_VAR_PAW_GROUP).toBe("PrivilegedAccounts");
  await expect(card.getByRole("textbox", { name: "Access group", exact: true })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled();
  expect(setup.dispatches).toEqual([]);
  expect(setup.unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "access-group-fixed", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  const { card, setup } = await prepare(page, context);
  const viewport = getViewportName(testInfo);
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 120_000 });
  await expectSnapshot(page, card, testInfo, "start", viewport);
  await test.step("Start the PAW deployment", async () => {
    await card.getByRole("button", { name: "Deploy", exact: true }).click();
    await expect.poll(() => setup.dispatches).toContain("deployPrivAvd.yml");
    await expect(card.getByRole("button", { name: "End terminal session" })).toBeVisible();
    await expectSnapshot(page, card, testInfo, "started", viewport, { mask: [card.locator(".xterm").locator("../..")] });
  });
  await test.step("Read the PAW deployment result", async () => {
    await page.clock.runFor(60_001);
    await expect(page.locator("#card-title-paw_deploy_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 60_000 });
    await expect(card.getByText("Last Deploy", { exact: true })).toBeVisible();
    expect(setup.dispatches).toEqual(["deployPrivAvd.yml"]);
    expect(setup.unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "end", viewport, { mask: [card.locator(".xterm").locator("../..")] });
  });
}

async function prepare(page: Page, context: BrowserContext) {
  const setup = await preparePrivateMocks(page, context);
  await page.route(/^https:\/\/graph\.microsoft\.com\/v1\.0\/(?:identity\/conditionalAccess\/policies|devices)(?:\?.*)?$/, (route) =>
    route.request().method() === "GET" ? route.fulfill({ json: { value: [] } }) : route.fallback()
  );
  let session = "";
  await page.route(/\/terminal\/(?:register|negotiate|session\/[^/?]+)(?:\?.*)?$/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "POST" && url.pathname.endsWith("/terminal/register")) {
      session = request.postDataJSON().sessionId;
      return route.fulfill({ json: {} });
    }
    if (request.method() === "POST" && url.pathname.endsWith("/terminal/negotiate")) {
      expect(url.searchParams.get("session")).toBe(session);
      return route.fulfill({ json: { url: "wss://mock.webpubsub.azure.com/client/hubs/terminal" } });
    }
    if (request.method() === "DELETE" && url.pathname.endsWith(`/terminal/session/${session}`)) return route.fulfill({ status: 204 });
    setup.unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });
  await page.routeWebSocket("wss://mock.webpubsub.azure.com/**", (socket) => {
    socket.onMessage((message) => {
      if ((JSON.parse(String(message)) as { type: string }).type === "joinGroup") socket.send(JSON.stringify({ type: "ack", success: true }));
    });
    socket.send(JSON.stringify({ type: "system", event: "connected" }));
  });
  await page.goto(setup.url);
  for (const id of [
    "github_login_v2",
    "repo_v2",
    "azure_login_v2",
    "azure_subscription_v2",
    "azure_app_registration_v2",
    "core_infra_v2",
    "avd_gallery_v2",
    "paw_image_v2",
  ]) {
    await expect(page.locator(`#card-title-${id} svg[data-testid='CheckCircleIcon']`)).toBeVisible({ timeout: 120_000 });
  }
  const card = page.locator("#card-paw_deploy_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Deploy", exact: true })).toBeEnabled({ timeout: 120_000 });
  return { card, setup };
}
