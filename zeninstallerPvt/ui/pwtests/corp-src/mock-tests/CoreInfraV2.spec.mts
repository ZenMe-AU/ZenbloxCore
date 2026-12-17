/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// UI component: ../../../corp-src/cards/CoreInfraV2/CoreInfraV2.tsx
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { AZURE_MANAGEMENT_URL, CORP_URL } from "../../testInit";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { expandCard } from "../util/cardHelperV2.mts";
import {
  installCoreInfraAzureMock,
  installCreateDomainAzureMock,
  installMockAzure,
  installMockGitHubV2,
  mockAppRegistrationEntraActions,
  mockSubscriptionId,
  mockSecondSubscriptionId,
  mockServicePrincipalId,
  mockTenantId,
} from "../util/mockTestHelperV2.mts";

type CoreInfraMockOptions = {
  includeSecondSubscription?: boolean;
  failRegionLookup?: boolean;
  failFirstResourceGroupPut?: boolean;
  reusedStorageResourceGroup?: string;
  unsavedLocation?: boolean;
};

test("Happy path", async ({ page, context }, testInfo) => {
  await runHappyPath({ page, context }, testInfo);
});

test("Saves the suggested region before setup", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const { card, prepared } = await prepareCoreInfraCard(page, context, viewportName, { unsavedLocation: true });
  const location = card.locator("#variable-AZURE_LOCATION");
  await expect(location).toHaveValue("Australia East");
  await expect(card.getByRole("button", { name: "Set the GitHub settings first", exact: true })).toBeDisabled();
  expect(prepared.github.variables.AZURE_LOCATION).toBeUndefined();
  await card.getByRole("button", { name: "Save 1 variable", exact: true }).click();
  await expect.poll(() => prepared.github.variables.AZURE_LOCATION).toBe("australiaeast");
  await expect(card.getByRole("button", { name: "Create private hosting environment", exact: true })).toBeEnabled();
  await expectSnapshot(page, card, testInfo, "suggested-region-saved", viewportName);
});

test("Validates storage names and keeps unavailable names in the editor", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  const { card } = await prepareCoreInfraCard(page, context, viewportName);
  await saveCoreCompanyCode(card);
  let available = false;
  const availabilityNames: string[] = [];
  await page.route(`${AZURE_MANAGEMENT_URL}/**/checkNameAvailability**`, async (route) => {
    availabilityNames.push(route.request().postDataJSON().name);
    await route.fulfill({ json: { nameAvailable: available } });
  });
  await card.getByRole("button", { name: "Edit Storage account name", exact: true }).click();
  const storageInput = card.getByRole("textbox", { name: "Storage account name", exact: true });
  const confirm = card.getByRole("button", { name: "Confirm Storage account name", exact: true });
  await expect(card.getByRole("button", { name: "Confirm or undo the open edit first", exact: true })).toBeDisabled();
  await storageInput.fill("UP");
  await confirm.click();
  await expect(card.getByText("3-24 characters, lowercase letters and digits only", { exact: true })).toBeVisible();
  expect(availabilityNames).toEqual([]);
  await storageInput.fill("zbcorepwtestsstor");
  await confirm.click();
  await expect(card.getByText("This name is taken somewhere in Azure — choose a different one", { exact: true })).toBeVisible();
  await expect(storageInput).toBeVisible();
  available = true;
  await confirm.click();
  await expect(storageInput).toBeHidden();
  expect(availabilityNames).toEqual(["zbcorepwtestsstor", "zbcorepwtestsstor"]);
  await expect(card.getByRole("button", { name: "Create private hosting environment", exact: true })).toBeEnabled();
  await expectSnapshot(page, card, testInfo, "storage-name-availability", viewportName);
});

