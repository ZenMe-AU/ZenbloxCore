/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/AzureLoginV2/AzureLoginV2.tsx
import { expect, type Locator, type Page } from "@playwright/test";
import { getContrastRatio } from "@mui/material/styles";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { installMockAzure, mockSecondTenantId, mockTenantId } from "../util/mockTestHelperV2.mts";
import { CORP_URL } from "../../testInit";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { expandAzureLoginCardV2 as expandAzureLoginCard, expandAzureSubscriptionCardV2, waitForConfirmedAzureTenantV2 } from "../util/cardHelperV2.mts";

const mockTenants = [
  { tenantId: mockTenantId, displayName: "Mock tenant" },
  { tenantId: mockSecondTenantId, displayName: "Mock second tenant" },
];

test("Happy path", async ({ page }, testInfo) => {
  await runHappyPath({ page }, testInfo);
});

test("An empty tenant list permits manual tenant confirmation", async ({ page }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  await installMockAzureLoginV2(page, []);
  await page.goto(CORP_URL);
  const card = await expandAzureLoginCard(page);
  await signInMockAzureLoginV2(page, card);
  await expect(card.getByText(/Signed in as/i)).toBeVisible();
  await expect(card.getByText("Loading tenants...", { exact: true })).toBeHidden();
  const tenantIdInput = card.getByRole("textbox", { name: "Tenant", exact: true });
  await expect(tenantIdInput).toBeVisible();
  const confirmButton = card.getByRole("button", { name: "Confirm tenant" });
  await expect(confirmButton).toBeDisabled();
  await tenantIdInput.fill(mockTenantId);
  await expect(confirmButton).toBeEnabled();
  await expectSnapshot(page, card, testInfo, "manual-tenant-ready", viewportName);
  const confirmedTenant = waitForConfirmedAzureTenantV2(page);
  expect(await Promise.race([confirmedTenant.then(() => false), page.waitForTimeout(300).then(() => true)])).toBe(true);
  await confirmButton.click();
  expect(await confirmedTenant).toBe(mockTenantId);
});

test("Restores the selected tenant from the URL", async ({ page }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  await installMockAzureLoginV2(page);
  const url = new URL(CORP_URL);
  url.searchParams.set("tenant", mockTenantId);
  await page.goto(url.toString());
  const card = await expandAzureLoginCard(page);
  await signInMockAzureLoginV2(page, card);
  const username = card.getByText(/Signed in as/i).locator('[data-sensitive="true"]');
  await expect(username).toBeVisible();
  await expect(username).toContainText(/\S/);
  await expect(card.getByRole("combobox", { name: "Tenant" })).toContainText("Mock tenant");
  const tenantId = await waitForConfirmedAzureTenantV2(page);
  expect(tenantId).toBe(mockTenantId);
  await card.getByRole("combobox", { name: "Tenant" }).click();
  await page.getByRole("option").filter({ hasText: tenantId }).click();
  expect(await waitForConfirmedAzureTenantV2(page)).toBe(tenantId);
  const subscriptionCard = await expandAzureSubscriptionCardV2(page);
  await expect(subscriptionCard.getByText(/The following prerequisites are incomplete/)).toBeVisible();
  await expect(subscriptionCard.getByRole("button", { name: "Azure login 2 (azure_login_v2)", exact: true })).toHaveCount(0);
  await expectSnapshot(page, card, testInfo, "tenant-restored", viewportName);
});

test("Signs out current user", async ({ page }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  await installMockAzureLoginV2(page);
  await page.goto(CORP_URL);
  const card = await expandAzureLoginCard(page);
  await signInMockAzureLoginV2(page, card);
  await expect(card.getByText(/Signed in as/i)).toBeVisible();
  await card.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(card.getByText(/Signed in as/i)).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Sign in with Azure", exact: true })).toBeVisible();
  await expectSnapshot(page, card, testInfo, "signed-out", viewportName);
  await page.reload();
  await expandAzureLoginCard(page);
  await expect(card.getByText(/Signed in as/i)).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Sign in with Azure", exact: true })).toBeVisible();
});

