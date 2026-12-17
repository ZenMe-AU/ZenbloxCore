/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { getViewportName, test } from "../../../../../.playwright/viewportFixture.mjs";
import { expectSnapshot } from "../../../../../.playwright/testHelper.js";
import { CORP_URL, GITHUB_API_URL } from "../../testInit";
import { expandCard } from "../util/cardHelperV2.mts";
import { installMockAzure, installMockGitHubV2, installRelayNetworkGuard, mockTenantId, mockSubscriptionId } from "../util/mockTestHelperV2.mts";

test("Happy path", async ({ page, context }, testInfo) => {
  const { card, viewportName, github, azure, mockState, unexpectedRequests, pimWrites } = await prepare(page, context, testInfo);

  await test.step("Complete the administrator details", async () => {
    await card.getByRole("textbox", { name: "First name", exact: true }).fill("Alex");
    await card.getByRole("textbox", { name: "Surname", exact: true }).fill("Mock");
    await card.getByRole("textbox", { name: "Mobile number", exact: true }).fill("+61400000000");
    await card.getByRole("textbox", { name: "Employee ID", exact: true }).fill("mock-1234");
    await expect(card.getByRole("button", { name: "Create groups and admin accounts", exact: true })).toBeEnabled({ timeout: 30_000 });
    await expectSnapshot(page, card, testInfo, "valid-admin-details", viewportName);
  });

  await test.step("Create groups and accounts through mocked Graph and Azure APIs", async () => {
    await card.getByRole("button", { name: "Create groups and admin accounts", exact: true }).click();
    await expect(card.getByText("Running...", { exact: true })).toBeHidden({ timeout: 120_000 });
    await expect(card.getByRole("button", { name: "Start over" })).toBeVisible();
    await expect.poll(() => mockState.groups.size).toBe(4);
    await expect.poll(() => mockState.users.length).toBe(2);
    expect([...mockState.groups.keys()].sort()).toEqual(["BreakGlassUsers", "PrivilegedAccountApproved", "PrivilegedAccounts", "ResourceGroupDeployer"].sort());
    expect(mockState.users.map(({ userPrincipalName }) => userPrincipalName).sort()).toEqual(["Alex.Mock@example.test", "adm_Alex.Mock@example.test"]);
    expect(mockState.users.map(({ managerId }) => managerId)).toEqual(["mock-operator", "mock-user-1"]);
    expect([...mockState.memberships].sort()).toEqual(
      [
        `${mockState.groups.get("BreakGlassUsers")!.id}:mock-operator`,
        `${mockState.groups.get("PrivilegedAccountApproved")!.id}:mock-user-1`,
        `${mockState.groups.get("PrivilegedAccounts")!.id}:mock-operator`,
        `${mockState.groups.get("PrivilegedAccounts")!.id}:mock-user-2`,
      ].sort()
    );
    expect(mockState.roleAssignments).toBe(1);
    expect(mockState.graphWrites.filter((write) => write.startsWith("PUT /v1.0/users/"))).toHaveLength(2);
    expect(mockState.graphWrites.filter((write) => write.includes("/members/$ref"))).toHaveLength(4);
    expect(mockState.graphWrites).toContain("POST /v1.0/groups");
    expect(mockState.graphWrites).toContain("POST /v1.0/users");
    expect(azure.roleAssignmentWrites).toHaveLength(2);
    expect(github.variables).toEqual(expect.objectContaining({ AZURE_TENANT_ID: mockTenantId, AZURE_SUBSCRIPTION_ID: mockSubscriptionId }));
    await expect.poll(() => github.variables.TF_VAR_ENABLE_PIM).toBe("false");
    expect(pimWrites).toEqual([{ name: "TF_VAR_ENABLE_PIM", value: "false" }]);
    expect(unexpectedRequests).toEqual([]);
    await expectSnapshot(page, card, testInfo, "accounts-created", viewportName);
  });
  await expectSnapshot(page, card, testInfo, "end", viewportName);
});

