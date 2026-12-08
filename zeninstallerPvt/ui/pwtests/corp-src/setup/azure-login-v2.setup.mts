/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, test as setup } from "@playwright/test";
import fs from "fs";
import { CORP_URL } from "../../testInit";
import { authDir, azureV2SessionStorageFile, azureV2StorageStateFile, saveAzureV2SessionStorage } from "../util/setupHelperV2.mts";
import { expandAzureLoginCardV2, waitForConfirmedAzureTenantV2 } from "../util/cardHelperV2.mts";

setup("Manual setup for corp Azure V2 auth tests", async ({ page, context }) => {
  setup.setTimeout(600_000);
  fs.mkdirSync(authDir, { recursive: true });
  await page.goto(CORP_URL);
  const azureCard = await expandAzureLoginCardV2(page);
  const signInButton = azureCard.getByRole("button", { name: "Sign in with Azure", exact: true });
  await expect(signInButton).toBeVisible();
  console.log("Sign in with your Azure account in the test browser.");
  await signInButton.click();
  await expect(page.locator("#card-azure_login_v2").getByText(/Signed in as/i)).toBeAttached({ timeout: 180_000 });
  const authenticatedAzureCard = await expandAzureLoginCardV2(page);
  await expect(authenticatedAzureCard.getByText(/Signed in as/i)).toBeVisible({ timeout: 120_000 });
  console.log("Select the Azure tenant in the test browser. If prompted, enter its ID and confirm it, then complete any consent prompts.");
  const selectedTenant = await waitForConfirmedAzureTenantV2(page);
  await page.evaluate((tenantId) => sessionStorage.setItem("zeninstaller_arm_tenant_v2", tenantId), selectedTenant);
  await page.context().storageState({ path: azureV2StorageStateFile });
  await saveAzureV2SessionStorage(context);
  console.log(`Saved Azure V2 tenant and auth storage state: ${azureV2StorageStateFile}`);
  console.log(`Saved Azure V2 auth session storage: ${azureV2SessionStorageFile}`);
});
