/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Page } from "@playwright/test";
import { CORP_URL } from "../../testInit";
import { expandCard } from "./cardHelper.mts";

async function expandV2Card(page: Page, id: string) {
  const card = page.locator(`#card-${id}`);
  await expandCard(card);
  return card;
}

export const expandGithubLoginCardV2 = (page: Page) => expandV2Card(page, "github_login_v2");
export const expandRepoCardV2 = (page: Page) => expandV2Card(page, "repo_v2");
export const expandAzureLoginCardV2 = (page: Page) => expandV2Card(page, "azure_login_v2");
export const expandAzureSubscriptionCardV2 = (page: Page) => expandV2Card(page, "azure_subscription_v2");
export const expandAzureAppRegistrationCardV2 = (page: Page) => expandV2Card(page, "azure_app_registration_v2");
export const expandCoreInfraCardV2 = (page: Page) => expandV2Card(page, "core_infra_v2");

export async function waitForConfirmedAzureTenantV2(page: Page): Promise<string> {
  const expected = new URL(CORP_URL);
  const result = await page.waitForFunction(
    ({ origin, pathname }) => {
      const url = new URL(window.location.href);
      const status = document.querySelector("#card-azure_login_v2 .visually-hidden")?.textContent?.trim();
      const tenant = url.searchParams.get("tenant")?.trim();
      return url.origin === origin && url.pathname.replace(/\/$/, "") === pathname.replace(/\/$/, "") && status === "Complete" && tenant ? tenant : false;
    },
    { origin: expected.origin, pathname: expected.pathname },
    { timeout: 180_000 }
  );
  const tenant = await result.jsonValue();
  await result.dispose();
  if (!tenant) throw new Error("Azure V2 tenant confirmation did not return a tenant ID.");
  return tenant;
}
