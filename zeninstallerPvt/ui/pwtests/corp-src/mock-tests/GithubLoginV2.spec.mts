/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/GithubLoginV2/GithubLoginV2.tsx
import { expect } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { GITHUB_API_URL } from "../../testInit";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { installGithubOAuthCallback, prepareGithubLoginMock } from "../util/mockTestHelperV2.mts";
import { expandGithubLoginCardV2 as expandGithubLoginCard } from "../util/cardHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath({ page, context }, testInfo);
});

// GitHub backend sign-in is off for now.
test.skip("Backend Github Log In", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const { unexpectedRequests } = await prepareGithubLoginMock(page, context);
  const { exchanges, authorizations } = await installGithubOAuthCallback(page);
  const card = await expandGithubLoginCard(page);
  await card.getByRole("button", { name: "Connect with Backend", exact: true }).click();
  const authenticatedCard = await expandGithubLoginCard(page);
  await expect(authenticatedCard.getByText(/Authenticated as mock-user/)).toBeVisible();
  await expect(authenticatedCard.getByText(/PAT mode/)).toHaveCount(0);
  expect(exchanges).toHaveLength(1);
  expect(authorizations).toHaveLength(1);
  await authenticatedCard.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect.poll(() => exchanges.length).toBe(2);
  const refreshedCard = await expandGithubLoginCard(page);
  await expect(refreshedCard.getByText(/Authenticated as mock-user/)).toBeVisible();
  await refreshedCard.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.reload();
  const signedOutCard = await expandGithubLoginCard(page);
  await expect(signedOutCard.getByRole("button", { name: "Connect with Backend", exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("github_login_v2_access_token"))).toBeNull();
  expect(unexpectedRequests).toEqual([]);
  await expectSnapshot(page, card, testInfo, "oauth-signed-out", viewportName);
});

test("Expired stored PAT stays unauthenticated", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const { unexpectedRequests } = await prepareGithubLoginMock(page, context);
  await page.route(`${GITHUB_API_URL}/user`, (route) => {
    expect(route.request().headers().authorization).toBe("Bearer ghp_expired_mock");
    return route.fulfill({ status: 401, json: { message: "Expired" } });
  });
  await page.evaluate(() => sessionStorage.setItem("github_login_v2_auth", JSON.stringify({ mode: "direct", token: "ghp_expired_mock" })));
  await page.reload();
  const card = await expandGithubLoginCard(page);
  await expect(card.getByRole("button", { name: "Connect with PAT", exact: true })).toBeEnabled();
  await expect(card.getByText(/Authenticated as/i)).toHaveCount(0);
  expect(unexpectedRequests).toEqual([]);
  await expectSnapshot(page, card, testInfo, "expired-pat", viewportName);
});

test("Rejects an invalid PAT", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const { unexpectedRequests } = await prepareGithubLoginMock(page, context);
  const card = await expandGithubLoginCard(page);
  await card.getByRole("button", { name: "Direct (PAT)", exact: true }).click();
  const input = card.getByPlaceholder("ghp_… or github_pat_…");
  await expect(card.getByRole("button", { name: "Connect with PAT", exact: true })).toBeDisabled();
  await input.fill("not-a-valid-pat");
  await card.getByRole("button", { name: "Connect with PAT", exact: true }).click();
  await expect(card.getByText(/Must be a GitHub PAT/i)).toBeVisible();
  expect(unexpectedRequests).toEqual([]);
  await expectSnapshot(page, card, testInfo, "invalid-pat", viewportName);
});


async function runHappyPath({ page, context }: { page: import("@playwright/test").Page; context: import("@playwright/test").BrowserContext }, testInfo: import("@playwright/test").TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  const { unexpectedRequests } = await prepareGithubLoginMock(page, context);
  const card = await test.step("Expand unauthenticated card", async () => {
    const result = await expandGithubLoginCard(page);
    await expectSnapshot(page, result, testInfo, "start", viewportName);
    return result;
  });

  await test.step("Submit a trimmed PAT through the login form", async () => {
    await card.getByRole("button", { name: "Direct (PAT)", exact: true }).click();
    const input = card.getByPlaceholder("ghp_… or github_pat_…");
    await input.fill("  ghp_mock  ");
    await input.press("Enter");
    await expect(card.getByText(/Authenticated as mock-user/)).toBeVisible();
    await expect(card.getByText(/PAT mode/)).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("github_login_v2_auth") ?? "null")))
      .toEqual({ mode: "direct", token: "ghp_mock" });
    await expectSnapshot(page, card, testInfo, "connected-pat", viewportName);
  });
  await test.step("Restore the authenticated session on reload", async () => {
    await page.reload();
    const restoredCard = await expandGithubLoginCard(page);
    await expect(restoredCard.getByText(/Authenticated as mock-user/)).toBeVisible();
    await expectSnapshot(page, restoredCard, testInfo, "restored-pat", viewportName);
  });
  await test.step("Sign out and remain signed out after reload", async () => {
    await card.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(card.getByText(/Authenticated as/i)).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Connect with PAT", exact: true })).toBeDisabled();
    expect(await page.evaluate(() => sessionStorage.getItem("github_login_v2_auth"))).toBeNull();
    await page.reload();
    const signedOutCard = await expandGithubLoginCard(page);
    await expect(signedOutCard.getByText(/Authenticated as/i)).toHaveCount(0);
    await expect(signedOutCard.getByRole("button", { name: "Connect with PAT", exact: true })).toBeVisible();
    await expectSnapshot(page, signedOutCard, testInfo, "signed-out", viewportName);
  });
  expect(unexpectedRequests).toEqual([]);
}
