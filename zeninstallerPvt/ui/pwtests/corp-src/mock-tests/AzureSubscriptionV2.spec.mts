/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/AzureSubscriptionV2/AzureSubscriptionV2.tsx
import { expect } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { CORP_URL } from "../../testInit";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import {
  installMockAzure,
  installMockGitHubV2,
  mockSecondSubscriptionId,
  mockSecondTenantId,
  mockSubscriptionId,
  mockTenantId,
  savedAzureVariables,
  type MockAzureState,
} from "../util/mockTestHelperV2.mts";
import {
  expandAzureLoginCardV2 as expandAzureLoginCard,
  expandAzureSubscriptionCardV2 as expandAzureSubscriptionCard,
  waitForConfirmedAzureTenantV2,
} from "../util/cardHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath({ page, context }, testInfo);
});

test("Modifying existing variables", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const result = await prepareMockAzureSubscription(page, context, `mock-modify-prefilled-${viewportName.toLowerCase()}`, {
    initialVariables: savedAzureVariables,
  });
  const savedSubscriptionId = await result.subscriptionVariableInput.inputValue();
  await result.subscriptionVariableInput.fill(`${savedSubscriptionId}-modified`);
  await expect(result.azureSubscriptionCard.getByRole("button", { name: "Save 1 variable" })).toBeEnabled();
  await expect(result.azureSubscriptionCard.getByText("overwrites", { exact: true })).toBeVisible();
  await result.azureSubscriptionCard.getByRole("button", { name: /^Revert .+ to saved value$/ }).click();
  await expect(result.subscriptionVariableInput).toHaveValue(savedSubscriptionId);
  await expect(result.saveButton).toBeDisabled();
  await expectSnapshot(page, result.azureSubscriptionCard, testInfo, "edge-case-variable-modified", viewportName);
  const savedTenantId = await result.tenantVariableInput.inputValue();
  await result.tenantVariableInput.fill("modified");
  await result.subscriptionVariableInput.fill("modified");
  await expect(result.azureSubscriptionCard.getByText("overwrites", { exact: true })).toHaveCount(2);
  for (const key of ["AZURE_TENANT_ID", "AZURE_SUBSCRIPTION_ID"]) {
    await result.azureSubscriptionCard
      .getByText(key, { exact: true })
      .locator("..")
      .locator("..")
      .getByRole("button", { name: /^Revert .+ to saved value$/ })
      .click();
  }
  await expect(result.tenantVariableInput).toHaveValue(savedTenantId);
  await expect(result.subscriptionVariableInput).toHaveValue(savedSubscriptionId);
  await expect(result.saveButton).toBeDisabled();
  await expectSnapshot(page, result.azureSubscriptionCard, testInfo, "edge-case-both-variables-modified", viewportName);
});

test("Removing existing variables", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const result = await prepareMockAzureSubscription(page, context, `mock-remove-all-${viewportName.toLowerCase()}`, {
    initialVariables: savedAzureVariables,
  });
  await result.tenantVariableInput.fill("");
  await result.subscriptionVariableInput.fill("");
  const removeButton = result.azureSubscriptionCard.getByRole("button", { name: "Save 2 variables" });
  await expect(removeButton).toBeEnabled();
  await removeButton.click();
  await expect(result.tenantVariableInput).toHaveValue("");
  await expect(result.subscriptionVariableInput).toHaveValue("");
  await expect(result.azureSubscriptionCard.getByText("2 not configured", { exact: true })).toBeVisible();
  await expect(result.github.variables).toEqual({ VITE_AZURE_TENANT_ID: mockTenantId });
  await expectSnapshot(page, result.azureSubscriptionCard, testInfo, "edge-case-both-variables-removed", viewportName);
});

