/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi, type MockInstance } from "vitest";
import { createAppContext } from "../../../appContext";
import { DIRECTORY_ROLE_IDS } from "../../../config/azureConfig";
import { cardId } from "../stateMachine";
import { useCreateAdminUsersV2, type UseCreateAdminUsersV2 } from "../useCreateAdminUsersV2";

const { mocks, githubVariables } = vi.hoisted(() => ({
  mocks: {
    getGroupByName: vi.fn(),
    createGroup: vi.fn(),
    isGroupMember: vi.fn(),
    addGroupMember: vi.fn(),
    removeGroupMember: vi.fn(),
    listGroupUsers: vi.fn(),
    ensureDirectoryRoleAssignment: vi.fn(),
    ensureDirectoryRoleEligibility: vi.fn(),
    ensureFido2Enabled: vi.fn(),
    ensureRbacRoleEligibility: vi.fn(),
    ensureRbacRoleAtScope: vi.fn(),
    hasRbacRoleAtScope: vi.fn(),
    getUserByUpn: vi.fn(),
    createUser: vi.fn(),
    getEntraLicence: vi.fn(),
    listVerifiedDomainsViaOrganization: vi.fn(),
    listAdminPairs: vi.fn(),
    getUserManagerId: vi.fn(),
    setUserManager: vi.fn(),
    updateUser: vi.fn(),
    listUsersByEmployeeId: vi.fn(),
    getSignedInUser: vi.fn(),
    ensureCardResourceAccess: vi.fn(),
  },
  // The corp domain comes from the GitHub environment's variables.
  githubVariables: { values: {} as Record<string, string>, api: { createVariable: vi.fn(), updateVariable: vi.fn() } },
}));

vi.mock("../../../api/azureGraph", () => ({ ...mocks, searchUsers: vi.fn() }));
vi.mock("../../../hooks/util/useAzureAccessCheck", async (importOriginal) => ({ ...await importOriginal<object>(), ensureCardResourceAccess: mocks.ensureCardResourceAccess }));
vi.mock("../../../api/azureArm", async (importOriginal) => ({
  ...await importOriginal<object>(),
  ensureRbacRoleAtScope: mocks.ensureRbacRoleAtScope,
  hasRbacRoleAtScope: mocks.hasRbacRoleAtScope,
  ensureRbacRoleEligibility: mocks.ensureRbacRoleEligibility,
}));
vi.mock("../../../config/azureConfig", async (importOriginal) => ({ ...await importOriginal<object>(), AZURE_CLIENT_ID: "this-app" }));
vi.mock("../../../logic/password", () => ({ generateRandomPassword: () => "pw" }));
vi.mock("../../../hooks/useGithubVariablesV2", () => ({
  useGithubVariablesV2: () => ({
    values: githubVariables.values,
    loading: false,
    api: githubVariables.api,
    target: { account: { login: "org", id: 1 }, repository: { name: "repo" }, environment: { name: "dev" } },
    onConfirmed: (key: string, value: string) => { githubVariables.values = { ...githubVariables.values, [key]: value }; },
  }),
}));