test("Reuses a visible storage account in its actual resource group", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  test.setTimeout(240_000);
  const { card, prepared, resourceWrites } = await prepareCoreInfraCard(page, context, viewportName, {
    reusedStorageResourceGroup: "existing-state-rg",
  });
  await saveCoreCompanyCode(card);
  await confirmStorageName(card);
  await runCoreInfrastructure(card);
  await expect(card.getByRole("row").filter({ hasText: "zbcorepwtestsstor" })).toContainText("Already exists");
  await expect.poll(() => prepared.github.variables).toMatchObject({
    TF_STATE_RESOURCE_GROUP: "existing-state-rg",
    TF_STATE_STORAGE_ACCOUNT: "zbcorepwtestsstor",
    TF_STATE_CONTAINER: "terraformstate",
  });
  const storageWrites = resourceWrites.filter((write) => write.path.includes("/storageaccounts/zbcorepwtestsstor/"));
  expect(storageWrites.length).toBeGreaterThan(0);
  expect(storageWrites.every((write) => write.path.includes("/resourcegroups/existing-state-rg/"))).toBe(true);
  await expectHiddenBackendVariables(card);
  await expectSnapshot(page, card, testInfo, "existing-storage-group", viewportName);
});

test("Allows manual region entry when Azure region lookup fails", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  test.setTimeout(240_000);
  const { card, prepared, resourceWrites, unexpectedRequests } = await prepareCoreInfraCard(page, context, viewportName, {
    failRegionLookup: true,
  });
  await saveCoreCompanyCode(card);
  await expect(card.getByText("Couldn't load Azure region list — type the region name manually.", { exact: true })).toBeVisible();
  await card.locator("#variable-AZURE_LOCATION").fill("westus2");
  await card.getByRole("button", { name: "Save 1 variable", exact: true }).click();
  await expect.poll(() => prepared.github.variables.AZURE_LOCATION).toBe("westus2");
  await card.getByRole("button", { name: "Create private hosting environment" }).click();
  await expect(card.getByText("Running...", { exact: true })).toBeHidden({ timeout: 180_000 });
  await expectCoreInfraComplete(card);
  const resourceGroupWrite = resourceWrites.find((write) => write.path.endsWith("/resourcegroups/zbcore-pwtests-rg"));
  expect(resourceGroupWrite?.body).toMatchObject({ location: "westus2" });
  await expectSnapshot(page, card, testInfo, "manual-region-fallback", viewportName);
});

test("Retries a transient resource-group provisioning failure", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  test.setTimeout(240_000);
  const { card, azureMock, getResourceGroupPutAttempts, unexpectedRequests } = await prepareCoreInfraCard(
    page,
    context,
    viewportName,
    { failFirstResourceGroupPut: true },
  );
  await saveCoreCompanyCode(card);
  await card.getByRole("button", { name: "Create private hosting environment" }).click();
  await expectCoreInfraComplete(card);
  await card.locator('button[aria-controls="deployment-stage-core_infra"]').click();
  const resourceGroupRow = card.locator("#deployment-task-core_infra-rg");
  await expect(resourceGroupRow).toContainText("Done");
  await expect(resourceGroupRow).toContainText("1 automatic retry");
  expect(getResourceGroupPutAttempts()).toBe(2);
  await expect(azureMock.createdResources).toContain("resource-group");
  await expectSnapshot(page, card, testInfo, "resource-group-retry", viewportName);
});