test("No subscriptions for tenant", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  test.setTimeout(120_000);
  const result = await prepareMockAzureSubscription(page, context, `mock-subscription-no-access-${viewportName.toLowerCase()}`, {
    tenantId: mockSecondTenantId,
    tenantIds: [mockTenantId, mockSecondTenantId],
    initialAzureState: {
      tenants: [
        { tenantId: mockTenantId, displayName: "Mock tenant" },
        { tenantId: mockSecondTenantId, displayName: "Mock second tenant" },
      ],
      subscriptions: [
        { subscriptionId: mockSubscriptionId, displayName: "Mock subscription", tenantId: mockTenantId, state: "Enabled" },
      ],
    },
  });
  await expect(result.azureSubscriptionCard.getByRole("button", { name: "Collapse prerequisites" })).toHaveAttribute("aria-expanded", "true");
  await expect(result.azureSubscriptionCard.getByRole("button", { name: "View results" })).toHaveAttribute("aria-expanded", "false");
  await expect(result.azureSubscriptionCard.getByRole("status").getByText("No enabled subscriptions are available to this account in the selected tenant.", { exact: false })).toBeVisible();
  await expect(result.azureSubscriptionCard.getByRole("combobox")).toHaveCount(0);
  await expectSnapshot(page, result.azureSubscriptionCard, testInfo, "no-subscription-access", viewportName);
});

test("Switching tenants resets subscription list", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const result = await prepareMockAzureSubscription(page, context, `mock-subscription-switch-${viewportName.toLowerCase()}`, {
    initialVariables: savedAzureVariables,
    tenantIds: [mockTenantId, mockSecondTenantId],
    initialAzureState: {
      tenants: [
        { tenantId: mockTenantId, displayName: "Mock tenant" },
        { tenantId: mockSecondTenantId, displayName: "Mock second tenant" },
      ],
      subscriptions: [
        { subscriptionId: mockSubscriptionId, displayName: "Mock subscription", tenantId: mockTenantId, state: "Enabled" },
        { subscriptionId: mockSecondSubscriptionId, displayName: "Mock second subscription", tenantId: mockSecondTenantId, state: "Enabled" },
      ],
    },
  });
  const azureLoginCard = await expandAzureLoginCard(page);
  const tenantSelect = azureLoginCard.getByRole("combobox", { name: "Tenant" });
  await expect(azureLoginCard.getByText("Loading tenants...", { exact: true })).toBeHidden();
  await tenantSelect.click();
  await Promise.all([
    page.waitForEvent("load"),
    page.getByRole("option", { name: /Mock second tenant/ }).click(),
  ]);
  await expandAzureLoginCard(page);
  expect(await waitForConfirmedAzureTenantV2(page)).toBe(mockSecondTenantId);
  await expect(tenantSelect).toContainText("Mock second tenant");
  await expandAzureSubscriptionCard(page);
  await openPanel(result.azureSubscriptionCard, "results");
  const subscriptionSelect = result.azureSubscriptionCard.getByRole("combobox");
  await expect(subscriptionSelect).toContainText("Mock second subscription");
  await expect(result.subscriptionVariableInput).toHaveValue(mockSecondSubscriptionId);
  await expectSnapshot(page, result.azureSubscriptionCard, testInfo, "tenant-switch-subscription", viewportName);
});

test("Refreshing GitHub variables preserves a pending subscription selection", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const result = await prepareMockAzureSubscription(page, context, `mock-subscription-refresh-${viewportName.toLowerCase()}`, {
    initialVariables: savedAzureVariables,
    initialAzureState: {
      subscriptions: [
        { subscriptionId: mockSubscriptionId, displayName: "Mock subscription", tenantId: mockTenantId, state: "Enabled" },
        { subscriptionId: mockSecondSubscriptionId, displayName: "Mock second subscription", tenantId: mockTenantId, state: "Enabled" },
      ],
    },
  });
  await result.azureSubscriptionCard.getByRole("combobox").click();
  await page.getByRole("option", { name: /Mock second subscription/ }).click();
  await expect(result.subscriptionVariableInput).toHaveValue(mockSecondSubscriptionId);

  result.github.variables.AZURE_SUBSCRIPTION_ID = "changed-on-github";
  await result.azureSubscriptionCard.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(result.azureSubscriptionCard.getByRole("button", { name: "Done" })).toBeVisible();
  await expect(result.subscriptionVariableInput).toHaveValue(mockSecondSubscriptionId);
  const saveButton = result.azureSubscriptionCard.getByRole("button", { name: "Save 1 variable" });
  await expect(saveButton).toBeEnabled();
  await saveButton.click();
  await expect.poll(() => result.github.variables.AZURE_SUBSCRIPTION_ID).toBe(mockSecondSubscriptionId);
  await expect(result.azureSubscriptionCard.getByText("Unsaved change — save to apply.", { exact: true })).toHaveCount(0);
});