test("Happy path: continues without consent with readable secondary text", async ({ page }) => {
  await installMockAzureLoginV2(page, mockTenants, true);
  await page.goto(CORP_URL);
  const card = await expandAzureLoginCard(page);
  await signInMockAzureLoginV2(page, card);
  await card.getByRole("combobox", { name: "Tenant" }).click();
  await page.getByRole("option", { name: /Mock tenant/ }).click();
  const continueButton = card.getByRole("button", { name: "Continue without consent", exact: true });
  await expect(continueButton).toBeVisible();
  await expect(continueButton).toHaveClass(/MuiButton-outlined/);
  await expect(continueButton).toHaveClass(/MuiButton-colorSecondary/);
  const colours = await continueButton.evaluate((button) => {
    let surface: Element | null = button;
    let background = "transparent";
    while (surface) {
      background = getComputedStyle(surface).backgroundColor;
      if (background !== "transparent" && background !== "rgba(0, 0, 0, 0)") break;
      surface = surface.parentElement;
    }
    return { foreground: getComputedStyle(button).color, background };
  });
  expect(getContrastRatio(colours.foreground, colours.background)).toBeGreaterThanOrEqual(4.5);
  await expect(card.locator(".visually-hidden").first()).not.toHaveText("Complete");
  await continueButton.click();
  await expect(card.locator(".visually-hidden").first()).toHaveText("Complete");
  await expect(card.getByText("Continuing without consent. Other cards will check their own required permissions.", { exact: true })).toBeVisible();
  await expect(card.getByText("✓ Consent granted", { exact: true })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Grant consent", exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("zeninstaller_consent_redirect_v2"))).toBeNull();
  const subscriptionCard = await expandAzureSubscriptionCardV2(page);
  await expect(subscriptionCard.getByRole("button", { name: /Azure login.*azure_login_v2/i })).toHaveCount(0);
});

test("Happy path: continuation stays visible as a success toggle", async ({ page }) => {
  await installMockAzureLoginV2(page, mockTenants, true);
  await page.goto(CORP_URL);
  const card = await expandAzureLoginCard(page);
  await signInMockAzureLoginV2(page, card);
  await card.getByRole("combobox", { name: "Tenant" }).click();
  await page.getByRole("option", { name: /Mock tenant/ }).click();
  const toggle = card.getByRole("button", { name: "Continue without consent", exact: true });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(toggle).toHaveClass(/MuiButton-colorSecondary/);
  await toggle.click();
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveClass(/MuiButton-colorSuccess/);
  await expect(toggle).toHaveClass(/MuiButton-outlined/);
  await expect(card.locator(".visually-hidden").first()).toHaveText("Complete");
  await expect(card.getByText("✓ Consent granted", { exact: true })).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(toggle).toHaveClass(/MuiButton-colorSecondary/);
  await expect(card.locator(".visually-hidden").first()).not.toHaveText("Complete");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(card.locator(".visually-hidden").first()).toHaveText("Complete");
});

async function runHappyPath({ page }: { page: import("@playwright/test").Page }, testInfo: import("@playwright/test").TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  await installMockAzureLoginV2(page);
  const card = await test.step("Expand unauthenticated Azure login card", async () => {
    await page.goto(CORP_URL);
    const result = await expandAzureLoginCard(page);
    const accountGuide = result.getByRole("link", { name: /How to create a free Azure account/ });
    await expect(accountGuide).toHaveCSS("font-size", "16px");
    await expect(accountGuide).toHaveCSS("text-decoration-line", "none");
    await expectSnapshot(page, result, testInfo, "start", viewportName);
    return result;
  });

  await test.step("Signs in and selects the mocked tenant", async () => {
    await signInMockAzureLoginV2(page, card);
    await expect(card.getByText(/Signed in as/i)).toBeVisible();
    await expect(card.getByText("mock-user@example.com", { exact: true })).toBeVisible();
    await expect(card.getByText("Loading tenants...", { exact: true })).toBeHidden();
    const tenantSelect = card.getByRole("combobox", { name: "Tenant" });
    await expect(card.getByRole("combobox", { name: /^Tenant\b/ })).toBeVisible();
    const tenantHelp = card.getByRole("link", { name: "Find your Tenant ID in Microsoft Entra (opens in new tab)", exact: true });
    await expect(tenantHelp).toHaveAttribute("href", "https://portal.azure.com/#view/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/~/Overview");
    await expect(tenantHelp).toHaveAttribute("target", "_blank");
    const confirmedTenant = waitForConfirmedAzureTenantV2(page);
    await tenantSelect.click();
    await page.getByRole("option", { name: /Mock tenant/ }).click();
    await expect(tenantSelect).toContainText("Mock tenant");
    await expect(card.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: "Sign in with Azure", exact: true })).toHaveCount(0);
    expect(await confirmedTenant).toBe(mockTenantId);
    await expectSnapshot(page, card, testInfo, "end", viewportName);
  });
}