test("Does not reuse infrastructure status after the subscription target drifts", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  test.setTimeout(240_000);
  const { card, prepared, azureMock, unexpectedRequests } = await prepareCoreInfraCard(page, context, viewportName, {
    includeSecondSubscription: true,
  });
  await saveCoreCompanyCode(card);
  await runCoreInfrastructure(card);
  expect(azureMock.createdResources).toContain("resource-group");

  const secondSubscriptionId = `/subscriptions/${mockSecondSubscriptionId}`;
  await page.route(`${AZURE_MANAGEMENT_URL}${secondSubscriptionId}/providers/Microsoft.Authorization/roleAssignments**`, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        value: [{
          properties: {
            roleDefinitionId: "/providers/Microsoft.Authorization/roleDefinitions/acdd72a7-3385-48ef-bd42-f606fba81ae7",
            principalId: mockServicePrincipalId,
            principalType: "ServicePrincipal",
          },
        }],
      }),
    });
  });
  await page.route(`${AZURE_MANAGEMENT_URL}${secondSubscriptionId}/resourcegroups/zbcore-pwtests-rg`, async (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "ResourceNotFound" } }),
      });
    }
    return route.fallback();
  });
  prepared.github.variables.AZURE_SUBSCRIPTION_ID = mockSecondSubscriptionId;
  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.toLowerCase();
    if (request.method() === "GET" && path.endsWith("/resourcegroups/zbcore-pwtests-rg")) {
      return route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "ResourceNotFound" } }),
      });
    }
    return route.fallback();
  });
  const driftedUrl = new URL(page.url());
  driftedUrl.searchParams.set("subscription", mockSecondSubscriptionId);
  await page.goto(driftedUrl.toString());
  const driftedCard = page.locator("#card-core_infra_v2");
  await openCoreInfraCard(driftedCard);
  await expect(prepared.github.variables.AZURE_SUBSCRIPTION_ID).toBe(mockSecondSubscriptionId);
  await expect(driftedCard.getByRole("button", { name: "Create private hosting environment" })).toBeEnabled();
  await expect(driftedCard.getByRole("button", { name: "Re-run" })).toHaveCount(0);
  await expectSnapshot(page, driftedCard, testInfo, "target-drift", viewportName);
});

test("Recreates missing infrastructure and repairs revoked resource-group access", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  test.setTimeout(240_000);
  const { card, azureMock, unexpectedRequests } = await prepareCoreInfraCard(page, context, viewportName);
  await saveCoreCompanyCode(card);
  await runCoreInfrastructure(card);
  const groupScope = `/subscriptions/${mockSubscriptionId}/resourcegroups/zbcore-pwtests-rg`;
  azureMock.createdResources.delete("resource-group");
  azureMock.createdResources.delete("storage-container");
  azureMock.roleAssignments.get(groupScope)?.delete("acdd72a7-3385-48ef-bd42-f606fba81ae7");

  await page.reload();
  const recoveredCard = page.locator("#card-core_infra_v2");
  await openCoreInfraCard(recoveredCard);
  await expect(recoveredCard.getByRole("row").filter({ hasText: "terraformstate" })).toContainText("Not created");
  await recoveredCard.getByRole("button", { name: "Create private hosting environment" }).click();
  await expect(recoveredCard.getByText("Running...", { exact: true })).toBeHidden({ timeout: 180_000 });
  await expectCoreInfraComplete(recoveredCard);
  expect(azureMock.createdResources).toContain("resource-group");
  expect(azureMock.createdResources).toContain("storage-container");
  expect(azureMock.roleAssignments.get(groupScope)).toContain("acdd72a7-3385-48ef-bd42-f606fba81ae7");
  await expectSnapshot(page, recoveredCard, testInfo, "resource-recovery", viewportName);
});

test("Shows prerequisites before infrastructure setup", async ({ page, context }, testInfo) => {
  const viewportName = getViewportName(testInfo);
  await installMockGitHubV2(page, context);
  await page.goto(CORP_URL);
  const card = page.locator("#card-core_infra_v2");
  await expandCard(card);

  await expect(card.getByText("The following prerequisites are incomplete,", { exact: false })).toBeVisible();
  for (const prerequisite of ["Azure Login (azure_login_v2)", "Repository & environment (repo_v2)", "Azure subscription (azure_subscription_v2)", "GitHub Azure App Registration (azure_app_registration_v2)"]) {
    await expect(card.getByRole("button", { name: prerequisite, exact: true })).toBeVisible();
  }
  await expect(card.getByRole("button", { name: "Create private hosting environment" })).toHaveCount(0);
  await expectSnapshot(page, card, testInfo, "prerequisites-required", viewportName);
});