test("Failed variable writes allow retry", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const result = await prepareMockAzureSubscription(page, context, `mock-subscription-save-error-${viewportName.toLowerCase()}`);
  let failedOneWrite = false;
  await page.route("https://api.github.com/repos/**/environments/PROD/variables", async (route) => {
    if (
      route.request().method() !== "POST" ||
      route.request().postDataJSON().name !== "VITE_AZURE_TENANT_ID" ||
      failedOneWrite
    ) {
      await route.fallback();
      return;
    }
    failedOneWrite = true;
    await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "mock write failure" }) });
  });
  const saveButton = result.azureSubscriptionCard.getByRole("button", { name: "Save 2 variables" });
  await expect(saveButton).toBeEnabled();
  await saveButton.click();
  await expect.poll(() => Object.keys(result.github.variables).length).toBe(2);
  expect(Object.keys(result.github.variables)).not.toContain("VITE_AZURE_TENANT_ID");
  const retryButton = result.azureSubscriptionCard.getByRole("button", { name: "Save variables", exact: true });
  await expect(retryButton).toBeEnabled();
  await retryButton.click();
  await expect.poll(() => result.github.variables).toEqual({
    AZURE_TENANT_ID: mockTenantId,
    AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
    VITE_AZURE_TENANT_ID: mockTenantId,
  });
  await page.reload();
  const reloadedCard = await expandAzureSubscriptionCard(page);
  await openPanel(reloadedCard, "results");
  await expect(reloadedCard.getByRole("textbox", { name: "AZURE_TENANT_ID", exact: true })).toHaveValue(mockTenantId);
  await expect(reloadedCard.getByRole("textbox", { name: "AZURE_SUBSCRIPTION_ID", exact: true })).toHaveValue(mockSubscriptionId);
  await expectSnapshot(page, reloadedCard, testInfo, "variables-persist-after-retry", viewportName);
});

async function runHappyPath({ page, context }: { page: import("@playwright/test").Page; context: import("@playwright/test").BrowserContext }, testInfo: import("@playwright/test").TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  const { github, azureSubscriptionCard } = await prepareMockAzureSubscription(
    page, context, `mock-azure-subscription-${viewportName.toLowerCase()}`,
  );

  await test.step("Saving prefilled Azure subscription variables", async () => {
    await expect(azureSubscriptionCard.getByText("Loading subscriptions...")).toBeHidden();
    await openPanel(azureSubscriptionCard, "prerequisites");
    await expect(azureSubscriptionCard.getByRole("link", { name: "Change on Azure login →", exact: true })).toBeVisible();
    const subscriptionSelect = azureSubscriptionCard.getByRole("combobox");
    await expect(subscriptionSelect).toBeVisible();
    await subscriptionSelect.click();
    const subscriptionOption = page.getByRole("option").filter({ hasText: mockSubscriptionId });
    await expect(subscriptionOption).toBeVisible();
    await subscriptionOption.click();
    await expect(subscriptionSelect).toContainText("Mock subscription");
    const saveButton = azureSubscriptionCard.getByRole("button", { name: "Save 2 variables" });
    await expectSnapshot(page, azureSubscriptionCard, testInfo, "before-save", viewportName);
    await saveButton.click();
    await expect(azureSubscriptionCard.getByRole("button", { name: "Save variables" })).toBeDisabled();
    expect(savedAzureVariables).toEqual({
      AZURE_TENANT_ID: mockTenantId,
      AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
      VITE_AZURE_TENANT_ID: mockTenantId,
    });
    await expect.poll(() => github.variables).toEqual(savedAzureVariables);
    await expectSnapshot(page, azureSubscriptionCard, testInfo, "end", viewportName);
    await page.reload();
    const persistedCard = await expandAzureSubscriptionCard(page);
    await openPanel(persistedCard, "results");
    await expect(persistedCard.getByRole("textbox", { name: "AZURE_TENANT_ID", exact: true })).toHaveValue(mockTenantId);
    await expect(persistedCard.getByRole("textbox", { name: "AZURE_SUBSCRIPTION_ID", exact: true })).toHaveValue(mockSubscriptionId);
    await expect(persistedCard.getByRole("button", { name: "Save variables" })).toBeDisabled();
    await expectSnapshot(page, persistedCard, testInfo, "persisted-after-reload", viewportName);
  });
}