async function installMockAzureLoginV2(page: Page, tenants = mockTenants, missingConsent = false) {
  await installMockAzure(page, { tenants });
  await page.route(/\/corp-src\/auth\/msal\.ts(?:\?.*)?$/, (route) => route.fulfill({
    contentType: "application/javascript",
    body: `
      export const MSA_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";
      export const PINNED_TENANT_ID = undefined;
      export const LOGIN_AUTHORITY = "https://login.microsoftonline.com/common";
      export const cleanTenantId = tenant => tenant?.trim().toLowerCase();
      export const isSessionExpired = () => false;
      export const reportSessionExpired = () => {};
      export const sessionExpiry = { subscribe: () => () => {}, getSnapshot: () => null };
      export const renewSession = async () => {};
      export const getToken = async (_account, scopes = []) => {
        if (${missingConsent} && scopes.some(scope => !scope.includes("management.azure.com"))) throw new Error("Mock consent unavailable");
        return "mock-token";
      };
      export const hasScopeConsent = async () => true;
      export const ensureScopeConsent = async () => false;
      export const setActiveAzureIdentity = () => {};
      const signedInKey = "pwtests-mock-azure-login-v2";
      const signedIn = () => Boolean(sessionStorage.getItem(signedInKey));
      const tenantIds = ${JSON.stringify(tenants.map(({ tenantId }) => tenantId))};
      const account = { homeAccountId: "mock-home", environment: "login.microsoftonline.com",
        tenantId: ${JSON.stringify(mockTenantId)}, localAccountId: "mock-user", username: "mock-user@example.com",
        name: "Mock Azure User", tenantProfiles: new Map(tenantIds.map(id => [id, {}])) };
      export const getMsal = async () => ({ handleRedirectPromise: async () => null,
        getAllAccounts: () => signedIn() ? [account] : [],
        acquireTokenSilent: async ({ account: selectedAccount } = {}) => ({ account: selectedAccount ?? account, accessToken: "mock-token" }),
        loginRedirect: async () => { sessionStorage.setItem(signedInKey, "true"); },
        acquireTokenRedirect: async () => ({}),
        clearCache: async () => { sessionStorage.removeItem(signedInKey); } });
      export const getMsToken = async () => signedIn() ? "mock-token" : null;
      export const requireMsToken = async () => {
        const token = await getMsToken();
        if (!token) throw new Error("No mocked Azure account is signed in");
        return token;
      };
    `,
  }));
}

async function signInMockAzureLoginV2(page: Page, card: Locator) {
  await card.getByRole("button", { name: "Sign in with Azure", exact: true }).click();
  await page.reload();
  await expandAzureLoginCard(page);
  await expect(card.getByText(/Signed in as/i)).toBeVisible();
}