test("Removes an extra row without submitting incomplete account details", async ({ page, context }, testInfo) => {
  const { card, viewportName } = await prepare(page, context, testInfo, true, false);
  await expect(card.getByRole("button", { name: "Create groups and admin accounts", exact: true })).toBeDisabled();
  await card.getByRole("button", { name: "Add user", exact: true }).click();
  await expect(card.getByText("2 to add", { exact: false })).toBeVisible();
  await card.getByRole("button", { name: "Remove user 2", exact: true }).click();
  await expect(card.getByText("1 to add · 1 incomplete", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Create groups and admin accounts", exact: true })).toBeDisabled();
  await expectSnapshot(page, card, testInfo, "incomplete-row-removed", viewportName);
});

test("Keeps admin actions blocked without Azure prerequisites", async ({ page, context }, testInfo) => {
  const { card, viewportName, unexpectedRequests } = await prepare(page, context, testInfo, false, false);
  await expect(card.getByRole("button", { name: "Add user", exact: true })).toHaveCount(0);
  await expect(card.getByText(/The following prerequisites are incomplete/i)).toBeVisible();
  expect(unexpectedRequests).toEqual([]);
  await expectSnapshot(page, card, testInfo, "azure-prerequisite-missing", viewportName);
});

async function prepare(page: Page, context: BrowserContext, testInfo: TestInfo, authenticated = true, snapshotStart = true) {
  const viewportName = getViewportName(testInfo);
  const repoName = `mock-admin-v2-${viewportName.toLowerCase()}`;
  const unexpectedRequests = await installRelayNetworkGuard(context);
  const github = await installMockGitHubV2(page, context, {
    repositoryName: repoName,
    branches: ["main", "PROD"],
    initialVariables: {
      AZURE_TENANT_ID: mockTenantId,
      AZURE_SUBSCRIPTION_ID: mockSubscriptionId,
      VITE_AZURE_TENANT_ID: mockTenantId,
      DNS: "example.test",
    },
  });
  const azure = await installMockAzure(page);
  const mockState = createAdminGraphState();
  const pimWrites: unknown[] = [];
  await installAdminGraphMock(page, mockState);
  await installAzureAuth(context, authenticated);
  await page.route(`${GITHUB_API_URL}/**`, async (route) => {
    const request = route.request();
    if (request.method() === "POST" && new URL(request.url()).pathname === `/repos/mock-user/${repoName}/environments/PROD/variables`) {
      const body = request.postDataJSON();
      expect(body).toEqual({ name: "TF_VAR_ENABLE_PIM", value: "false" });
      pimWrites.push(body);
      return route.fallback();
    }
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) {
      throw new Error(`Unexpected GitHub write request blocked: ${request.method()} ${request.url()}`);
    }
    return route.fallback();
  });
  await page.route(/\/corp-src\/api\/backend\.ts(?:\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    return route.fulfill({ response, body: source.replace("const url = import.meta.env.VITE_API_URL;", "const url = undefined;") });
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
  const card = page.locator("#card-create_admin_users_v2");
  await expandCard(card);
  if (authenticated) {
    await expect(page.locator("#card-title-azure_login_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
    await expect(page.locator("#card-title-azure_subscription_v2 svg[data-testid='CheckCircleIcon']")).toBeVisible({ timeout: 120_000 });
    await expect(card.getByRole("button", { name: "Add user", exact: true })).toBeVisible({ timeout: 120_000 });
  }
  if (snapshotStart) await expectSnapshot(page, card, testInfo, "start", viewportName);
  return { card, viewportName, github, azure, mockState, unexpectedRequests, pimWrites };
}

function createAdminGraphState() {
  return {
    groups: new Map<string, { id: string; displayName: string; description: string }>(),
    users: [] as Array<{ id: string; userPrincipalName: string; displayName: string; employeeId: string; managerId: string | null }>,
    memberships: new Set<string>(),
    roleAssignments: 0,
    graphWrites: [] as string[],
  };
}

async function installAdminGraphMock(page: Page, state: ReturnType<typeof createAdminGraphState>) {
  await page.route(/https:\/\/graph\.microsoft\.com\/v1\.0\/.*/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    const json = (body: unknown, status = 200) => route.fulfill({ json: body, status });
    const filter = url.searchParams.get("$filter") ?? "";
    if (method === "GET" && path === "/v1.0/tenants") return json({ value: [{ tenantId: mockTenantId, displayName: "Mock tenant" }] });
    if (method === "GET" && path === "/v1.0/organization") {
      return json({ value: [{ assignedPlans: [], verifiedDomains: [{ name: "example.test", isDefault: true, isInitial: false }] }] });
    }
    if (method === "GET" && path === "/v1.0/me") {
      return json({ id: "mock-operator", displayName: "Mock Operator", userPrincipalName: "operator@example.test" });
    }
    if (method === "GET" && path === "/v1.0/groups") {
      const name = filter.match(/displayName eq '([^']+)'/)?.[1];
      return json({ value: name ? [state.groups.get(name)].filter(Boolean) : [...state.groups.values()] });
    }
    if (method === "POST" && path === "/v1.0/groups") {
      const body = request.postDataJSON() as { displayName: string; description: string };
      const group = { id: `mock-group-${state.groups.size + 1}`, displayName: body.displayName, description: body.description };
      state.groups.set(group.displayName, group);
      state.graphWrites.push(`${method} ${path}`);
      return json(group, 201);
    }
    const groupUsers = path.match(/^\/v1\.0\/groups\/([^/]+)\/members\/microsoft\.graph\.user$/);
    if (method === "GET" && groupUsers) {
      const users = [{ id: "mock-operator", displayName: "Mock Operator", userPrincipalName: "operator@example.test" }, ...state.users];
      return json({ value: users.filter((user) => state.memberships.has(`${groupUsers[1]}:${user.id}`)) });
    }
    if (method === "GET" && path === "/v1.0/users") {
      const upn = filter.match(/userPrincipalName eq '([^']+)'/)?.[1];
      const employeeId = filter.match(/employeeId eq '([^']+)'/)?.[1];
      if (upn) return json({ value: state.users.filter((user) => user.userPrincipalName.toLowerCase() === upn.toLowerCase()) });
      if (employeeId) return json({ value: state.users.filter((user) => user.employeeId.toLowerCase() === employeeId.toLowerCase()) });
      const matching = state.users.filter((user) => {
        if (filter.includes("startswith(userPrincipalName,'adm_')")) return user.userPrincipalName.startsWith("adm_");
        if (filter.includes("employeeId in")) return true;
        return false;
      });
      return json({
        value: matching.map((user) => ({
          ...user,
          manager: state.users.find((manager) => manager.id === user.managerId)
            ? { id: user.managerId, displayName: state.users.find((manager) => manager.id === user.managerId)!.displayName }
            : null,
        })),
      });
    }
    if (method === "POST" && path === "/v1.0/users") {
      const body = request.postDataJSON() as { userPrincipalName: string; displayName: string; employeeId: string; passwordProfile?: { password?: string } };
      expect(body.passwordProfile?.password, "the app should provide a generated password to the mock only").toBeTruthy();
      const user = {
        id: `mock-user-${state.users.length + 1}`,
        userPrincipalName: body.userPrincipalName,
        displayName: body.displayName,
        employeeId: body.employeeId,
        managerId: null as string | null,
      };
      state.users.push(user);
      state.graphWrites.push(`${method} ${path}`);
      return json({ id: user.id, userPrincipalName: user.userPrincipalName }, 201);
    }
    const managerMatch = path.match(/^\/v1\.0\/users\/([^/]+)\/manager\/\$ref$/);
    if (method === "PUT" && managerMatch) {
      const managerId = (request.postDataJSON() as { "@odata.id": string })["@odata.id"].split("/").pop()!;
      const user = state.users.find((item) => item.id === managerMatch[1]);
      if (user) user.managerId = managerId;
      state.graphWrites.push(`${method} ${path}`);
      return route.fulfill({ status: 204 });
    }
    const checkMembership = path.match(/^\/v1\.0\/directoryObjects\/([^/]+)\/checkMemberGroups$/);
    if (method === "POST" && checkMembership) {
      const { groupIds } = request.postDataJSON() as { groupIds: string[] };
      return json({ value: groupIds.filter((groupId) => state.memberships.has(`${groupId}:${checkMembership[1]}`)) });
    }
    const addMembership = path.match(/^\/v1\.0\/groups\/([^/]+)\/members\/\$ref$/);
    if (method === "POST" && addMembership) {
      const memberId = (request.postDataJSON() as { "@odata.id": string })["@odata.id"].split("/").pop()!;
      state.memberships.add(`${addMembership[1]}:${memberId}`);
      state.graphWrites.push(`${method} ${path}`);
      return route.fulfill({ status: 204 });
    }
    if (path === "/v1.0/policies/authenticationMethodsPolicy/authenticationMethodConfigurations/Fido2" && method === "GET") {
      return json({ state: "enabled" });
    }
    if (path === "/v1.0/roleManagement/directory/roleAssignments" && method === "GET") return json({ value: [] });
    if (path === "/v1.0/roleManagement/directory/roleAssignments" && method === "POST") {
      state.roleAssignments += 1;
      state.graphWrites.push(`${method} ${path}`);
      return json({}, 201);
    }
    if (method === "GET") return json({ value: [] });
    throw new Error(`Unexpected Graph write request blocked: ${method} ${request.url()}`);
  });
}

async function installAzureAuth(context: BrowserContext, authenticated: boolean) {
  await context.addInitScript((tenantId) => sessionStorage.setItem("zeninstaller_arm_tenant_v2", tenantId), mockTenantId);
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
        loginRedirect: async () => { throw new Error("Unexpected authentication redirect in admin-users mock"); },
        acquireTokenRedirect: async () => { throw new Error("Unexpected authentication redirect in admin-users mock"); },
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