async function openPanel(card: import("@playwright/test").Locator, name: "prerequisites" | "results") {
  const toggle = card.locator(`[aria-controls="azure-subscription-v2-${name}"]`);
  await expect(toggle).toBeVisible();
  if (await toggle.getAttribute("aria-expanded") === "false") await toggle.click();
}

async function prepareMockAzureSubscription(
  page: import("@playwright/test").Page,
  context: import("@playwright/test").BrowserContext,
  repoName: string,
  options: {
    initialVariables?: Record<string, string>;
    initialAzureState?: Partial<MockAzureState>;
    tenantIds?: string[];
    tenantId?: string;
  } = {},
) {
  const tenantId = options.tenantId ?? mockTenantId;
  const tenantIds = options.tenantIds ?? [tenantId];
  const github = await installMockGitHubV2(page, context, {
    repositoryName: repoName,
    branches: ["main", "PROD"],
    initialVariables: options.initialVariables,
  });
  const azure = await installMockAzure(page, options.initialAzureState);
  await context.addInitScript((id) => {
    if (!sessionStorage.getItem("zeninstaller_arm_tenant_v2")) {
      sessionStorage.setItem("zeninstaller_arm_tenant_v2", id);
    }
  }, tenantId);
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
      export const hasScopeConsent = async () => true;
      const account = { homeAccountId: "mock-home", environment: "login.microsoftonline.com",
        tenantId: ${JSON.stringify(tenantId)}, localAccountId: "mock-user", username: "mock-user@example.com",
        name: "Mock Azure User", tenantProfiles: new Map(${JSON.stringify(tenantIds)}.map(id => [id, {}])) };
      const reject = async () => { throw new Error("Unexpected authentication redirect in subscription mock"); };
      export const getMsal = async () => ({ handleRedirectPromise: async () => null,
        getAllAccounts: () => [account], acquireTokenSilent: async () => ({ account, accessToken: "mock-token" }),
        loginRedirect: async () => { window.location.reload(); },
        acquireTokenRedirect: reject, clearCache: async () => {} });
      export const ensureScopeConsent = async () => false;
      export const getToken = async () => "mock-token";
      export const setActiveAzureIdentity = () => {};
      export const getMsToken = async () => "mock-token";
      export const requireMsToken = async () => "mock-token";
    `,
  }));
  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({ account: "mock-user", repo: repoName, env: "PROD", tenant: tenantId }).toString();
  await page.goto(url.toString());
  const azureSubscriptionCard = await expandAzureSubscriptionCard(page);
  await expect(azureSubscriptionCard.getByText("Loading subscriptions...", { exact: true })).toBeHidden();
  await expect(azureSubscriptionCard.getByRole("combobox").or(
    azureSubscriptionCard.getByRole("status").getByText("No enabled subscriptions are available to this account in the selected tenant.", { exact: false }),
  )).toBeVisible();
  if (await azureSubscriptionCard.getByRole("combobox").isVisible()) {
    await expect(azureSubscriptionCard.getByRole("region", { name: "Actions" }).getByRole("combobox")).toBeVisible();
    await openPanel(azureSubscriptionCard, "results");
  }
  const tenantVariableInput = azureSubscriptionCard.getByRole("textbox", { name: "AZURE_TENANT_ID", exact: true });
  const subscriptionVariableInput = azureSubscriptionCard.getByRole("textbox", { name: "AZURE_SUBSCRIPTION_ID", exact: true });
  return {
    github, azure, azureSubscriptionCard, tenantVariableInput, subscriptionVariableInput,
    saveButton: azureSubscriptionCard.getByRole("button", { name: "Save variables", exact: true }),
  };
}