async function render(store: ReturnType<typeof createAppContext>) {
  let latest: UseCreateAdminUsersV2 | undefined;
  const states: string[] = [];
  function Harness() {
    latest = useCreateAdminUsersV2(store);
    states.push(latest.baseCardContext.stateMachine!.currentState);
    return null;
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  return { card: () => latest!, states, unmount: () => act(async () => root.unmount()) };
}

function completePrerequisites(store: ReturnType<typeof createAppContext>) {
  const complete = { currentBaseCardStatus: "complete", currentStatus: "complete" } as const;
  store.update("azure_login_v2", { ...complete, title: "Azure login 2", azureTenantId: "tenant-1", azureAccount: { homeAccountId: "home-1", tenantId: "tenant-1" } as never });
  store.update("azure_subscription_v2", { ...complete, title: "Subscription 2", azureSubscription: { id: "sub-1", displayName: "Sub", tenantId: "tenant-1" } });
}

const ann = { givenName: "Ann", surname: "Lee", mobile: "+61 400 000 001", employeeId: "E001" };

// Every move the derived lifecycle makes in any test is one the state graph lists.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  vi.clearAllMocks();
  warn = vi.spyOn(console, "warn");
  githubVariables.values = {};
  githubVariables.api.createVariable.mockResolvedValue(undefined);
  githubVariables.api.updateVariable.mockResolvedValue(undefined);
  mocks.ensureCardResourceAccess.mockResolvedValue(undefined);
  // Only PrivilegedAccounts is missing; created groups exist from then on.
  const existing = new Set(["PrivilegedAccountApproved", "ResourceGroupDeployer", "BreakGlassUsers"]);
  mocks.getGroupByName.mockImplementation(async (_account, name: string) => (existing.has(name) ? { id: `id-${name}`, displayName: name, description: "" } : null));
  mocks.createGroup.mockImplementation(async (_account, params: { displayName: string }) => {
    existing.add(params.displayName);
    return { id: `id-${params.displayName}`, displayName: params.displayName, description: "" };
  });
  mocks.isGroupMember.mockResolvedValue(false);
  mocks.addGroupMember.mockResolvedValue(undefined);
  mocks.removeGroupMember.mockResolvedValue(undefined);
  mocks.listGroupUsers.mockResolvedValue([]);
  mocks.ensureDirectoryRoleAssignment.mockResolvedValue("created");
  mocks.ensureRbacRoleAtScope.mockResolvedValue("exists");
  mocks.ensureFido2Enabled.mockResolvedValue(true);
  mocks.getUserByUpn.mockResolvedValue(null);
  mocks.createUser.mockImplementation(async (_account, params: { userPrincipalName: string }) => ({ id: `u-${params.userPrincipalName}`, userPrincipalName: params.userPrincipalName }));
  mocks.getEntraLicence.mockResolvedValue("p1");
  mocks.listVerifiedDomainsViaOrganization.mockResolvedValue([
    { name: "corp.onmicrosoft.com", isDefault: true, isInitial: true },
    { name: "corp.com", isDefault: false, isInitial: false },
  ]);
  mocks.listAdminPairs.mockResolvedValue([]);
  mocks.getUserManagerId.mockResolvedValue(null);
  mocks.setUserManager.mockResolvedValue(undefined);
  mocks.listUsersByEmployeeId.mockResolvedValue([]);
  mocks.getSignedInUser.mockResolvedValue({ id: "me", displayName: "Max Ng", userPrincipalName: "max@corp.com" });
});
afterEach(() => {
  const offGraph = warn.mock.calls.filter(([message]) => String(message).includes("is not in stateGraph"));
  warn.mockRestore();
  expect(offGraph).toEqual([]);
});