async function runHappyPath({ page, context }: { page: import("@playwright/test").Page; context: import("@playwright/test").BrowserContext }, testInfo: import("@playwright/test").TestInfo): Promise<void> {
  const viewportName = getViewportName(testInfo);
  const companyShortCode = "pwtests";
  test.setTimeout(240_000);
  const { card, prepared, azureMock, resourceWrites, unexpectedRequests } = await prepareCoreInfraCard(
    page,
    context,
    viewportName,
  );
  await expectSnapshot(page, card, testInfo, "start", viewportName);

  await test.step("Open backend card where core infrastructure does not exist", async () => {
    await saveCoreCompanyCode(card);
    await expect(card.getByRole("button", { name: "Create private hosting environment" })).toBeEnabled();
    await expect(card.locator("#variable-AZURE_LOCATION")).toHaveValue("Australia East");
    await confirmStorageName(card);
    await expectSnapshot(page, card, testInfo, "not-setup-start", viewportName);
  });

  await test.step("Provision the Terraform state backend", async () => {
    await runCoreInfrastructure(card);
    await expect(card.getByRole("button", { name: "Start over" })).toBeVisible();
    await expect([...azureMock.createdResources]).toEqual(
      expect.arrayContaining(["resource-group", "log-analytics", "diagnostics", "storage-account", "storage-container", "storage-lock", "blob-diagnostics"])
    );
    expect(azureMock.createdResources).not.toContain("app-insights");
    const resourceGroupWrite = resourceWrites.find((write) => write.path.endsWith("/resourcegroups/zbcore-pwtests-rg"));
    expect(resourceGroupWrite?.body).toMatchObject({ location: "australiaeast" });
    const lockWrite = resourceWrites.find((write) => write.path.includes("/providers/microsoft.authorization/locks/"));
    expect(lockWrite?.body).toMatchObject({ properties: { level: "CanNotDelete" } });
    const blobDiagnosticsWrite = resourceWrites.find((write) => write.path.includes("/storageaccounts/zbcorepwtestsstor/blobservices/default/providers/microsoft.insights/diagnosticsettings/"));
    expect(blobDiagnosticsWrite?.body).toMatchObject({
      properties: {
        workspaceId: expect.stringContaining("/workspaces/zbcore-pwtests-law"),
        logs: [
          { category: "StorageWrite", enabled: true },
          { category: "StorageDelete", enabled: true },
        ],
      },
    });
    await expect.poll(() => prepared.github.variables).toMatchObject({
      NAME: companyShortCode,
      AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
      TF_STATE_RESOURCE_GROUP: "zbcore-pwtests-rg",
      TF_STATE_STORAGE_ACCOUNT: "zbcorepwtestsstor",
      TF_STATE_CONTAINER: "terraformstate",
    });
    await expectHiddenBackendVariables(card);
    await expectSnapshot(page, card, testInfo, "provisioned", viewportName);
  });

  await test.step("Verify the completed card state", async () => {
    await page.reload();
    const reloadedCard = page.locator("#card-core_infra_v2");
    await openCoreInfraCard(reloadedCard);
    const resources = reloadedCard.getByRole("region", { name: "Resources to be created" });
    await expect(resources).toBeVisible();
    await expect(resources.getByRole("button", { name: "zbcore-pwtests-rg", exact: true })).toBeVisible();
    await expect(resources.getByRole("row").filter({ hasText: "zbcorepwtestsstor" })).toContainText("Exists");
    await expect(resources.getByRole("row").filter({ hasText: "terraformstate" })).toContainText("Exists");
    await reloadedCard.getByRole("button", { name: "open prerequisites", exact: true }).click();
    await expect(reloadedCard.getByRole("button", { name: "Save variables", exact: true })).toBeDisabled();
    await expectHiddenBackendVariables(reloadedCard);
    await expectSnapshot(page, reloadedCard, testInfo, "end", viewportName);
  });

  await test.step("Re-run existing core infrastructure setup", async () => {
    const reloadedCard = page.locator("#card-core_infra_v2");
    const resourcesBeforeRerun = [...azureMock.createdResources].sort();
    const roleAssignmentsBeforeRerun = [...azureMock.roleAssignments.entries()]
      .map(([scope, roles]) => [scope, [...roles].sort()] as const)
      .sort(([left], [right]) => left.localeCompare(right));
    const writesBeforeRerun = resourceWrites.length;
    await reloadedCard.getByRole("button", { name: /^(?:Create private hosting environment|Re-run)$/ }).click();
    await expect(reloadedCard.getByText("Running...", { exact: true })).toBeHidden({ timeout: 180_000 });
    await expectCoreInfraComplete(reloadedCard);
    await expect(reloadedCard.getByText("Already exists", { exact: true }).first()).toBeVisible();
    expect(resourceWrites.slice(writesBeforeRerun).filter((write) =>
      write.path.includes("/resourcegroups/zbcore-pwtests-rg/") ||
      write.path.endsWith("/resourcegroups/zbcore-pwtests-rg")
    )).toHaveLength(0);
    expect([...azureMock.createdResources].sort()).toEqual(resourcesBeforeRerun);
    expect(
      [...azureMock.roleAssignments.entries()]
        .map(([scope, roles]) => [scope, [...roles].sort()] as const)
        .sort(([left], [right]) => left.localeCompare(right)),
    ).toEqual(roleAssignmentsBeforeRerun);
    await expect(reloadedCard.getByRole("button", { name: "Start over" })).toBeVisible();
    await expectSnapshot(page, reloadedCard, testInfo, "rerun-complete", viewportName);
  });

  const readerRoleId = "acdd72a7-3385-48ef-bd42-f606fba81ae7";
  const storageContributorRoleId = "ba92f5b4-2d11-453d-a403-e96b0029c9fe";
  expect(azureMock.roleAssignments.get(`/subscriptions/${mockSubscriptionId}/resourcegroups/zbcore-${companyShortCode}-rg`)).toContain(readerRoleId);
  expect(
    azureMock.roleAssignments.get(
      `/subscriptions/${mockSubscriptionId}/resourcegroups/zbcore-${companyShortCode}-rg/providers/microsoft.storage/storageaccounts/zbcore${companyShortCode}stor`
    )
  ).toContain(storageContributorRoleId);
  expect(prepared.github.variables.NAME).toBe("pwtests");
}

