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

test("A role ARN for another account does not complete the stack", async ({ page, context }, testInfo) => {
  const { unexpected } = await prepareInstallerCards(page, context, {
    awsReady: true,
    roleArn: "arn:aws:iam::999999999999:role/zeninstaller-github",
  });
  await expect(page.locator("#card-title-aws_sso_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 60_000 });
  const card = page.locator("#card-aws_sso_stack_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Regenerate the template" })).toBeVisible({ timeout: 60_000 });
  await expect(card.getByRole("alert", { name: /That is not the GitHubRoleArn output/ })).toBeAttached();
  await expect(page.locator("#card-title-aws_sso_stack_v2 svg[data-testid='CheckCircleIcon']")).not.toBeVisible();
  expect(unexpected).toEqual([]);
  await expectSnapshot(page, card, testInfo, "wrong-account-role", getViewportName(testInfo));
});

async function runHappyPath(page: Page, context: BrowserContext, testInfo: TestInfo) {
  test.setTimeout(180_000);
  const { github, writes, unexpected } = await prepareInstallerCards(page, context, { awsReady: true });
  await expect(page.locator("#card-title-aws_sso_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 60_000 });
  const card = page.locator("#card-aws_sso_stack_v2");
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Regenerate the template" })).toBeVisible({ timeout: 60_000 });
  await expect(card.getByRole("textbox", { name: "AWS_ROLE_ARN" })).toBeVisible();
  const viewport = getViewportName(testInfo);
  await expectSnapshot(page, card, testInfo, "start", viewport);

  await test.step("Review the generated template", async () => {
    await expect(card.locator("pre")).toContainText("AWS::IAM::SAMLProvider");
    await expect(card.getByRole("link", { name: "Download the template" })).toHaveAttribute("download", /\.yaml$/);
    await card.getByRole("button", { name: "Regenerate the template" }).click();
    await expect(card.locator("pre")).toContainText("AWS::IAM::SAMLProvider");
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "template", viewport);
  });
  await test.step("Save the stack output", async () => {
    const arn = "arn:aws:iam::123456789012:role/zeninstaller-github";
    await card.getByRole("textbox", { name: "AWS_ROLE_ARN" }).fill(arn);
    await card.getByRole("button", { name: "Save 1 variable" }).click();
    await expect.poll(() => github.variables.AWS_ROLE_ARN).toBe(arn);
    await expect(page.locator("#card-title-aws_sso_stack_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible();
    expect(writes.some((write) => JSON.stringify(write.body).includes(arn))).toBe(true);
    expect(unexpected).toEqual([]);
    await expectSnapshot(page, card, testInfo, "end", viewport);
  });
}
