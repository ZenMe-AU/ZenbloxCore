/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page } from "@playwright/test";
import JSZip from "jszip";
import { AZURE_MANAGEMENT_URL, CORP_URL, GITHUB_API_URL, MICROSOFT_GRAPH_URL } from "../../testInit";
import {
  installMockAzure,
  installMockGitHubV2,
  installRelayNetworkGuard,
  mockAppRegistrationEntraActions,
  mockReaderRoleId,
  mockServicePrincipalId,
  mockSubscriptionId,
  mockTenantId,
} from "../util/mockTestHelperV2.mts";

const clientId = "00000000-0000-0000-0000-000000000002";
const pipelineClientId = "mock-pipeline-client";
const repo = "mock-private";
const storage = "zeninstallerpvtwebmocksu";
const app = "zeninstaller-private-app-mocksu";
const group = "zp-pwtests-rg";
const coreGroup = "zbcore-pwtests-rg";
const role = "/providers/Microsoft.Authorization/roleDefinitions/mock-contributor";
const build = { version: "2.0.0", sha: "abcdef0123456789", runId: "101", artifactId: 2001, builtAt: 1800000000 };

// The core card verifies the saved resources and grants rather than trusting browser storage.
export async function preparePrivateMocks(page: Page, context: BrowserContext, options: { missingClient?: boolean } = {}) {
  await page.clock.install();
  const unexpected = await installRelayNetworkGuard(context);
  const github = await installMockGitHubV2(page, context, {
    repositoryName: repo,
    branches: ["main", "PROD"],
    initialVariables: {
      NAME: "pwtests",
      DNS: "pwtests.example.com",
      AZURE_LOCATION: "australiaeast",
      AZURE_CLIENT_ID: clientId,
      AZURE_PLAN_CLIENT_ID: clientId,
      AZURE_TENANT_ID: mockTenantId,
      AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
      VITE_AZURE_TENANT_ID: mockTenantId,
      TF_STATE_RESOURCE_GROUP: coreGroup,
      TF_STATE_STORAGE_ACCOUNT: "zbcorepwtestsstor",
      TF_STATE_CONTAINER: "terraformstate",
      VITE_AZURE_CLIENT_ID: clientId,
      SITE_STORAGE_ACCOUNT: storage,
      API_STORAGE_ACCOUNT: "zeninstallerpvtapimocksu",
      VITE_API_URL: `https://${app}.azurewebsites.net`,
      VITE_APPINSIGHTS_CONNECTION_STRING: "InstrumentationKey=mock",
      WEBPUBSUB_ENDPOINT: "zeninstaller-private-wpubsub-mocksu.webpubsub.azure.com",
      WEBPUBSUB_CLIENT_ID: pipelineClientId,
      WEBPUBSUB_TENANT_ID: mockTenantId,
      VITE_GITHUB_CLIENT_ID: options.missingClient ? "" : "mock-oauth-client",
      TF_VAR_IMAGE_GALLERY_NAME: "paw_gallery",
      TF_VAR_IMAGE_NAME: "PrivilegedWorkstation",
      TF_VAR_IMAGE_VERSION: "1.0",
      TF_VAR_BUILD_VM_SIZE: "Standard_D4s_v5",
      TF_VAR_PAW_LOCATION: "australiaeast",
      TF_VAR_HOST_POOL_NAME: "paw-hostpool",
      TF_VAR_PAW_GROUP: "PrivilegedAccounts",
    },
  });
  await installMockAzure(page, {
    appDisplayName: repo,
    servicePrincipalCreated: true,
    rbacAssigned: true,
    entraRoleActions: [
      ...mockAppRegistrationEntraActions,
      "microsoft.directory/applications/authentication/update",
      "microsoft.directory/domains/allProperties/allTasks",
    ],
  });
  await context.addInitScript(
    ({ tenant, subscription, client }) => {
      sessionStorage.setItem("zeninstaller_arm_tenant_v2", tenant);
      localStorage.setItem("zeninstaller_azure_result", JSON.stringify({ clientId: client, tenantId: tenant, subscriptionIds: [subscription] }));
    },
    { tenant: mockTenantId, subscription: mockSubscriptionId, client: clientId }
  );
  await page.route(/\/corp-src\/auth\/msal\.ts(?:\?.*)?$/, (route) =>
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
        tenantId: "${mockTenantId}", localAccountId: "mock-user", username: "mock@example.test",
        name: "Mock", tenantProfiles: new Map([["${mockTenantId}", {}]]) };
      const reject = async () => { throw new Error("Unexpected authentication redirect"); };
      export const getMsal = async () => ({ handleRedirectPromise: async () => null,
        getAllAccounts: () => [account], acquireTokenSilent: async () => ({ account, accessToken: "mock-token" }),
        loginRedirect: reject, acquireTokenRedirect: reject, clearCache: async () => {} });
      export const ensureScopeConsent = async () => false;
      export const getToken = async () => "mock-token";
      export const setActiveAzureIdentity = () => {};
      export const getMsToken = async () => "mock-token";
      export const requireMsToken = async () => "mock-token";
    `,
    })
  );
  await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "GET") {
      if (path === "/v1.0/applications" && new URL(request.url()).searchParams.get("$filter") === `appId eq '${pipelineClientId}'`)
        return route.fulfill({ json: { value: [{ displayName: "zp-pwtests-pipeline" }] } });
      if (path === "/v1.0/domains/pwtests.example.com") return route.fulfill({ json: { id: "pwtests.example.com", isVerified: true } });
      if (path === "/v1.0/me") return route.fulfill({ json: { id: "mock-user", userType: "Member", userPrincipalName: "mock@example.test" } });
      if (path === "/v1.0/policies/authenticationMethodsPolicy/authenticationMethodConfigurations/TemporaryAccessPass")
        return route.fulfill({ json: { state: "enabled" } });
      if (path === "/v1.0/users" || path === "/v1.0/groups" || path === "/v1.0/me/directReports/microsoft.graph.user")
        return route.fulfill({ json: { value: [] } });
      if (path === "/v1.0/organization")
        return route.fulfill({ json: { value: [{ assignedPlans: [], verifiedDomains: [{ name: "pwtests.example.com", isDefault: true }] }] } });
      if (path === "/v1.0/domains") return route.fulfill({ json: { value: [{ id: "pwtests.example.com", isVerified: true, isDefault: true }] } });
      if (
        path === "/v1.0/applications" ||
        path === "/v1.0/servicePrincipals" ||
        path.startsWith("/v1.0/roleManagement/") ||
        path.startsWith("/v1.0/me/transitiveMemberOf/") ||
        /\/federatedIdentityCredentials$/.test(path)
      )
        return route.fallback();
      if (path.endsWith("/appRoleAssignments") && request.method() === "GET")
        return route.fulfill({ json: { value: [{ appRoleId: "7e05723c-0bb0-42da-be95-ae9f08a6e53c" }] } });
    }
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });
  await page.routeWebSocket("**/*", (socket) => {
    if (new URL(socket.url()).host === new URL(CORP_URL).host) return socket.connectToServer();
    unexpected.push(`Unexpected WebSocket ${socket.url()}`);
    socket.close();
  });
  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (request.method() === "POST" && /\/config\/appsettings\/list$/i.test(path)) return route.fulfill({ json: { properties: {} } });
    if (request.method() === "POST" && /\/checknameavailability$/i.test(path)) return route.fulfill({ json: { nameAvailable: true } });
    if (request.method() !== "GET") {
      unexpected.push(`${request.method()} ${request.url()}`);
      return route.abort("blockedbyclient");
    }
    if (/^\/subscriptions\/[^/]+\/providers$/i.test(path))
      return route.fulfill({
        json: {
          value: [
            "Microsoft.OperationalInsights",
            "Microsoft.Insights",
            "Microsoft.Storage",
            "Microsoft.Network",
            "Microsoft.SignalRService",
            "Microsoft.Web",
          ].map((namespace) => ({ namespace, registrationState: "Registered" })),
        },
      });
    if (/\/providers\/Microsoft\.[^/]+$/i.test(path)) return route.fulfill({ json: { registrationState: "Registered" } });
    if (/\/providers\/Microsoft\.Compute\/skus$/i.test(path))
      return route.fulfill({
        json: {
          value: [{
            resourceType: "virtualMachines",
            name: "Standard_D4s_v5",
            capabilities: [
              { name: "CpuArchitectureType", value: "x64" },
              { name: "HyperVGenerations", value: "V1,V2" },
              { name: "TrustedLaunchDisabled", value: "False" },
              { name: "vCPUs", value: "4" },
              { name: "MemoryGB", value: "16" },
            ],
          }],
        },
      });
    if (/\/locations$/i.test(path))
      return route.fulfill({ json: { value: [{ name: "australiaeast", displayName: "Australia East", metadata: { regionType: "Physical" } }] } });
    if (/\/providers\/Microsoft\.Web\/georegions$/i.test(path))
      return route.fulfill({ json: { value: [{ name: "Australia East" }] } });
    if (/\/permissions$/i.test(path)) return route.fulfill({ json: { value: [{ actions: ["*"], notActions: [], dataActions: ["*"], notDataActions: [] }] } });
    if (/\/roleAssignments$/i.test(path)) {
      const principalId = /assignedTo\('([^']+)'\)/i.exec(url.searchParams.get("$filter") ?? "")?.[1] ?? mockServicePrincipalId;
      return route.fulfill({
        json: {
          value: [role, `/providers/Microsoft.Authorization/roleDefinitions/${mockReaderRoleId}`].map((id) => ({
            properties: {
              scope: `/subscriptions/${mockSubscriptionId}`,
              roleDefinitionId: id,
              principalId,
              principalType: "ServicePrincipal",
            },
          })),
        },
      });
    }
    if (/\/roleDefinitions\/[^/]+$/i.test(path))
      return route.fulfill({ json: { properties: { permissions: [{ actions: ["*"], notActions: [], dataActions: ["*"], notDataActions: [] }] } } });
    if (/\/providers\/Microsoft\.Storage\/storageAccounts$/i.test(path))
      return route.fulfill({
        json: {
          value: [
            ["zbcorepwtestsstor", coreGroup],
            [storage, group],
            ["zeninstallerpvtapimocksu", group],
          ].map(([name, resourceGroup]) => ({
            name,
            id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${resourceGroup}/providers/Microsoft.Storage/storageAccounts/${name}`,
            properties: { primaryEndpoints: { web: `https://${storage}.z1.web.core.windows.net/` } },
          })),
        },
      });
    if (/\/providers\/Microsoft\.Network\/dnszones$/i.test(path))
      return route.fulfill({
        json: {
          value: [
            {
              name: "pwtests.example.com",
              id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${coreGroup}/providers/Microsoft.Network/dnszones/pwtests.example.com`,
              properties: { nameServers: ["ns.example.test"] },
            },
          ],
        },
      });
    if (/\/subscriptions\/[^/]+\/resources$/i.test(path)) {
      const filter = url.searchParams.get("$filter") ?? "";
      const type = /resourceType eq '([^']+)'/i.exec(filter)?.[1];
      const name = /name eq '([^']+)'/i.exec(filter)?.[1];
      return route.fulfill({
        json: { value: type && name ? [{ name, id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${group}/providers/${type}/${name}` }] : [] },
      });
    }
    if (path.includes(`/storageAccounts/${storage}/blobServices/default/containers/`))
      return route.fulfill({
        json: { properties: { metadata: Object.fromEntries(Object.entries(metadata).map(([key, value]) => [key.replace("x-ms-meta-", ""), value])) } },
      });
    if (/\/resourceGroups\/[^/]+/i.test(path))
      return route.fulfill({
        json: { id: path, identity: { principalId: "mock-function-principal" }, properties: { provisioningState: "Succeeded", TXTRecords: [] } },
      });
    if (/\/(?:subscriptions|tenants)$/i.test(path)) return route.fallback();
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });

  const zip = await new JSZip().file("index.html", "<html>Mock private installer</html>").generateAsync({ type: "nodebuffer" });
  const dispatches: string[] = [];
  const uploads: string[] = [];
  let metadata: Record<string, string> = {};
  await page.route(`https://${storage}.blob.core.windows.net/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/$web" && url.searchParams.get("comp") === "metadata") {
      if (request.method() === "GET")
        return route.fulfill({ status: 200, headers: { ...metadata, "access-control-expose-headers": "x-ms-meta-version, x-ms-meta-sha, x-ms-meta-builtat" } });
      if (request.method() === "PUT") {
        metadata = Object.fromEntries(Object.entries(request.headers()).filter(([key]) => key.startsWith("x-ms-meta-")));
        return route.fulfill({ status: 200 });
      }
    }
    if (request.method() === "PUT" && url.pathname === "/$web/index.html") {
      uploads.push(request.postData() ?? "");
      return route.fulfill({ status: 201 });
    }
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });
  await page.route(`${GITHUB_API_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (request.method() === "GET" && path.endsWith("/deployments")) {
      const task = url.searchParams.get("task");
      const report =
        task === "build:frontend" && dispatches.includes("buildFrontend.yml")
          ? build
          : task === "deploy:initImageGallery" || task === "deploy:buildImage"
            ? { stage: task.slice("deploy:".length), deployStatus: "success", deployRunId: "old", deployedAt: 1800000000 }
            : task === "deploy:deployPaw" && dispatches.includes("deployPrivAvd.yml")
              ? { stage: "deployPaw", deployStatus: "success", deployRunId: "202", deployedAt: 1800000000 }
              : null;
      return route.fulfill({ json: report ? [{ created_at: "2099-01-01T00:00:00Z", payload: report }] : [] });
    }
    const workflow = /\/actions\/workflows\/([^/]+)\/dispatches$/.exec(path)?.[1];
    if (request.method() === "GET" && path.endsWith("/actions/workflows/deployPrivAvd.yml/runs")) return route.fulfill({ json: { workflow_runs: [] } });
    if (request.method() === "POST" && (workflow === "buildFrontend.yml" || workflow === "deployPrivAvd.yml")) {
      expect(request.postDataJSON()).toMatchObject({
        ref: "PROD",
        inputs: {
          github_env_name: "PROD",
          ...(workflow === "deployPrivAvd.yml" ? { dir: "deployPaw" } : {}),
        },
      });
      dispatches.push(workflow);
      return route.fulfill({ status: 204 });
    }
    if (request.method() === "GET" && path.endsWith("/actions/artifacts/2001/zip")) return route.fulfill({ contentType: "application/zip", body: zip });
    if (
      request.method() === "GET" &&
      (path === "/user" ||
        path === "/user/orgs" ||
        path === "/user/repos" ||
        path === `/repos/mock-user/${repo}` ||
        path === `/repos/mock-user/${repo}/branches` ||
        path.startsWith(`/repos/mock-user/${repo}/environments`) ||
        path.startsWith(`/repos/mock-user/${repo}/git/ref/`))
    )
      return route.fallback();
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });
  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({ account: "mock-user", repo, env: "PROD", tenant: mockTenantId, subscription: mockSubscriptionId }).toString();
  return { url: url.toString(), github, dispatches, uploads, unexpected };
}
