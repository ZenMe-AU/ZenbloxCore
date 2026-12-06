/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, test as setup } from "@playwright/test";
import fs from "fs";
import { CORP_URL } from "../../testInit";
import {
  authDir,
  corpGithubAuthStateExistsV2,
  githubV2SessionStorageFile,
  githubV2StorageStateFile,
  saveGithubV2SessionStorage,
} from "../util/setupHelperV2.mts";
import { expandGithubLoginCardV2 } from "../util/cardHelperV2.mts";

setup("Manual GitHub V2 OAuth login for corp auth tests", async ({ page, context }) => {
  fs.mkdirSync(authDir, { recursive: true });

  if (corpGithubAuthStateExistsV2("backend")) {
    console.log("GitHub V2 storage state already exists. Skipping manual setup.");
    console.log(`Saved storage state: ${githubV2StorageStateFile}`);
    console.log(`Session storage: ${githubV2SessionStorageFile}`);
    return;
  }

  await page.goto(CORP_URL);
  const githubCard = await expandGithubLoginCardV2(page);
  const loginButton = githubCard.getByRole("button", { name: "Connect with Backend", exact: true });
  await expect(loginButton).toBeVisible();
  const corpUrl = new URL(CORP_URL);
  await loginButton.click({ noWaitAfter: true });
  await page.waitForURL((url) => url.origin !== corpUrl.origin || url.pathname !== corpUrl.pathname, { timeout: 120_000 });
  await page.waitForURL((url) => url.origin === corpUrl.origin && url.pathname.replace(/\/$/, "") === corpUrl.pathname.replace(/\/$/, ""), {
    timeout: 120_000,
  });

  const authenticatedCard = await expandGithubLoginCardV2(page);
  await expect(authenticatedCard.getByText(/Authenticated as/i)).toBeVisible();
  await page.context().storageState({ path: githubV2StorageStateFile });
  await saveGithubV2SessionStorage(context);
  console.log(`Saved GitHub V2 storage state: ${githubV2StorageStateFile}`);
  console.log(`Saved GitHub V2 session state: ${githubV2SessionStorageFile}`);
});