it("returns the two-key card shape and stays blocked until Azure login 2 and the subscription are complete", async () => {
  const store = createAppContext();
  const { card, unmount } = await render(store);
  try {
    expect(Object.keys(card())).toEqual(["baseCardContext", "privateContext"]);
    expect(card().baseCardContext).toMatchObject({ cardId, lifecycle: "blocked" });
    expect(card().baseCardContext.unmetCardPrerequisites).toEqual(["azure_login_v2", "azure_subscription_v2"]);
    expect(card().privateContext.canRun).toBe(false);
    expect(mocks.getGroupByName).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it("checks Entra, creates the missing group and an admin, then is complete", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "1 of 4 groups missing" }));
    // No DNS variable: new accounts use the tenant's primary domain.
    expect(card().privateContext.defaultDomain).toBe("corp.onmicrosoft.com");
    act(() => card().privateContext.updateAdmin(card().privateContext.admins[0].key, { ...ann, mobile: "11" }));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));

    await act(async () => card().privateContext.run());
    expect(card().privateContext.steps.filter((step) => step.status === "error")).toEqual([]);
    expect(mocks.createGroup).toHaveBeenCalledTimes(1);
    expect(mocks.createUser.mock.calls.map((call) => call[1].userPrincipalName)).toEqual(["Ann.Lee@corp.onmicrosoft.com", "adm_Ann.Lee@corp.onmicrosoft.com"]);
    expect(mocks.createUser.mock.calls.every((call) => call[1].mobilePhone === "11")).toBe(true);
    expect(mocks.addGroupMember).toHaveBeenCalledWith(expect.anything(), "id-PrivilegedAccounts", "me", "tenant-1");
    // Adds the signed-in user by default.
    expect(mocks.addGroupMember).toHaveBeenCalledWith(expect.anything(), "id-BreakGlassUsers", "me", "tenant-1");
    expect(card().privateContext.steps.find((step) => step.id === "break-glass")).toMatchObject({ label: "Add max@corp.com to BreakGlassUsers", status: "done" });
    expect(card().privateContext.steps.find((step) => step.label === "Create Ann.Lee@corp.onmicrosoft.com")?.detail)
      .toContain("added Max Ng to PrivilegedAccounts");
    expect(card().privateContext.steps.find((step) => step.label === "Create adm_Ann.Lee@corp.onmicrosoft.com")?.detail)
      .not.toContain("added Max Ng to PrivilegedAccounts");
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "Admin groups are in Entra" }));
    expect(card().privateContext.admins).toEqual([]);
    expect(card().privateContext.waitingAdmins.map((admin) => admin.status)).toEqual(["preparing"]);
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "complete" });
  } finally {
    await unmount();
  }
});

it("reports when the selected manager is already in PrivilegedAccounts", async () => {
  mocks.isGroupMember.mockImplementation(async (_account, groupId: string, memberId: string) => groupId === "id-PrivilegedAccounts" && memberId === "manager");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("ready"));
    act(() => card().privateContext.updateAdmin(card().privateContext.admins[0].key, {
      ...ann, manager: { kind: "entra", id: "manager", displayName: "Other Manager", userPrincipalName: "manager@corp.com" },
    }));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(card().privateContext.steps.find((step) => step.label === "Create Ann.Lee@corp.onmicrosoft.com")?.detail)
      .toContain("Other Manager already a member of PrivilegedAccounts");
    expect(mocks.addGroupMember).not.toHaveBeenCalledWith(expect.anything(), "id-PrivilegedAccounts", "manager", "tenant-1");
  } finally {
    await unmount();
  }
});

it("asks for a year when a role's PIM policy refuses a permanent eligibility", async () => {
  mocks.getEntraLicence.mockResolvedValue("p2");
  mocks.ensureDirectoryRoleEligibility.mockResolvedValue("created");
  mocks.ensureRbacRoleEligibility.mockImplementation(async (...args: unknown[]) => (args[5] ? "created" : "permanentRefused"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.usePim).toBe(true));
    act(() => card().privateContext.removeAdmin(card().privateContext.admins[0].key));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    const yearLong = mocks.ensureRbacRoleEligibility.mock.calls.filter((call) => call[5] === "P365D");
    expect(yearLong.length).toBeGreaterThan(0);
    expect(mocks.ensureRbacRoleEligibility).toHaveBeenCalledTimes(yearLong.length * 2);
    expect(card().privateContext.steps.filter((step) => step.detail?.startsWith("Eligible for one year"))).toHaveLength(yearLong.length);
    expect(card().privateContext.steps.filter((step) => step.status === "error")).toEqual([]);
  } finally {
    await unmount();
  }
});

