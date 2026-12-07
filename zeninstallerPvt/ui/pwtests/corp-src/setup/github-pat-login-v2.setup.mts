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

const pat = process.env.GITHUB_TOKEN;
setup("Automatic GitHub V2 PAT login for corp auth tests", async ({ page, context }) => {
  fs.mkdirSync(authDir, { recursive: true });

  if (corpGithubAuthStateExistsV2("direct")) {
    console.log("GitHub V2 PAT auth storage state already exists. Skipping PAT setup.");
    console.log(`Storage state: ${githubV2StorageStateFile}`);
    console.log(`Session storage: ${githubV2SessionStorageFile}`);
    return;
  }

  if (!pat) {
    throw new Error("Set GITHUB_TOKEN in the environment, the repository-root .env, zeninstallerPvt/ui/.env, or zeninstallerPvt/ui/pwtests/.env.");
  }

  await page.goto(CORP_URL);
  const githubCard = await expandGithubLoginCardV2(page);
  await githubCard.getByRole("button", { name: "Direct (PAT)", exact: true }).click();
  const patInput = githubCard.getByPlaceholder("ghp_… or github_pat_…");
  await expect(patInput).toBeVisible();
  await patInput.fill(pat);
  await githubCard.getByRole("button", { name: "Connect with PAT", exact: true }).click();
  await expect(githubCard.getByText(/Authenticated as/i)).toBeVisible({ timeout: 30_000 });

  await page.context().storageState({ path: githubV2StorageStateFile });
  await saveGithubV2SessionStorage(context);
  console.log(`Saved GitHub V2 PAT storage state: ${githubV2StorageStateFile}`);
  console.log(`Saved GitHub V2 PAT session state: ${githubV2SessionStorageFile}`);
});
