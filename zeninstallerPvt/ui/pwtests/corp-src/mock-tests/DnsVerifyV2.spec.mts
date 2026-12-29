/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { AZURE_MANAGEMENT_URL, CORP_URL, GITHUB_API_URL, MICROSOFT_GRAPH_URL } from "../../testInit";
import { expandCard } from "../util/cardHelperV2.mts";
import {
  installMockAzure,
  installMockGitHubV2,
  installRelayNetworkGuard,
  mockAppRegistrationEntraActions,
  mockReaderRoleId,
  mockSubscriptionId,
  mockTenantId,
} from "../util/mockTestHelperV2.mts";
import { getPrivateResourceGroupName } from "../../../corp-src/logic/naming";

const companyCode = "pwtests";
const dnsName = "pwtests.example.test";
const clientId = "00000000-0000-0000-0000-000000000002";
const privateGroup = getPrivateResourceGroupName(companyCode);

test("Happy path", async ({ page, context }, testInfo) => {
  const { card, viewportName, writes, unexpectedRequests, azure } = await prepare(page, context, testInfo);

  await test.step("Verify the existing DNS domain", async () => {
    await expect(card.getByRole("list", { name: "Azure name servers" })).toContainText("ns1.mock.azure-dns.test");
    const verify = card.getByRole("button", { name: "Verify domain now", exact: true });
    await expect(verify).toBeEnabled();
    await expect(card.getByRole("button", { name: "Set as primary domain", exact: true })).toBeDisabled();
    await verify.click();
    await expect(card.getByRole("status").getByText("Domain verified successfully.", { exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: "Set as primary domain", exact: true })).toBeEnabled();
    expect(azure.domainVerified).toBe(true);
    expect(writes).toEqual([`POST /v1.0/domains/${dnsName}/verify`]);
    expect(unexpectedRequests).toEqual([]);
    await expectSnapshot(page, card, testInfo, "domain-verified", viewportName);
  });
  await expectSnapshot(page, card, testInfo, "end", viewportName);
});

test("Does not allow setting an unverified domain as primary", async ({ page, context }, testInfo) => {
  const { card, viewportName, writes } = await prepare(page, context, testInfo, false);
  await expect(card.getByRole("button", { name: "Set as primary domain", exact: true })).toBeDisabled();
  await expect(card.getByRole("button", { name: "Verify domain now", exact: true })).toBeEnabled();
  expect(writes).toEqual([]);
  await expectSnapshot(page, card, testInfo, "primary-domain-unverified", viewportName);
});

