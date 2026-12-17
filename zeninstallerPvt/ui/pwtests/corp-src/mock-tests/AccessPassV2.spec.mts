/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { CORP_URL, MICROSOFT_GRAPH_URL } from "../../testInit";
import { expandCard } from "../util/cardHelperV2.mts";
import { installMockAzure, installRelayNetworkGuard, mockTenantId } from "../util/mockTestHelperV2.mts";

const user = { id: "mock-managed-user", displayName: "Mock Managed User", userPrincipalName: "managed@example.test" };
const manager = { id: "mock-manager", displayName: "Mock Manager", userPrincipalName: "manager@example.test" };
const privilegedGroupId = "mock-privileged-group";

test("Happy path", async ({ page, context }, testInfo) => {
  const { card, viewportName, writes, unexpectedRequests } = await prepare(page, context, testInfo);

  await test.step("Confirm the managed user's identity", async () => {
    const row = card.getByRole("row").filter({ hasText: user.displayName });
    await expect(card.getByRole("row").filter({ hasText: manager.displayName })).toBeVisible();
    await expect(row.getByRole("button", { name: "Access Pass", exact: true })).toBeEnabled();
    await row.getByRole("button", { name: "Access Pass", exact: true }).click();
    const confirm = card.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID.", exact: true });
    await expect(confirm).toBeVisible();
    await expect(card.getByRole("button", { name: "Create Access Pass", exact: true }).last()).toBeDisabled();
    await confirm.check();
    await expect(card.getByRole("button", { name: "Create Access Pass", exact: true }).last()).toBeEnabled();
    await expectSnapshot(page, card, testInfo, "identity-confirmed", viewportName);
  });

  await test.step("Create the mocked access pass while verified membership keeps the card complete", async () => {
    await card.getByRole("button", { name: "Create Access Pass", exact: true }).last().click();
    await expect(card.getByText("New Temporary Access Pass:", { exact: true })).toBeVisible();
    await expect(card.getByText("Create Temporary Access Pass", { exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: /Mark Card/ })).toHaveCount(0);
    await expect(card.getByText("Card marked as complete because you are logged in with an internal privileged user account.", { exact: true })).toBeVisible();
    expect(writes).toEqual(["PATCH /v1.0/users/mock-managed-user", "POST /v1.0/users/mock-managed-user/authentication/temporaryAccessPassMethods"]);
    expect(unexpectedRequests).toEqual([]);
    await expectSnapshot(page, card, testInfo, "pass-delivered", viewportName);
  });
  await expectSnapshot(page, card, testInfo, "end", viewportName);
});

