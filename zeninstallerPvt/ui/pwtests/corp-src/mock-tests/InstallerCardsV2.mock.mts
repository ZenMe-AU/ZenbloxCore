/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { createHash } from "node:crypto";
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { AZURE_MANAGEMENT_URL, CORP_URL, GITHUB_API_URL, MICROSOFT_GRAPH_URL } from "../../testInit";
import {
  installMockAzure,
  installMockGitHubV2,
  installRelayNetworkGuard,
  mockAppRegistrationEntraActions,
  mockServicePrincipalId,
  mockSubscriptionId,
  mockTenantId,
} from "../util/mockTestHelperV2.mts";

const clientId = "00000000-0000-0000-0000-000000000002";
const accountId = "123456789012";
const repo = "mock-installer-cards";
const cert = Buffer.from("mock certificate").toString("base64");
const thumbprint = createHash("sha1").update(Buffer.from(cert, "base64")).digest("hex");
const groupIds: Record<string, string> = {
  PrivilegedAccounts: "group-privileged",
  PrivilegedAccountApproved: "group-approved",
  ResourceGroupDeployer: "group-deployer",
  BreakGlassUsers: "group-break-glass",
};
const mockApplicationReadAllPermissionId = "9a5d68dd-52b0-4cc2-bd40-abcf44ac3a30";
const mockAwsRoleClaim = (accountId: string, tenantId: string, access: "admin" | "readonly") =>
  `arn:aws:iam::${accountId}:role/zeninstaller-entra-${access}-${tenantId},arn:aws:iam::${accountId}:saml-provider/zeninstaller-entra-${tenantId}`;

type Options = {
  awsReady?: boolean;
  galleryReady?: boolean;
  awsAccountId?: string;
  roleArn?: string;
  emptyLocations?: boolean;
};