async function prepare(page: Page, context: BrowserContext, testInfo: TestInfo, snapshotStart = true) {
  const viewportName = getViewportName(testInfo);
  const repoName = `mock-dns-v2-${viewportName.toLowerCase()}`;
  const unexpectedRequests = await installRelayNetworkGuard(context);
  const github = await installMockGitHubV2(page, context, {
    repositoryName: repoName,
    branches: ["main", "PROD"],
    initialVariables: {
      NAME: companyCode,
      DNS: dnsName,
      AZURE_LOCATION: "australiaeast",
      AZURE_TENANT_ID: mockTenantId,
      AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
      VITE_AZURE_TENANT_ID: mockTenantId,
      AZURE_CLIENT_ID: clientId,
      AZURE_PLAN_CLIENT_ID: clientId,
      VITE_AZURE_CLIENT_ID: clientId,
      TF_STATE_RESOURCE_GROUP: "zbcore-pwtests-rg",
      TF_STATE_STORAGE_ACCOUNT: "zbcorepwtestsstor",
      TF_STATE_CONTAINER: "terraformstate",
      CORE_RESOURCE_GROUP: "zbcore-pwtests-rg",
      WEBPUBSUB_ENDPOINT: "mock.webpubsub.azure.com",
      WEBPUBSUB_CLIENT_ID: "mock-pipeline-client",
      WEBPUBSUB_TENANT_ID: mockTenantId,
      VITE_API_URL: "https://mock-api.azurewebsites.net",
      VITE_APPINSIGHTS_CONNECTION_STRING: "InstrumentationKey=mock",
      API_STORAGE_ACCOUNT: "mockapistorage",
      SITE_STORAGE_ACCOUNT: "mocksite",
    },
  });
  const azure = Object.assign(
    await installMockAzure(page, {
      appDisplayName: "Mock installer app",
      servicePrincipalCreated: true,
      rbacAssigned: true,
      entraRoleActions: mockAppRegistrationEntraActions,
    }),
    { domainVerified: false, domainPrimary: false }
  );
  await installAzureAuth(context);
  await page.addInitScript(
    ({ tenantId, subscriptionId, dns, company, coreGroup, privGroup, storageAccount }) => {
      sessionStorage.setItem("zeninstaller_arm_tenant_v2", tenantId);
      localStorage.setItem("zeninstaller_create_domain_result", JSON.stringify({ corpName: company, dnsName: dns, subscriptionId }));
      localStorage.setItem(
        "zeninstaller_infra_result",
        JSON.stringify({ corpName: company, subscriptionId, storageAccountName: storageAccount, stateResourceGroup: coreGroup })
      );
      localStorage.setItem(
        "zeninstaller_private_env_result",
        JSON.stringify({
          subscriptionId,
          siteStorageAccount: "mocksite",
          siteStorageGroup: privGroup,
          tenantId,
          installerClientId: "mock-installer-client",
        })
      );
    },
    {
      tenantId: mockTenantId,
      subscriptionId: mockSubscriptionId,
      dns: dnsName,
      company: companyCode,
      coreGroup: "zbcore-pwtests-rg",
      privGroup: privateGroup,
      storageAccount: "zbcorepwtestsstor",
    }
  );

  const writes: string[] = [];
  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const lower = path.toLowerCase();
    if (path === "/subscriptions" && request.method() === "GET") return route.fallback();
    if (/\/providers\/microsoft\.authorization\/permissions$/i.test(path)) {
      return route.fulfill({ json: { value: [{ actions: ["*"], notActions: [], dataActions: ["*"], notDataActions: [] }] } });
    }
    if (/\/providers\/microsoft\.authorization\/roleassignments$/i.test(path)) {
      const marker = "/providers/microsoft.authorization/roleassignments";
      const scope = path.slice(0, lower.indexOf(marker));
      const principalId = url.searchParams.get("$filter")?.match(/assignedTo\('([^']+)'\)/i)?.[1] ?? "mock-principal";
      return route.fulfill({
        json: {
          value: [
            {
              properties: {
                scope,
                principalId,
                roleDefinitionId: `/providers/Microsoft.Authorization/roleDefinitions/${mockReaderRoleId}`,
              },
            },
          ],
        },
      });
    }
    if (/\/providers\/microsoft\.authorization\/roledefinitions\/[^/]+$/i.test(path)) {
      return route.fulfill({ json: { properties: { permissions: [{ actions: ["*"], notActions: [], dataActions: ["*"], notDataActions: [] }] } } });
    }
    if (/^\/subscriptions\/[^/]+\/providers\/microsoft\.[^/]+$/i.test(path)) {
      return route.fulfill({ json: { registrationState: "Registered" } });
    }
    if (lower.endsWith("/config/appsettings/list") && request.method() === "POST") {
      return route.fulfill({ json: { properties: {} } });
    }
    if (lower.endsWith("/providers/microsoft.network/dnszones")) {
      return route.fulfill({
        json: {
          value: [
            {
              id: `/subscriptions/${mockSubscriptionId}/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Network/dnsZones/${dnsName}`,
              name: dnsName,
              properties: { nameServers: ["ns1.mock.azure-dns.test", "ns2.mock.azure-dns.test"] },
            },
          ],
        },
      });
    }
    if (/\/resources$/i.test(path)) {
      const match = decodeURIComponent(url.searchParams.get("$filter") ?? "").match(/name eq '([^']+)'/i);
      const name = match?.[1] ?? "mock-resource";
      return route.fulfill({
        json: {
          value: [
            {
              name,
              id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${privateGroup}/providers/Microsoft.Mock/resources/${name}`,
            },
          ],
        },
      });
    }
    if (lower.endsWith("/providers/microsoft.storage/storageaccounts")) {
      return route.fulfill({
        json: {
          value: [
            {
              name: "zbcorepwtestsstor",
              id: `/subscriptions/${mockSubscriptionId}/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Storage/storageAccounts/zbcorepwtestsstor`,
            },
            {
              name: "mocksite",
              id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${privateGroup}/providers/Microsoft.Storage/storageAccounts/mocksite`,
            },
            {
              name: "mockapistorage",
              id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${privateGroup}/providers/Microsoft.Storage/storageAccounts/mockapistorage`,
            },
          ],
        },
      });
    }
    if (request.method() !== "GET") {
      throw new Error(`Unexpected Azure write request blocked: ${request.method()} ${request.url()}`);
    }
    return route.fulfill({
      json: {
        id: path,
        properties: { provisioningState: "Succeeded" },
        identity: { principalId: "mock-function-principal" },
      },
    });
  });

  await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (path === "/v1.0/domains") {
      return route.fulfill({
        json: { value: azure.domainVerified ? [{ id: dnsName, isVerified: true, isDefault: azure.domainPrimary, isInitial: false }] : [] },
      });
    }
    if (path === `/v1.0/domains/${dnsName}`) {
      if (request.method() === "PATCH") {
        writes.push(`PATCH ${path}`);
        azure.domainPrimary = true;
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ json: { id: dnsName, isVerified: azure.domainVerified, isDefault: azure.domainPrimary } });
    }
    if (path === `/v1.0/domains/${dnsName}/verificationDnsRecords`) {
      return route.fulfill({ json: { value: [{ recordType: "Txt", text: "MS=mock-verification" }] } });
    }
    if (path === `/v1.0/domains/${dnsName}/verify` && request.method() === "POST") {
      writes.push(`POST ${path}`);
      azure.domainVerified = true;
      return route.fulfill({ json: { id: dnsName, isVerified: true, isDefault: false } });
    }
    if (path === "/v1.0/applications") {
      const filter = url.searchParams.get("$filter") ?? "";
      if (filter === "appId eq 'mock-pipeline-client'") return route.fulfill({ json: { value: [{ displayName: "zp-pwtests-pipeline" }] } });
      if (filter.startsWith("appId eq")) return route.fulfill({ json: { value: [{ displayName: "Mock installer app" }] } });
      if (filter.startsWith("displayName eq")) return route.fulfill({ json: { value: [{ appId: clientId, id: "mock-app-object" }] } });
    }
    if (path === "/v1.0/servicePrincipals") return route.fulfill({ json: { value: [{ id: "mock-principal" }] } });
    return route.fallback();
  });
  await page.route(`${GITHUB_API_URL}/**`, async (route) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(route.request().method())) {
      throw new Error(`Unexpected GitHub write request blocked: ${route.request().method()} ${route.request().url()}`);
    }
    return route.fallback();
  });

  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({
    account: "mock-user",
    repo: repoName,
    env: "PROD",
    tenant: mockTenantId,
    subscription: mockSubscriptionId,
  }).toString();
  await page.goto(url.toString());
  const card = page.locator("#card-dns_verify_v2");
  await expect(page.locator("#card-github_login_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  await expect(page.locator("#card-repo_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  await expect(page.locator("#card-azure_login_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  await expect(page.locator("#card-azure_subscription_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  await expect(page.locator("#card-azure_app_registration_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  await expect(page.locator("#card-title-core_infra_v2 .visually-hidden")).toHaveText("Complete", { timeout: 120_000 });
  await expandCard(card);
  await expect(card.getByRole("button", { name: "Verify domain now", exact: true })).toBeVisible({ timeout: 120_000 });
  if (snapshotStart) await expectSnapshot(page, card, testInfo, "start", viewportName);
  return { card, viewportName, github, writes, unexpectedRequests, azure };
}

async function installAzureAuth(context: BrowserContext) {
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
        getAllAccounts: () => [account], acquireTokenSilent: async () => ({ account, accessToken: "mock-token" }),
        loginRedirect: async () => { throw new Error("Unexpected authentication redirect in DNS mock"); },
        acquireTokenRedirect: async () => { throw new Error("Unexpected authentication redirect in DNS mock"); },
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