it("keeps PrivilegedAccounts' read roles active when its other roles go through PIM", async () => {
  mocks.getEntraLicence.mockResolvedValue("p2");
  mocks.ensureDirectoryRoleEligibility.mockResolvedValue("created");
  mocks.ensureRbacRoleEligibility.mockResolvedValue("created");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.usePim).toBe(true));
    act(() => card().privateContext.removeAdmin(card().privateContext.admins[0].key));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    const root = "/providers/Microsoft.Management/managementGroups/tenant-1";
    expect(mocks.ensureRbacRoleAtScope.mock.calls.filter((call) => call[1] === root).map((call) => call[3])).toEqual(["Reader"]);
    expect(mocks.ensureRbacRoleEligibility.mock.calls.map((call) => call[3])).toEqual(["Owner"]);
    expect(mocks.ensureDirectoryRoleAssignment.mock.calls.map((call) => call[2])).toEqual([DIRECTORY_ROLE_IDS["Global Reader"]]);
    expect(mocks.ensureDirectoryRoleEligibility.mock.calls.map((call) => call[2])).toEqual([DIRECTORY_ROLE_IDS["Global Administrator"]]);
  } finally {
    await unmount();
  }
});

it("uses the corp domain from GitHub once Entra lists it as verified", async () => {
  githubVariables.values = { DNS: "corp.com" };
  const store = createAppContext();
  completePrerequisites(store);
  store.update("github_login_v2", { currentBaseCardStatus: "complete", currentStatus: "complete", title: "GitHub login 2", githubAccount: null, githubToken: { reveal: () => "token" } as never, githubMode: "direct" });
  store.update("repo_v2", { currentBaseCardStatus: "complete", currentStatus: "complete", title: "Repo 2", githubRepository: { account: { login: "org", id: 1 }, repository: { id: 2, name: "repo" }, environment: { id: 3, name: "dev" } } as never });
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.defaultDomain).toBe("corp.com"));
  } finally {
    await unmount();
  }
});

it("reads the PIM choice from the GitHub environment and saves a change back to it when the card runs", async () => {
  githubVariables.values = { TF_VAR_ENABLE_PIM: "false" };
  mocks.getEntraLicence.mockResolvedValue("p2");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.entraLicence).toBe("p2"));
    expect(card().privateContext.usePim).toBe(false);
    await act(async () => card().privateContext.setUsePim(true));
    expect(card().privateContext.usePim).toBe(true);
    expect(githubVariables.api.updateVariable).not.toHaveBeenCalled();
    act(() => card().privateContext.removeAdmin(card().privateContext.admins[0].key));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(githubVariables.api.updateVariable).toHaveBeenCalledWith({ login: "org", id: 1 }, "repo", "TF_VAR_ENABLE_PIM", "true", "dev");
    expect(githubVariables.api.createVariable).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it("shows BreakGlassUsers' members with the signed-in user added, and the run makes only the changes picked", async () => {
  const other = { id: "other", displayName: "Other Admin", userPrincipalName: "other@corp.com" };
  const kept = { id: "kept", displayName: "Kept Admin", userPrincipalName: "kept@corp.com" };
  const old = { id: "old", displayName: "Old Admin", userPrincipalName: "old@corp.com" };
  mocks.listGroupUsers.mockResolvedValue([kept, old]);
  mocks.isGroupMember.mockImplementation(async (_account, _groupId: string, memberId: string) => memberId === "kept" || memberId === "old");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.breakGlassUsers.map((user) => user.id)).toEqual(["kept", "old", "me"]));
    expect(card().privateContext.breakGlassChanges).toMatchObject({ add: [{ id: "me" }], remove: [] });
    act(() => card().privateContext.removeAdmin(card().privateContext.admins[0].key));
    act(() => card().privateContext.setBreakGlassUsers([kept, other]));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(card().privateContext.steps.find((step) => step.id === "break-glass")).toMatchObject({ label: "Add other@corp.com to BreakGlassUsers", status: "done" });
    expect(card().privateContext.steps.find((step) => step.id === "break-glass-remove")).toMatchObject({ label: "Remove old@corp.com from BreakGlassUsers", status: "done" });
    expect(mocks.addGroupMember.mock.calls.filter((call) => call[1] === "id-BreakGlassUsers").map((call) => call[2])).toEqual(["other"]);
    expect(mocks.removeGroupMember.mock.calls.map((call) => [call[1], call[2]])).toEqual([["id-BreakGlassUsers", "old"]]);

    // No changes picked, no steps.
    act(() => card().privateContext.reset());
    act(() => card().privateContext.setBreakGlassUsers([kept, old]));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(card().privateContext.steps.some((step) => step.id.startsWith("break-glass"))).toBe(false);
    expect(mocks.removeGroupMember).toHaveBeenCalledTimes(1);
  } finally {
    await unmount();
  }
});