// These are API responses and saved results, not card lifecycle overrides: each prerequisite
// still performs its own completion and access checks.
export async function prepareInstallerCards(page: Page, context: BrowserContext, options: Options = {}) {
  const unexpected = await installRelayNetworkGuard(context);
  const writes: Array<{ method: string; path: string; body: unknown }> = [];
  const dispatches: Array<{ ref: string; inputs: { dir: string; github_env_name: string; session_id: string } }> = [];
  let awsExists = options.awsReady ?? false;
  let hasCert = awsExists;
  let claims: unknown = awsExists
    ? [
        mockAwsRoleClaim(accountId, mockTenantId, "admin"),
        mockAwsRoleClaim(accountId, mockTenantId, "readonly"),
        `oid:${groupIds.PrivilegedAccounts}`,
      ]
    : {};
  const reports = new Set(options.galleryReady ? ["initImageGallery"] : []);
  const github = await installMockGitHubV2(page, context, {
    repositoryName: repo,
    branches: ["main", "PROD"],
    initialVariables: {
      NAME: "pwtests",
      DNS: "pwtests.example.com",
      AZURE_LOCATION: "australiaeast",
      AZURE_TENANT_ID: mockTenantId,
      VITE_AZURE_TENANT_ID: mockTenantId,
      AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
      AZURE_CLIENT_ID: clientId,
      AZURE_PLAN_CLIENT_ID: clientId,
      VITE_AZURE_CLIENT_ID: clientId,
      SITE_STORAGE_ACCOUNT: "mocksite",
      TF_STATE_RESOURCE_GROUP: "zbcore-pwtests-rg",
      TF_STATE_STORAGE_ACCOUNT: "zbcorepwtestsstor",
      TF_STATE_CONTAINER: "terraformstate",
      API_STORAGE_ACCOUNT: "mockapi",
      WEBPUBSUB_ENDPOINT: "mockrelay.webpubsub.azure.com",
      WEBPUBSUB_CLIENT_ID: "mock-pipeline-client",
      WEBPUBSUB_TENANT_ID: mockTenantId,
      VITE_API_URL: "https://mock-api.example.com",
      VITE_APPINSIGHTS_CONNECTION_STRING: "InstrumentationKey=mock",
      TF_VAR_IMAGE_GALLERY_NAME: "paw_gallery",
      TF_VAR_IMAGE_NAME: "PrivilegedWorkstation",
      TF_VAR_IMAGE_PUBLISHER: "Zenblox",
      TF_VAR_IMAGE_OFFER: "PrivilegedWorkstation",
      TF_VAR_IMAGE_SKU: "paw-win11-tl",
      TF_VAR_IMAGE_VERSION: "1.0",
      TF_VAR_BUILD_VM_SIZE: "Standard_D4s_v5",
      TF_VAR_PAW_LOCATION: "australiaeast",
      AWS_ACCOUNT_ID: options.awsAccountId ?? accountId,
      ...(options.roleArn ? { AWS_ROLE_ARN: options.roleArn } : {}),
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
    ({ clientId: id, tenant, subscription }) => {
      localStorage.setItem("zeninstaller_azure_result", JSON.stringify({ clientId: id, tenantId: tenant, subscriptionIds: [subscription] }));
      sessionStorage.setItem("zeninstaller_arm_tenant_v2", tenant);
    },
    { clientId, tenant: mockTenantId, subscription: mockSubscriptionId }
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
        tenantId: "${mockTenantId}", localAccountId: "mock-user", username: "mock-user@example.com",
        name: "Mock Azure User", tenantProfiles: new Map([["${mockTenantId}", {}]]) };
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

  await page.route(`${GITHUB_API_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    if (method === "GET" && path.endsWith("/deployments")) {
      const dir = (url.searchParams.get("task") ?? "").replace(/^deploy:/, "");
      return route.fulfill({
        json: reports.has(dir)
          ? [
              {
                created_at: "2026-01-01T00:00:00Z",
                payload: { stage: dir, deployStatus: "success", deployRunId: 123 },
              },
            ]
          : [],
      });
    }
    if (method === "GET" && path.endsWith("/actions/workflows/deployPrivAvd.yml/runs")) return route.fulfill({ json: { workflow_runs: [] } });
    if (method === "POST" && path.endsWith("/actions/workflows/deployPrivAvd.yml/dispatches")) {
      const body = request.postDataJSON() as { ref: string; inputs: { dir: string; github_env_name: string; session_id: string } };
      dispatches.push(body);
      reports.add(body.inputs.dir);
      return route.fulfill({ status: 204 });
    }
    if (
      method === "GET" &&
      (path === "/user" ||
        path === "/user/orgs" ||
        path === "/user/repos" ||
        path === `/repos/mock-user/${repo}` ||
        path === `/repos/mock-user/${repo}/branches` ||
        path.startsWith(`/repos/mock-user/${repo}/environments`) ||
        path.startsWith(`/repos/mock-user/${repo}/git/ref/`))
    )
      return route.fallback();
    if (method === "DELETE" && path.startsWith(`/repos/mock-user/${repo}/environments/PROD/variables/`)) {
      const name = decodeURIComponent(path.slice(path.lastIndexOf("/") + 1));
      delete github.variables[name];
      return route.fulfill({ status: 204 });
    }
    if (["POST", "PATCH"].includes(method) && path.startsWith(`/repos/mock-user/${repo}/environments/PROD/variables`)) {
      const body = request.postDataJSON() as { name?: string; value?: string };
      if (["AWS_ACCOUNT_ID", "AWS_ROLE_ARN", "TF_VAR_IMAGE_VERSION", "TF_VAR_PAW_LOCATION"].includes(body.name ?? "")) {
        writes.push({ method, path, body });
        return route.fallback();
      }
    }
    unexpected.push(`${method} ${request.url()}`);
    return route.abort("blockedbyclient");
  });

  await page.route(`${MICROSOFT_GRAPH_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    const filter = url.searchParams.get("$filter") ?? "";
    if (method === "GET" && path === "/v1.0/applications" && filter === "appId eq 'mock-pipeline-client'")
      return route.fulfill({ json: { value: [{ displayName: "zp-pwtests-pipeline" }] } });
    if (method === "POST" && path === "/v1.0/directoryObjects/getByIds") {
      expect(request.postDataJSON()).toMatchObject({ types: ["user", "group"] });
      return route.fulfill({ json: { value: [] } });
    }
    if (method === "GET" && ["/v1.0/identity/conditionalAccess/policies", "/v1.0/devices"].includes(path))
      return route.fulfill({ json: { value: [] } });
    if (method === "GET" && path === "/v1.0/policies/authenticationMethodsPolicy/authenticationMethodConfigurations/TemporaryAccessPass")
      return route.fulfill({ json: { state: "enabled" } });
    if (method === "GET" && /^\/v1\.0\/groups\/[^/]+\/members\/microsoft\.graph\.user$/.test(path))
      return route.fulfill({ json: { value: [] } });
    if (method === "GET" && path === "/v1.0/groups") {
      const name = /displayName eq '([^']+)'/.exec(filter)?.[1] ?? "";
      return route.fulfill({ json: { value: groupIds[name] ? [{ id: groupIds[name], displayName: name }] : [] } });
    }
    if (method === "POST" && path === "/v1.0/me/checkMemberGroups") return route.fulfill({ json: { value: [] } });
    if (method === "GET" && path === `/v1.0/servicePrincipals/${mockServicePrincipalId}/appRoleAssignments`) {
      return route.fulfill({ json: { value: [{ appRoleId: mockApplicationReadAllPermissionId }] } });
    }
    if (method === "GET" && path === "/v1.0/users") return route.fulfill({ json: { value: [] } });
    if (method === "GET" && path === "/v1.0/me") return route.fulfill({ json: { id: "mock-user", userType: "Member", userPrincipalName: "mock@example.com" } });
    if (method === "GET" && path === "/v1.0/me/directReports/microsoft.graph.user") return route.fulfill({ json: { value: [] } });
    if (method === "GET" && path === "/v1.0/organization") {
      return route.fulfill({ json: { value: [{ assignedPlans: [], verifiedDomains: [{ name: "pwtests.example.com", isDefault: true }] }] } });
    }
    if (method === "GET" && path === "/v1.0/domains/pwtests.example.com") return route.fulfill({ json: { id: "pwtests.example.com", isVerified: true } });
    if (method === "GET" && path === "/v1.0/domains")
      return route.fulfill({ json: { value: [{ id: "pwtests.example.com", isVerified: true, isDefault: true, isInitial: false }] } });
    if (method === "GET" && path === "/v1.0/applications" && filter === "displayName eq 'AWS Admin Console'")
      return route.fulfill({ json: { value: awsExists ? [{ id: "aws-app", appId: "aws-client" }] : [] } });
    if (method === "GET" && path === "/v1.0/servicePrincipals" && filter === "appId eq 'aws-client'")
      return route.fulfill({ json: { value: awsExists ? [{ id: "aws-sp" }] : [] } });
    if (method === "GET" && path === "/v1.0/applicationTemplates") return route.fulfill({ json: { value: [{ id: "aws-template" }] } });
    if (method === "POST" && path === "/v1.0/applicationTemplates/aws-template/instantiate") {
      writes.push({ method, path, body: request.postDataJSON() });
      awsExists = true;
      return route.fulfill({ json: { application: { id: "aws-app" }, servicePrincipal: { id: "aws-sp" } } });
    }
    if (path === "/v1.0/servicePrincipals/aws-sp" && method === "GET") {
      if (url.searchParams.get("$select") === "appRoles") return route.fulfill({ json: { appRoles: [{ id: "aws-role", displayName: "msiam_access" }] } });
      return route.fulfill({
        json: hasCert
          ? {
              preferredTokenSigningKeyThumbprint: thumbprint,
              keyCredentials: [{ usage: "Verify", key: cert }],
            }
          : {},
      });
    }
    if (path === "/v1.0/servicePrincipals/aws-sp/addTokenSigningCertificate" && method === "POST") {
      writes.push({ method, path, body: request.postDataJSON() });
      hasCert = true;
      return route.fulfill({ json: { key: cert, thumbprint } });
    }
    if (path === "/v1.0/servicePrincipals/aws-sp/appRoleAssignedTo") {
      if (method === "GET") return route.fulfill({ json: { value: [] } });
      if (method === "POST") {
        writes.push({ method, path, body: request.postDataJSON() });
        return route.fulfill({ status: 201, json: {} });
      }
    }
    if (path === "/beta/servicePrincipals/aws-sp/claimsPolicy") {
      if (method === "GET") return route.fulfill({ json: claims });
      if (method === "PUT") {
        claims = request.postDataJSON();
        writes.push({ method, path, body: claims });
        return route.fulfill({ json: {} });
      }
    }
    if (method === "PATCH" && ["/v1.0/servicePrincipals/aws-sp", "/v1.0/applications/aws-app"].includes(path)) {
      writes.push({ method, path, body: request.postDataJSON() });
      return route.fulfill({ status: 204 });
    }
    if (
      method === "GET" &&
      (path === "/v1.0/applications" ||
        path === "/v1.0/servicePrincipals" ||
        path.startsWith("/v1.0/roleManagement/") ||
        path.startsWith("/v1.0/me/transitiveMemberOf/") ||
        /\/federatedIdentityCredentials$/.test(path))
    )
      return route.fallback();
    unexpected.push(`${method} ${request.url()}`);
    return route.abort("blockedbyclient");
  });

  await page.route(`${AZURE_MANAGEMENT_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const lower = path.toLowerCase();
    const method = request.method();
    if (method === "GET" && (lower.endsWith("/subscriptions") || lower.endsWith("/tenants"))) return route.fallback();
    if (method === "GET" && /^\/subscriptions\/[^/]+\/providers$/i.test(path))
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
    if (method === "GET" && lower.includes("/providers/microsoft.authorization/permissions"))
      return route.fulfill({ json: { value: [{ actions: ["*"], notActions: [], dataActions: ["*"], notDataActions: [] }] } });
    if (method === "GET" && lower.endsWith("/roleassignments")) {
      const principal = /assignedTo\('([^']+)'\)/i.exec(url.searchParams.get("$filter") ?? "")?.[1] ?? mockServicePrincipalId;
      return route.fulfill({
        json: {
          value: [
            {
              properties: {
                principalId: principal,
                principalType: "ServicePrincipal",
                scope: path.slice(0, lower.indexOf("/providers/microsoft.authorization/roleassignments")),
                roleDefinitionId: "/providers/Microsoft.Authorization/roleDefinitions/acdd72a7-3385-48ef-bd42-f606fba81ae7",
              },
            },
          ],
        },
      });
    }
    if (method === "GET" && lower.includes("/roledefinitions/"))
      return route.fulfill({ json: { properties: { permissions: [{ actions: ["*"], notActions: [], dataActions: ["*"], notDataActions: [] }] } } });
    if (method === "GET" && lower.endsWith("/locations"))
      return route.fulfill({
        json: {
          value: options.emptyLocations ? [] : [{ name: "australiaeast", displayName: "Australia East", metadata: { regionType: "Physical" } }],
        },
      });
    if (method === "GET" && lower.endsWith("/providers/microsoft.web/georegions"))
      return route.fulfill({ json: { value: [{ name: "Australia East" }] } });
    if (method === "GET" && lower.endsWith("/providers/microsoft.compute/skus"))
      return route.fulfill({
        json: {
          value: [{
            resourceType: "virtualMachines",
            name: "Standard_D4s_v5",
            capabilities: [
              { name: "vCPUs", value: "4" },
              { name: "MemoryGB", value: "16" },
              { name: "HyperVGenerations", value: "V1,V2" },
            ],
          }],
        },
      });
    if (method === "GET" && /\/providers\/microsoft\.[^/]+$/i.test(path)) return route.fulfill({ json: { registrationState: "Registered" } });
    if (method === "GET" && lower.endsWith("/resources")) {
      const type = /resourceType eq '([^']+)'/.exec(url.searchParams.get("$filter") ?? "")?.[1];
      const name = /name eq '([^']+)'/.exec(url.searchParams.get("$filter") ?? "")?.[1];
      const group = name === "zbcorepwtestsstor" ? "zbcore-pwtests-rg" : "zp-pwtests-rg";
      return route.fulfill({
        json: { value: type && name ? [{ name, id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${group}/providers/${type}/${name}` }] : [] },
      });
    }
    if (method === "GET" && lower.endsWith("/providers/microsoft.storage/storageaccounts")) {
      return route.fulfill({
        json: {
          value: ["zbcorepwtestsstor", "mocksite", "mockapi"].map((name) => ({
            name,
            id: `/subscriptions/${mockSubscriptionId}/resourceGroups/${name === "zbcorepwtestsstor" ? "zbcore-pwtests-rg" : "zp-pwtests-rg"}/providers/Microsoft.Storage/storageAccounts/${name}`,
          })),
        },
      });
    }
    if (method === "GET" && lower.endsWith("/providers/microsoft.network/dnszones"))
      return route.fulfill({
        json: {
          value: [
            {
              name: "pwtests.example.com",
              id: `/subscriptions/${mockSubscriptionId}/resourceGroups/zbcore-pwtests-rg/providers/Microsoft.Network/dnsZones/pwtests.example.com`,
            },
          ],
        },
      });
    if (method === "GET" && lower.startsWith(`/subscriptions/${mockSubscriptionId.toLowerCase()}/resourcegroups/`))
      return route.fulfill({
        json: { id: path, identity: { principalId: "mock-function-principal" }, properties: { provisioningState: "Succeeded", TXTRecords: [] } },
      });
    if (method === "POST" && /\/sites\/[^/]+\/config\/appsettings\/list$/i.test(path)) return route.fulfill({ json: { properties: {} } });
    if (method === "POST" && lower.endsWith("/checknameavailability")) return route.fulfill({ json: { nameAvailable: true } });
    unexpected.push(`${method} ${request.url()}`);
    return route.abort("blockedbyclient");
  });

  await page.route(/\/terminal\/(?:register|negotiate|session\/)/, (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path.endsWith("/terminal/register")) return route.fulfill({ status: 200, json: {} });
    if (request.method() === "POST" && path.endsWith("/terminal/negotiate"))
      return route.fulfill({ json: { url: "wss://mock.webpubsub.azure.com/client/hubs/terminal" } });
    if (request.method() === "DELETE" && path.includes("/terminal/session/")) return route.fulfill({ status: 204 });
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort("blockedbyclient");
  });
  await page.routeWebSocket("**/*", (socket) => {
    if (new URL(socket.url()).host === new URL(CORP_URL).host) return socket.connectToServer();
    unexpected.push(`Unexpected WebSocket ${socket.url()}`);
    socket.close();
  });
  await page.routeWebSocket("wss://mock.webpubsub.azure.com/**", (socket) => {
    socket.send(JSON.stringify({ type: "system", event: "connected" }));
    socket.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type?: string };
      if (message.type === "joinGroup") socket.send(JSON.stringify({ type: "ack", ackId: 1, success: true }));
    });
  });

  const url = new URL(CORP_URL);
  url.search = new URLSearchParams({ account: "mock-user", repo, env: "PROD", tenant: mockTenantId, subscription: mockSubscriptionId }).toString();
  await page.goto(url.toString());
  for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2"]) {
    await expect(page.locator(`#card-title-${id} .visually-hidden`), `${id} must be complete`).toHaveText("Complete", { timeout: 60_000 });
  }
  return { github, writes, dispatches, unexpected };
}