async function prepareCoreInfraCard(
  page: Page,
  context: BrowserContext,
  viewportName: string,
  options: CoreInfraMockOptions = {},
) {
  const unexpectedRequests: string[] = [];
  await context.route("**/*", async (route) => {
    if (new URL(route.request().url()).origin === new URL(CORP_URL).origin) {
      return route.continue();
    }
    unexpectedRequests.push(`${route.request().method()} ${route.request().url()}`);
    return route.abort("blockedbyclient");
  });
  await context.route("https://js.monitor.azure.com/scripts/b/ai.config.1.cfg.json", (route) =>
    route.fulfill({ json: { enabled: false } }),
  );
  await context.route("https://australiaeast-1.in.applicationinsights.azure.com/v2/track", (route) =>
    route.fulfill({ status: 200, json: { itemsReceived: 0, itemsAccepted: 0, errors: [] } }),
  );

  const companyShortCode = "pwtests";
  const repoName = `mock-core-infra-${viewportName.toLowerCase()}`;
  const clientId = "00000000-0000-0000-0000-000000000002";
  const github = await installMockGitHubV2(page, context, {
    repositoryName: repoName,
    branches: ["main", "PROD"],
    initialVariables: {
      AZURE_TENANT_ID: mockTenantId,
      AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
      VITE_AZURE_TENANT_ID: mockTenantId,
      AZURE_CLIENT_ID: clientId,
      AZURE_PLAN_CLIENT_ID: clientId,
      NAME: companyShortCode,
      DNS: "pwtests.example.com",
      ...(options.unsavedLocation ? {} : { AZURE_LOCATION: "australiaeast" }),
    },
  });
  const azure = await installMockAzure(page, {
    appDisplayName: repoName,
    servicePrincipalCreated: true,
    rbacAssigned: true,
    entraRoleActions: [
      ...mockAppRegistrationEntraActions,
      "microsoft.directory/applications/authentication/update",
      "microsoft.directory/domains/allProperties/allTasks",
    ],
    ...(options.includeSecondSubscription
      ? {
          subscriptions: [
            { subscriptionId: mockSubscriptionId, displayName: "Mock subscription", tenantId: mockTenantId, state: "Enabled" },
            { subscriptionId: mockSecondSubscriptionId, displayName: "Mock second subscription", tenantId: mockTenantId, state: "Enabled" },
          ],
        }
      : {}),
  });
  const prepared = { github, azure };
  await context.addInitScript(({ clientId, tenantId, subscriptionId }) => {
    localStorage.setItem("zeninstaller_azure_result", JSON.stringify({
      clientId, tenantId, subscriptionIds: [subscriptionId],
    }));
    sessionStorage.setItem("zeninstaller_arm_tenant_v2", tenantId);
  }, { clientId, tenantId: mockTenantId, subscriptionId: mockSubscriptionId });
  await page.route(/\/corp-src\/auth\/msal\.ts(?:\?.*)?$/, (route) => route.fulfill({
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
        tenantId: "${mockTenantId}", localAccountId: "mock-user", username: "mock-user@example.com",
        name: "Mock Azure User", tenantProfiles: new Map([["${mockTenantId}", {}]]) };
      const reject = async () => { throw new Error("Unexpected authentication redirect in core-infrastructure mock"); };
      export const getMsal = async () => ({ handleRedirectPromise: async () => null,
        getAllAccounts: () => [account], acquireTokenSilent: async () => ({ account, accessToken: "mock-token" }),
        loginRedirect: reject, acquireTokenRedirect: reject, clearCache: async () => {} });
      export const ensureScopeConsent = async () => false;
      export const getToken = async () => "mock-token";
      export const setActiveAzureIdentity = () => {};
      export const getMsToken = async () => "mock-token";
      export const requireMsToken = async () => "mock-token";
    `,
  }));

  const azureMock = await installCoreInfraAzureMock(page);
  await installCreateDomainAzureMock(page, "pwtests.example.com");
  if (options.reusedStorageResourceGroup) azureMock.createdResources.add("storage-account");
  const resourceWrites: Array<{ path: string; body: unknown }> = [];
  let resourceGroupPutAttempts = 0;
  const rootGroupSuffix = `/resourcegroups/zbcore-${companyShortCode}-rg`.toLowerCase();
  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.toLowerCase();
    const method = request.method();

    if (method === "GET" && /^\/subscriptions\/[^/]+\/resources$/.test(path)) {
      const filter = url.searchParams.get("$filter") ?? "";
      const storageGroup = options.reusedStorageResourceGroup ?? "zbcore-pwtests-rg";
      const storageFound = path === `/subscriptions/${mockSubscriptionId}/resources` && azureMock.createdResources.has("storage-account") &&
        /resourceType eq 'Microsoft\.Storage\/storageAccounts' and name eq 'zbcorepwtestsstor'/i.test(filter);
      return route.fulfill({ json: { value: storageFound ? [{
        name: "zbcorepwtestsstor",
        id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${storageGroup}/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor`,
      }] : [] } });
    }
    if (method === "GET" && path === `/subscriptions/${mockSubscriptionId}/providers/microsoft.storage/storageaccounts`) {
      const stateStorage = azureMock.createdResources.has("storage-account") ? [{
        name: "zbcorepwtestsstor",
        id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${options.reusedStorageResourceGroup ?? "zbcore-pwtests-rg"}/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor`,
      }] : [];
      return route.fulfill({ json: { value: [...stateStorage, {
        name: "zeninstallerpvtwebmocksu",
        id: `/subscriptions/${mockSubscriptionId}/resourceGroups/zeninstaller-private-rg/providers/Microsoft.Storage/storageAccounts/zeninstallerpvtwebmocksu`,
        properties: { primaryEndpoints: { web: "https://zeninstallerpvtwebmocksu.z1.web.core.windows.net/" } },
      }] } });
    }
    if (method === "GET" && path.endsWith("/providers/microsoft.web/sites/zeninstaller-private-app-mocksu")) {
      return route.fulfill({ json: { id: url.pathname, identity: { principalId: "mock-function-principal" } } });
    }
    if (options.failRegionLookup && method === "GET" && path.endsWith("/locations")) {
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "ServiceUnavailable", message: "Temporary region-list failure" } }),
      });
    }
    if (method === "PUT" && path.endsWith(rootGroupSuffix)) {
      resourceGroupPutAttempts += 1;
      if (options.failFirstResourceGroupPut && resourceGroupPutAttempts === 1) {
        return route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: { code: "ServiceUnavailable", message: "Temporary resource-group failure" } }),
        });
      }
    }
    if (method === "PUT") {
      resourceWrites.push({ path, body: request.postDataJSON() });
    }
    return route.fallback();
  });

  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({
    account: "mock-user", repo: repoName, env: "PROD",
    tenant: mockTenantId, subscription: mockSubscriptionId,
  }).toString();
  await page.goto(url.toString());
  expect(prepared.github.variables.AZURE_CLIENT_ID).toBeTruthy();
  expect(prepared.github.variables.AZURE_PLAN_CLIENT_ID).toBe(prepared.github.variables.AZURE_CLIENT_ID);
  for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2", "azure_app_registration_v2"]) {
    await expect(page.locator(`#card-title-${id} svg[data-testid='CheckCircleIcon']`), `${id} must be complete`).toBeVisible({ timeout: 60_000 });
  }
  const card = page.locator("#card-core_infra_v2");
  await openCoreInfraCard(card);
  if (!options.unsavedLocation) {
    await expect(card.getByRole("button", { name: "Create private hosting environment", exact: true })).toBeEnabled({ timeout: 60_000 });
  }
  return { card, prepared, azureMock, resourceWrites, unexpectedRequests, getResourceGroupPutAttempts: () => resourceGroupPutAttempts };
}

async function openCoreInfraCard(card: import("@playwright/test").Locator) {
  await expandCard(card);
  await expect(card.locator("#core-infra-v2-prerequisites")).toHaveCount(0, { timeout: 60_000 });
}

async function saveCoreCompanyCode(card: import("@playwright/test").Locator) {
  const openSettings = card.getByRole("button", { name: "open prerequisites", exact: true });
  if (await openSettings.isVisible()) await openSettings.click();
  const companyInput = card.getByRole("textbox", { name: "COMPANY_SHORT_CODE", exact: true });
  if (!(await companyInput.inputValue()).trim()) {
    await companyInput.fill("pwtests");
  }
  const saveButton = card.getByRole("button", { name: /^Save 1 variable$/ });
  if (await saveButton.isVisible()) await saveButton.click();
  await expect(card.getByRole("button", { name: /^Save variables$/ })).toBeDisabled();
  await expect(companyInput).toHaveValue("pwtests");
}

async function runCoreInfrastructure(card: import("@playwright/test").Locator) {
  const setupButton = card.getByRole("button", { name: /^(?:Create private hosting environment|Re-run)$/ });
  await expect(setupButton).toBeEnabled();
  await setupButton.click();
  await expect(card.getByText("Running...", { exact: true })).toBeHidden({ timeout: 180_000 });
  await expectCoreInfraComplete(card);
}

async function expectCoreInfraComplete(card: import("@playwright/test").Locator) {
  for (const stage of ["core_infra", "create_domain", "private_frontend_infra", "remote_terminal_infra"]) {
    const stageButton = card.locator(`button[aria-controls="deployment-stage-${stage}"]`);
    await expect(stageButton).toContainText(/Completed|Failed|Action required/, { timeout: 180_000 });
    await expect(stageButton).toContainText("Completed");
  }
}

async function expectHiddenBackendVariables(card: import("@playwright/test").Locator) {
  for (const key of ["TF_STATE_RESOURCE_GROUP", "TF_STATE_STORAGE_ACCOUNT", "TF_STATE_CONTAINER"]) {
    await expect(card.getByText(key, { exact: true })).toHaveCount(0);
  }
}

async function confirmStorageName(card: import("@playwright/test").Locator) {
  await card.getByRole("button", { name: "Edit Storage account name", exact: true }).click();
  const input = card.getByRole("textbox", { name: "Storage account name", exact: true });
  await expect(input).toHaveValue("zbcorepwtestsstor");
  await expect(card.getByRole("button", { name: "Confirm or undo the open edit first", exact: true })).toBeDisabled();
  await card.getByRole("button", { name: "Confirm Storage account name", exact: true }).click();
  await expect(input).toBeHidden();
}