test("Requires photo-ID confirmation before creating a pass", async ({ page, context }, testInfo) => {
  const { card, viewportName, writes } = await prepare(page, context, testInfo, false);
  const row = card.getByRole("row").filter({ hasText: user.displayName });
  await row.getByRole("button", { name: "Access Pass", exact: true }).click();
  await expect(card.getByRole("button", { name: "Create Access Pass", exact: true }).last()).toBeDisabled();
  await card.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(card.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID.", exact: true })).toHaveCount(0);
  const createPass = row.getByRole("button", { name: "Access Pass", exact: true });
  await expect(createPass).toBeEnabled();
  await createPass.scrollIntoViewIfNeeded();
  expect(writes).toEqual([]);
  await expectSnapshot(page, card, testInfo, "photo-id-not-confirmed", viewportName);
});

test("Keeps access-pass controls locked without Azure login", async ({ page, context }, testInfo) => {
  const { card, viewportName } = await prepare(page, context, testInfo, false, false);
  await expect(page.locator("#card-title-azure_login_v2 svg[data-testid='RadioButtonUncheckedIcon']")).toBeVisible();
  await expect(card.getByRole("button", { name: "Access Pass", exact: true })).toHaveCount(0);
  await expect(card.getByText(/The following prerequisites are incomplete/i)).toBeVisible();
  await expectSnapshot(page, card, testInfo, "azure-login-required", viewportName);
});

test("Keeps the card complete while reset prerequisites fail", async ({ page, context }, testInfo) => {
  const { card, writes, unexpectedRequests } = await prepare(page, context, testInfo, false, true, false);
  const warning = card.locator('[data-issue="role"]');
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("Your account cannot read the authentication-methods policy.");
  await expect(card.locator("#access-pass-v2-prerequisites")).toContainText("Activate an eligible Entra role");
  await expect(card.locator("#card-title-access_pass_v2")).not.toContainText("Your account cannot read");
  await expect(card.locator("#access-pass-v2-results")).not.toContainText("Your account cannot read");
  for (const target of [user, manager]) {
    await expect(card.getByRole("row").filter({ hasText: target.displayName }).getByRole("button", { name: "Access Pass", exact: true })).toBeDisabled();
  }
  await expect(card.locator("h3 svg[data-testid='CheckCircleIcon']")).toBeVisible();
  await expect(card.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
  expect(writes).toEqual([]);
  expect(unexpectedRequests).toEqual([]);
});

async function prepare(page: Page, context: BrowserContext, testInfo: TestInfo, snapshotStart = true, authenticated = true, policyAccess = true) {
  const viewportName = getViewportName(testInfo);
  const unexpectedRequests = await installRelayNetworkGuard(context);
  await installMockAzure(page);
  await installMockAzureSession(context, authenticated);
  const writes: string[] = [];
  await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (request.method() === "GET" && path === "/v1.0/groups" && url.searchParams.get("$filter")?.includes("PrivilegedAccounts")) {
      return route.fulfill({ json: { value: [{ id: privilegedGroupId, displayName: "PrivilegedAccounts" }] } });
    }
    if (request.method() === "POST" && path === "/v1.0/me/checkMemberGroups") {
      return route.fulfill({ json: { value: [privilegedGroupId] } });
    }
    if (request.method() === "GET" && path === "/v1.0/users") {
      return route.fulfill({ json: { value: [user, manager] } });
    }
    if (path === "/v1.0/me" && url.searchParams.get("$select") === "userType,userPrincipalName") {
      return route.fulfill({ json: { userType: "Member", userPrincipalName: "operator@example.test" } });
    }
    if (path === "/v1.0/policies/authenticationMethodsPolicy/authenticationMethodConfigurations/TemporaryAccessPass") {
      if (!policyAccess) return route.fulfill({ status: 403, json: { error: { code: "Authorization_RequestDenied", message: "Insufficient privileges to read the authentication methods policy." } } });
      return route.fulfill({ json: { state: "enabled" } });
    }
    if (path === `/v1.0/users/${user.id}/authentication/methods`) {
      return route.fulfill({ json: { value: [] } });
    }
    if (request.method() === "PATCH" && path === `/v1.0/users/${user.id}`) {
      writes.push(`PATCH ${path}`);
      return route.fulfill({ status: 204 });
    }
    if (request.method() === "POST" && path === `/v1.0/users/${user.id}/authentication/temporaryAccessPassMethods`) {
      writes.push(`POST ${path}`);
      return route.fulfill({ json: { id: "mock-tap-id", temporaryAccessPass: "mock-one-hour-pass" }, status: 201 });
    }
    return route.fallback();
  });

  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({ tenant: mockTenantId }).toString();
  await page.goto(url.toString());
  const card = page.locator("#card-access_pass_v2");
  await expandCard(card);
  const azureLoginTitle = page.locator("#card-title-azure_login_v2");
  if (authenticated) {
    await expect(azureLoginTitle.locator("svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
    await expect(card.locator("h3 svg[data-testid='CheckCircleIcon']")).toBeVisible();
    const usersToggle = card.getByRole("button", { name: "User accounts", exact: true });
    await expect(usersToggle).toHaveAttribute("aria-expanded", "false");
    await usersToggle.click();
    await expect(usersToggle).toHaveAttribute("aria-expanded", "true");
    const userRow = card.getByRole("row").filter({ hasText: user.displayName });
    await expect(userRow).toBeVisible({ timeout: 120_000 });
    if (policyAccess) await expect(userRow.getByRole("button", { name: "Access Pass", exact: true })).toBeEnabled();
    else await expect(userRow.getByRole("button", { name: "Access Pass", exact: true })).toBeDisabled();
    await expect(card.locator("h3 svg[data-testid='CheckCircleIcon']")).toBeVisible();
    await expect(card.getByRole("button", { name: /Mark Card/ })).toHaveCount(0);
    await expect(card.locator("#access-pass-v2-photo-id-mock-managed-user")).toHaveCount(0);
  } else {
    await expect(azureLoginTitle.locator("svg[data-testid='RadioButtonUncheckedIcon']")).toBeVisible();
  }
  if (snapshotStart) await expectSnapshot(page, card, testInfo, "start", viewportName);
  return { card, viewportName, writes, unexpectedRequests };
}

async function installMockAzureSession(context: BrowserContext, authenticated: boolean) {
  await context.addInitScript((tenantId) => {
    sessionStorage.setItem("zeninstaller_arm_tenant_v2", tenantId);
  }, mockTenantId);
  await context.route("https://login.microsoftonline.com/**", (route) => route.abort());
  await context.route(/\/corp-src\/auth\/msal\.ts(?:\?.*)?$/, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
      export const MSA_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";
      export const PINNED_TENANT_ID = "${mockTenantId}";
      export const LOGIN_AUTHORITY = "https://login.microsoftonline.com/${mockTenantId}";
      export const cleanTenantId = tenant => tenant?.trim().toLowerCase();
      export const isSessionExpired = () => false;
      export const reportSessionExpired = () => {};
      export const sessionExpiry = { subscribe: () => () => {}, getSnapshot: () => null };
      export const renewSession = async () => {};
      export const hasScopeConsent = async () => true;
      const account = { homeAccountId: "mock-home", environment: "login.microsoftonline.com",
        tenantId: "${mockTenantId}", localAccountId: "mock-user", username: "operator@example.test",
        name: "Mock Operator", tenantProfiles: new Map([["${mockTenantId}", {}]]) };
      export const getMsal = async () => ({ handleRedirectPromise: async () => null,
        getAllAccounts: () => ${authenticated ? "[account]" : "[]"}, acquireTokenSilent: async () => ({ account, accessToken: "mock-token" }),
        loginRedirect: async () => { throw new Error("Unexpected authentication redirect in access-pass mock"); },
        acquireTokenRedirect: async () => { throw new Error("Unexpected authentication redirect in access-pass mock"); },
        clearCache: async () => {} });
      export const ensureScopeConsent = async () => false;
      export const getToken = async () => "mock-token";
      export const setActiveAzureIdentity = () => {};
      export const getMsToken = async () => "mock-token";
      export const requireMsToken = async () => "mock-token";
    `,
    })
  );
}