it("is an error when a step fails, and Start over leaves it without running again", async () => {
  mocks.createGroup.mockRejectedValueOnce(new Error("Insufficient privileges"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("ready"));
    act(() => card().privateContext.removeAdmin(card().privateContext.admins[0].key));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(card().baseCardContext).toMatchObject({ lifecycle: "error", summary: "Failed: Create the security groups" });
    expect(card().privateContext.steps.find((step) => step.id === "groups")).toMatchObject({ status: "error", detail: "Insufficient privileges" });
    expect(card().privateContext.canRun).toBe(false);

    await act(async () => card().privateContext.run());
    expect(mocks.createGroup).toHaveBeenCalledTimes(1);

    act(() => card().privateContext.reset());
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("ready"));
    expect(card().privateContext.canRun).toBe(true);
  } finally {
    await unmount();
  }
});

it("is complete straight from the check when every group is already in Entra", async () => {
  mocks.getGroupByName.mockImplementation(async (_account, name: string) => ({ id: `id-${name}`, displayName: name, description: "" }));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, states, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
    expect(states).toContain("checking");
    expect(states).not.toContain("ready");
  } finally {
    await unmount();
  }
});

it("goes back to ready when a user account is started once the groups are in Entra, and is complete again once it's created", async () => {
  mocks.getGroupByName.mockImplementation(async (_account, name: string) => ({ id: `id-${name}`, displayName: name, description: "" }));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    // The empty row the card starts with isn't an account to add.
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
    act(() => card().privateContext.updateAdmin(card().privateContext.admins[0].key, ann));
    expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "1 user account to add" });
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
  } finally {
    await unmount();
  }
});

it("asks for consent rather than failing when Entra can't be read without it", async () => {
  mocks.listAdminPairs.mockRejectedValue(new Error("AADSTS65001: consent_required"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.consentRequired).toBe(true));
    expect(card().privateContext.error).toBeNull();
    expect(card().baseCardContext.lifecycle).not.toBe("error");
  } finally {
    await unmount();
  }
});

it("gives an existing PrivilegedAccounts its role on the Terraform state", async () => {
  githubVariables.values = { TF_STATE_RESOURCE_GROUP: "state-rg", TF_STATE_STORAGE_ACCOUNT: "statestore" };
  mocks.getGroupByName.mockImplementation(async (_account, name: string) => ({ id: `id-${name}`, displayName: name, description: "" }));
  let granted = false;
  mocks.hasRbacRoleAtScope.mockImplementation(async () => granted);
  const scope = "/subscriptions/sub-1/resourceGroups/state-rg/providers/Microsoft.Storage/storageAccounts/statestore";
  mocks.ensureRbacRoleAtScope.mockImplementation(async (_account, at: string) => {
    if (at !== scope) return "exists";
    granted = true;
    return "created";
  });
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "PrivilegedAccounts is missing a role" }));
    act(() => card().privateContext.removeAdmin(card().privateContext.admins[0].key));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(mocks.ensureRbacRoleAtScope).toHaveBeenCalledWith(expect.anything(), scope, "id-PrivilegedAccounts", "Storage Blob Data Contributor", "tenant-1", "Group");
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
  } finally {
    await unmount();
  }
});
