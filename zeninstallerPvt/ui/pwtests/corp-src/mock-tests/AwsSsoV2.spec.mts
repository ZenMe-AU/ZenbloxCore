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

test("An invalid AWS account ID keeps setup disabled", async ({ page, context }, testInfo) => {
  const { unexpected } = await prepareInstallerCards(page, context, { awsAccountId: "123" });
  await expect(page.locator("#card-title-create_admin_users_v2 .visually-hidden")).toHaveText("Complete", { timeout: 60_000 });
  const card = page.locator("#card-aws_sso_v2");
  await expandCard(card);
  await expect(card.getByRole("textbox", { name: "AWS_ACCOUNT_ID" })).toHaveValue("123");
  await expect(card.getByText("Save your AWS account ID above first: the roles in the sign-in need it.")).toBeVisible();
  await expect(card.getByRole("button", { name: "Set up AWS sign-in" })).toBeDisabled();
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "invalid-account", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  test.setTimeout(180_000);
  const { github, writes, unexpected } = await prepareInstallerCards(page, context, { awsAccountId: "" });
  await expect(page.locator("#card-title-create_admin_users_v2 .visually-hidden")).toHaveText("Complete", { timeout: 60_000 });
  const card = page.locator("#card-aws_sso_v2");
  await expandCard(card);
  await expect(card.getByRole("textbox", { name: "AWS_ACCOUNT_ID" })).toHaveValue("");
  await expect(card.getByRole("button", { name: "Set up AWS sign-in" })).toBeDisabled();
  const viewport = getViewportName(testInfo);
  await expectSnapshot(page, card, testInfo, "start", viewport);

  await test.step("Save the AWS account", async () => {
    await card.getByRole("textbox", { name: "AWS_ACCOUNT_ID" }).fill("123456789012");
    await card.getByRole("button", { name: "Save 1 variable" }).click();
    await expect.poll(() => github.variables.AWS_ACCOUNT_ID).toBe("123456789012");
    await expect(card.getByRole("button", { name: "Set up AWS sign-in" })).toBeEnabled({ timeout: 60_000 });
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "account-saved", viewport);
  });

  await test.step("Configure the AWS enterprise app", async () => {
    await card.getByRole("button", { name: "Set up AWS sign-in" }).click();
    await expect(page.locator("#card-title-aws_sso_v2 .visually-hidden")).toHaveText("Complete", { timeout: 60_000 });
    await expect(card.getByText("Send the AWS roles in the SAML sign-in", { exact: true })).toBeVisible();
    expect(writes.filter((write) => write.path.endsWith("/appRoleAssignedTo"))).toHaveLength(2);
    const policy = writes.find((write) => write.path.endsWith("/claimsPolicy"));
    expect(JSON.stringify(policy?.body)).toContain("123456789012");
    expect(JSON.stringify(policy?.body)).toContain("oid:group-privileged");
    expect(JSON.stringify(policy?.body)).toContain("oid:group-approved");
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "end", viewport);
  });
}
