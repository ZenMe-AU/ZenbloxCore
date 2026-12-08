/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/archive/cards/GithubLogin/GithubLoginCard.tsx
import { expect } from "@playwright/test";
import { getViewportName, test } from "../../../../../../../../.playwright/viewportFixture.mjs";
import { GITHUB_API_URL } from "../../../../../../pwtests/testInit";
import { expectSnapshot } from "../../../../../../../../.playwright/testHelper.js";
import { installGithubOAuthCallback, prepareGithubLoginMock } from "../../../../../../pwtests/corp-src/util/mockTestHelper.mts";
import { expandGithubLoginCard } from "../../../../../../pwtests/corp-src/util/cardHelper.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath({ page, context }, testInfo);
});

test("Backend OAuth login and sign out", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const { unexpectedRequests } = await prepareGithubLoginMock(page, context);
  const { exchanges, authorizations } = await installGithubOAuthCallback(page);
  const card = await expandGithubLoginV2Card(page);

  const connectButton = card.getByRole("button", { name: "Connect with Backend", exact: true });
  await connectButton.focus();
  await connectButton.press("Enter");
  await expect.poll(() => authorizations.length).toBe(1);
  await expect.poll(() => exchanges.length).toBe(1);
  const authenticatedCard = await expandGithubLoginV2Card(page);
  await expect(authenticatedCard.getByText(/Authenticated as mock-user/)).toBeVisible();
  await expect(authenticatedCard.getByText(/PAT mode/)).toHaveCount(0);
  expect(exchanges).toHaveLength(1);
  expect(authorizations).toHaveLength(1);
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("github_login_v2_auth") ?? "null")))
    .toEqual({ mode: "backend" });
  expect(await page.evaluate(() => sessionStorage.getItem("github_login_v2_access_token"))).toBe("mock-oauth-token");

  await page.reload();
  const restoredCard = await expandGithubLoginV2Card(page);
  await expect(restoredCard.getByText(/Authenticated as mock-user/)).toBeVisible();
  expect(exchanges).toHaveLength(1);
  await restoredCard.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(restoredCard.getByText(/Authenticated as/i)).toHaveCount(0);
  await page.reload();
  await expect((await expandGithubLoginV2Card(page)).getByRole("button", { name: "Connect with Backend", exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("github_login_v2_auth"))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("github_login_v2_access_token"))).toBeNull();
  expect(unexpectedRequests).toEqual([]);
  await expectSnapshot(page, restoredCard, testInfo, "backend-signed-out", viewportName);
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
  const card = await expandGithubLoginV2Card(page);
  await expect(card.getByRole("button", { name: "Connect with PAT", exact: true })).toBeEnabled();
  await expect(card.getByText(/Authenticated as/i)).toHaveCount(0);
  expect(unexpectedRequests).toEqual([]);
  await expectSnapshot(page, card, testInfo, "expired-pat", viewportName);
});

test("Rejects an invalid PAT", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const { unexpectedRequests } = await prepareGithubLoginMock(page, context);
  const card = await expandGithubLoginV2Card(page);
  await card.getByRole("button", { name: "Direct (PAT)", exact: true }).click();
  const input = card.getByPlaceholder("ghp_… or github_pat_…");
  await expect(card.getByRole("button", { name: "Connect with PAT", exact: true })).toBeDisabled();
  await input.fill("not-a-valid-pat");
  await card.getByRole("button", { name: "Connect with PAT", exact: true }).click();
  await expect(card.getByText(/Must be a GitHub PAT/i)).toBeVisible();
  expect(unexpectedRequests).toEqual([]);
  await expectSnapshot(page, card, testInfo, "invalid-pat", viewportName);
});

async function runHappyPath({ page, context }: { page: Page; context: BrowserContext }, testInfo: TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  const { unexpectedRequests } = await prepareGithubLoginMock(page, context);
  const card = await test.step("Expand unauthenticated card", async () => {
    const result = await expandGithubLoginV2Card(page);
    await expectSnapshot(page, result, testInfo, "start", viewportName);
    return result;
  });

  await test.step("Connect with a trimmed PAT", async () => {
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

  await test.step("Restore the authenticated session after reload", async () => {
    await page.reload();
    const restoredCard = await expandGithubLoginV2Card(page);
    await expect(restoredCard.getByText(/Authenticated as mock-user/)).toBeVisible();
    await expectSnapshot(page, restoredCard, testInfo, "restored-pat", viewportName);
  });

  await test.step("Sign out and remain signed out after reload", async () => {
    await card.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(card.getByText(/Authenticated as/i)).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem("github_login_v2_auth"))).toBeNull();
    expect(await page.evaluate(() => sessionStorage.getItem("github_login_v2_access_token"))).toBeNull();
    await page.reload();
    const signedOutCard = await expandGithubLoginV2Card(page);
    await expect(signedOutCard.getByText(/Authenticated as/i)).toHaveCount(0);
    await expect(signedOutCard.getByRole("button", { name: "Connect with Backend", exact: true })).toBeVisible();
    await expectSnapshot(page, signedOutCard, testInfo, "signed-out", viewportName);
  });

  expect(unexpectedRequests).toEqual([]);
}

async function expandGithubLoginV2Card(page: Page) {
  const card = page.locator("#card-github_login_v2");
  await expandCard(card);
  await expect(card.getByText(/Connect your GitHub account so ZenInstaller can create the repository/)).toBeVisible();
  return card;
}
