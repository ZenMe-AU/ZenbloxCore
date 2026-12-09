/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, type AppContext } from "../../../appContext";
import { STORAGE_KEY, useAccessPassV2, type UseAccessPassV2 } from "../useAccessPassV2";
import { ACCESS_PASS_SCOPES, SIGNED_IN_USER_SCOPES } from "../config";

const mocks = vi.hoisted(() => ({
  listAccessPassManagedUsers: vi.fn(), ensureTemporaryAccessPassEnabled: vi.fn(), listUserAuthenticationMethods: vi.fn(),
  resetUserPassword: vi.fn(), deleteUserAuthenticationMethod: vi.fn(), createTemporaryAccessPassForUser: vi.fn(),
  temporaryAccessPassMethodExists: vi.fn(), getMsal: vi.fn(), generateRandomPassword: vi.fn(),
  isSignedInUserInAccessPassGroup: vi.fn(), isSignedInUserInternalMember: vi.fn(),
}));
vi.mock("../api", () => mocks);
vi.mock("../../../auth/msal", () => ({ getMsal: mocks.getMsal }));
vi.mock("../../../logic/password", () => ({ generateRandomPassword: mocks.generateRandomPassword }));

const account = { homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant-1", localAccountId: "local", username: "manager@example.com" };
const pass = { accessPassValue: "test-pass", tenantId: "tenant-1", targetUserId: "user-1", tapMethodId: "tap-1" };
function login(store: AppContext, tenantId = "tenant-1") {
  store.update("azure_login_v2", { title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "tenant-confirmed", azureAccount: account, azureTenantId: tenantId });
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
async function waitFor(assertion: () => void) {
  const start = Date.now();
  for (; ;) {
    try { assertion(); return; } catch (error) {
      if (Date.now() - start > 3000) throw error;
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    }
  }
}

describe("useAccessPassV2", () => {
  let root: Root;
  let queryClient: QueryClient;
  let latest: UseAccessPassV2;
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => { });
    mocks.listAccessPassManagedUsers.mockResolvedValue([{ id: "user-1", displayName: "Test User", userPrincipalName: "adm_test@example.com" }]);
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(true);
    mocks.isSignedInUserInternalMember.mockResolvedValue(true);
    mocks.ensureTemporaryAccessPassEnabled.mockResolvedValue(false);
    mocks.listUserAuthenticationMethods.mockResolvedValue([]);
    mocks.resetUserPassword.mockResolvedValue(undefined);
    mocks.deleteUserAuthenticationMethod.mockResolvedValue(undefined);
    mocks.createTemporaryAccessPassForUser.mockResolvedValue({ id: "tap-1", temporaryAccessPass: "test-pass" });
    mocks.temporaryAccessPassMethodExists.mockResolvedValue(true);
    mocks.generateRandomPassword.mockReturnValue("random-password");
    mocks.getMsal.mockResolvedValue({ acquireTokenRedirect: vi.fn().mockResolvedValue(undefined) });
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    queryClient?.clear();
    vi.restoreAllMocks();
  });
  async function render(store: AppContext) {
    function Harness() { latest = useAccessPassV2(store); return null; }
    root = createRoot(document.createElement("div"));
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  }
  async function confirm() {
    await act(async () => latest.privateContext.confirmUser("user-1"));
    await act(async () => latest.privateContext.dispatch({ type: "photo-id", confirmed: true }));
  }
  function savePass() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      identityKey: JSON.stringify([account.homeAccountId, account.environment, "tenant-1"]),
      passes: { "user-1": pass }, deliveryConfirmed: {}, completed: {},
    }));
  }

  it("returns only the two contexts and responds to live Azure login publication", async () => {
    const store = createAppContext();
    await render(store);
    expect(Object.keys(latest)).toEqual(["baseCardContext", "privateContext"]);
    expect(latest.baseCardContext.lifecycle).toBe("blocked");
    expect(mocks.listAccessPassManagedUsers).not.toHaveBeenCalled();
    expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({
      permissions: { status: "partial", azure: { tokenScopes: [...SIGNED_IN_USER_SCOPES, ...ACCESS_PASS_SCOPES] } },
    });
    await act(async () => login(store));
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    expect(latest.privateContext.managerUsers).toHaveLength(1);
    expect(mocks.listAccessPassManagedUsers).toHaveBeenCalledWith(account, "PrivilegedAccounts", "tenant-1", expect.any(AbortSignal));
    expect(store.getSnapshot().cards.access_pass_v2).toEqual({
      initialised: true, title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready",
      permissions: { status: "partial", azure: { tokenScopes: [...SIGNED_IN_USER_SCOPES, ...ACCESS_PASS_SCOPES] } },
    });
  });

  it("gates creation on photo ID, runs the ordered workflow and stores only card completion", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await act(async () => latest.privateContext.createPass());
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
    await confirm();
    mocks.listUserAuthenticationMethods.mockResolvedValueOnce([
      { id: "password", "@odata.type": "#microsoft.graph.passwordAuthenticationMethod" },
      { id: "phone", "@odata.type": "#microsoft.graph.phoneAuthenticationMethod" },
    ]);
    await act(async () => latest.privateContext.createPass());
    expect(latest.baseCardContext).toMatchObject({ lifecycle: "ready", done: false });
    expect(latest.privateContext.passes["user-1"]).toEqual(pass);
    expect(mocks.deleteUserAuthenticationMethod).toHaveBeenCalledExactlyOnceWith(account, "/users/user-1/authentication/phoneMethods/phone", "tenant-1");
    expect(mocks.resetUserPassword).toHaveBeenCalledWith(account, "user-1", "random-password", "tenant-1");
    expect(mocks.generateRandomPassword).toHaveBeenCalledWith(30);
    expect(mocks.deleteUserAuthenticationMethod.mock.invocationCallOrder[0]).toBeLessThan(mocks.resetUserPassword.mock.invocationCallOrder[0]);
    expect(mocks.resetUserPassword.mock.invocationCallOrder[0]).toBeLessThan(mocks.createTemporaryAccessPassForUser.mock.invocationCallOrder[0]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({
      identityKey: JSON.stringify([account.homeAccountId, account.environment, "tenant-1"]),
      cardCompleted: false,
    });
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain("test-pass");
    expect(localStorage.getItem("zeninstaller_corp_access_pass_result")).toBeNull();
    expect(JSON.stringify(store.getSnapshot())).not.toContain("test-pass");
    expect(Object.keys(store.getSnapshot().cards.access_pass_v2!)).toEqual(["initialised", "title", "currentBaseCardStatus", "currentStatus"]);
    await act(async () => root.unmount());
    queryClient.clear();
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    expect(latest.privateContext).toMatchObject({
      passes: {}, deliveryConfirmed: {}, completed: {}, steps: [], selectedUserId: "",
      confirmationUserId: null, photoIdConfirmed: false, currentPage: 1, pageInput: "1", cardCompleted: false,
    });
  });

  it("reports the real password-reset 403 and never creates a pass after failure", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await confirm();
    mocks.resetUserPassword.mockRejectedValueOnce(new Error('403 /users/user-1: {"error":{"code":"Authorization_RequestDenied"}}'));
    await act(async () => latest.privateContext.createPass());
    expect(latest.baseCardContext).toMatchObject({ lifecycle: "error", done: false });
    expect(latest.privateContext.error).toContain("User-PasswordProfile.ReadWrite.All");
    expect(latest.privateContext.steps.find((step) => step.id === "rotatePassword")?.status).toBe("error");
    expect(mocks.createTemporaryAccessPassForUser).not.toHaveBeenCalled();
  });

  it("requests tenant-scoped incremental consent including the password-profile scope", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await act(async () => latest.privateContext.requestAccessPassConsent());
    const msal = await mocks.getMsal();
    expect(msal.acquireTokenRedirect).toHaveBeenCalledWith({
      scopes: expect.arrayContaining(["https://graph.microsoft.com/User-PasswordProfile.ReadWrite.All", "https://graph.microsoft.com/GroupMember.Read.All"]),
      account, authority: "https://login.microsoftonline.com/tenant-1",
    });
  });

  it("discards late managed-user responses after the tenant changes", async () => {
    const first = deferred<Array<{ id: string; displayName: string }>>();
    mocks.listAccessPassManagedUsers.mockReturnValueOnce(first.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(mocks.listAccessPassManagedUsers).toHaveBeenCalledTimes(1));
    await act(async () => login(store, "tenant-2"));
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await act(async () => first.resolve([{ id: "old-user", displayName: "Old tenant" }]));
    expect(latest.privateContext.managerUsers.map((user) => user.id)).toEqual(["user-1"]);
    expect(latest.privateContext.passes).toEqual({});
  });

  it("stops destructive operations after a mid-run tenant change and prevents concurrent starts", async () => {
    const policy = deferred<boolean>();
    mocks.ensureTemporaryAccessPassEnabled.mockReturnValueOnce(policy.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await confirm();
    let running!: Promise<void>;
    await act(async () => { running = latest.privateContext.createPass(); });
    await act(async () => latest.privateContext.createPass());
    expect(mocks.ensureTemporaryAccessPassEnabled).toHaveBeenCalledTimes(1);
    await act(async () => login(store, "tenant-2"));
    await act(async () => { policy.resolve(false); await running; });
    expect(mocks.listUserAuthenticationMethods).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
    expect(mocks.createTemporaryAccessPassForUser).not.toHaveBeenCalled();
    expect(latest.privateContext.passes).toEqual({});
    expect(console.error).toHaveBeenCalledWith("accessPassV2WorkflowStepFailed", expect.objectContaining({ message: expect.stringContaining("session changed") }));
  });

  it("discards legacy saved passes and per-user completion on reload", async () => {
    savePass();
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    expect(latest.privateContext.passes).toEqual({});
    expect(latest.privateContext.deliveryConfirmed).toEqual({});
    expect(latest.privateContext.completed).toEqual({});
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain("test-pass");
    expect(mocks.temporaryAccessPassMethodExists).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
  });

  it("removes legacy saved pass values even while signed out", async () => {
    savePass();
    const store = createAppContext();
    await render(store);
    expect(latest.baseCardContext.lifecycle).toBe("blocked");
    expect(latest.privateContext.passes).toEqual({});
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain("test-pass");
    expect(mocks.temporaryAccessPassMethodExists).not.toHaveBeenCalled();
  });

  it("persists manual completion through reloads and list changes until toggled incomplete", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await confirm();
    await act(async () => latest.privateContext.createPass());
    await act(async () => latest.privateContext.dispatch({ type: "delivery-confirmed", userId: "user-1", confirmed: true }));
    await act(async () => latest.privateContext.dispatch({ type: "mark-complete", userId: "user-1" }));
    await waitFor(() => expect(latest.privateContext.canMarkCardComplete).toBe(true));
    expect(latest.baseCardContext.done).toBe(false);
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.baseCardContext).toMatchObject({ lifecycle: "complete", done: true });
    expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).cardCompleted).toBe(true);
    await act(async () => root.unmount());
    queryClient.clear();
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    expect(latest.privateContext).toMatchObject({
      passes: {}, deliveryConfirmed: {}, completed: {}, steps: [], selectedUserId: "",
      confirmationUserId: null, photoIdConfirmed: false, currentPage: 1, pageInput: "1",
    });
    mocks.listAccessPassManagedUsers.mockResolvedValueOnce([
      { id: "user-1", displayName: "Test User" }, { id: "user-2", displayName: "New User" },
    ]);
    await act(async () => latest.privateContext.refresh());
    await waitFor(() => expect(latest.privateContext.managerUsers).toHaveLength(2));
    expect(latest.baseCardContext).toMatchObject({ lifecycle: "complete", done: true });
    expect(latest.privateContext.canMarkCardComplete).toBe(true);
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.baseCardContext.done).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).cardCompleted).toBe(false);
  });

  it("permits manual completion with no users or incomplete users on other pages", async () => {
    const store = createAppContext();
    login(store);
    mocks.listAccessPassManagedUsers.mockResolvedValueOnce([]);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    expect(latest.privateContext.canMarkCardComplete).toBe(true);
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.baseCardContext.done).toBe(true);
    mocks.listAccessPassManagedUsers.mockResolvedValueOnce(Array.from({ length: 201 }, (_, index) => ({
      id: `user-${index + 1}`, displayName: `User ${index + 1}`,
    })));
    await act(async () => latest.privateContext.refresh());
    await waitFor(() => expect(latest.privateContext.managerUsers).toHaveLength(201));
    await confirm();
    await act(async () => latest.privateContext.createPass());
    await act(async () => latest.privateContext.dispatch({ type: "delivery-confirmed", userId: "user-1", confirmed: true }));
    await act(async () => latest.privateContext.dispatch({ type: "mark-complete", userId: "user-1" }));
    expect(latest.privateContext.totalPages).toBe(2);
    expect(latest.privateContext.canMarkCardComplete).toBe(true);
    expect(latest.baseCardContext.done).toBe(true);
  });

  it("restores only card completion from legacy saved user results", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      identityKey: JSON.stringify([account.homeAccountId, account.environment, "tenant-1"]),
      passes: { "user-1": pass }, deliveryConfirmed: { "user-1": true },
      completed: { "user-1": true }, cardCompleted: true,
    }));
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    expect(latest.baseCardContext.lifecycle).toBe("complete");
    expect(latest.privateContext.passes).toEqual({});
    expect(latest.privateContext.completed).toEqual({});
    expect(latest.privateContext.deliveryConfirmed).toEqual({});
    expect(mocks.temporaryAccessPassMethodExists).not.toHaveBeenCalled();
  });

  it("does not require a successful user lookup for an internal user to toggle completion", async () => {
    mocks.listAccessPassManagedUsers.mockRejectedValueOnce(new Error("Graph unavailable"));
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("error"));
    expect(latest.privateContext.canMarkCardComplete).toBe(true);
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.baseCardContext.done).toBe(true);
    expect(latest.privateContext.managerUsersError).toContain("Graph unavailable");
    expect(mocks.isSignedInUserInAccessPassGroup).toHaveBeenCalledWith(account, "PrivilegedAccounts", "tenant-1", expect.any(AbortSignal));
  });

  it("clears the displayed users and blocks pass creation after a failed refresh", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    mocks.listAccessPassManagedUsers.mockRejectedValueOnce(new Error("Group lookup failed"));
    await act(async () => latest.privateContext.refresh());
    await waitFor(() => expect(latest.privateContext.managerUsersError).toContain("Group lookup failed"));
    expect(latest.privateContext.managerUsers).toEqual([]);
    await act(async () => latest.privateContext.confirmUser("user-1"));
    await act(async () => latest.privateContext.createPass());
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
  });

  it("rechecks membership before creating a pass and stops if access was revoked", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await confirm();
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    await act(async () => latest.privateContext.createPass());
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
    expect(mocks.createTemporaryAccessPassForUser).not.toHaveBeenCalled();
    expect(latest.privateContext.managerUsers).toEqual([]);
  });

  it("blocks an external user even when group membership would succeed", async () => {
    mocks.isSignedInUserInternalMember.mockResolvedValue(false);
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(true);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.privateContext.membership).toBe("external"));
    expect(latest.privateContext.canConfirmUser).toBe(false);
    expect(latest.privateContext.canMarkCardComplete).toBe(false);
    expect(mocks.listAccessPassManagedUsers).not.toHaveBeenCalled();
    await act(async () => latest.privateContext.markCardComplete());
    await act(async () => latest.privateContext.createPass());
    expect(latest.baseCardContext.done).toBe(false);
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
  });

  it.each(["create", "complete"])("rechecks internal status before %s", async (action) => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    if (action === "create") await confirm();
    mocks.isSignedInUserInternalMember.mockResolvedValue(false);
    await act(async () => action === "create" ? latest.privateContext.createPass() : latest.privateContext.markCardComplete());
    await waitFor(() => expect(latest.privateContext.membership).toBe("external"));
    expect(latest.baseCardContext.done).toBe(false);
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
  });

  it("blocks access if checking internal status fails", async () => {
    mocks.isSignedInUserInternalMember.mockRejectedValue(new Error("Cannot read user type"));
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.privateContext.membership).toBe("error"));
    expect(latest.privateContext.membershipError).toContain("Cannot read user type");
    expect(latest.privateContext.canMarkCardComplete).toBe(false);
    expect(mocks.listAccessPassManagedUsers).not.toHaveBeenCalled();
  });

  it("rechecks membership before marking the card complete", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.privateContext.canMarkCardComplete).toBe(true));
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    await act(async () => latest.privateContext.markCardComplete());
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    expect(latest.privateContext.cardCompleted).toBe(false);
    expect(latest.baseCardContext.done).toBe(false);
  });

  it("stops a running workflow when a membership refresh finds access revoked", async () => {
    const policy = deferred<boolean>();
    mocks.ensureTemporaryAccessPassEnabled.mockReturnValueOnce(policy.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await confirm();
    let running!: Promise<void>;
    await act(async () => { running = latest.privateContext.createPass(); });
    await waitFor(() => expect(mocks.ensureTemporaryAccessPassEnabled).toHaveBeenCalledTimes(1));
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    await act(async () => latest.privateContext.retryMembershipCheck());
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    await act(async () => { policy.resolve(false); await running; });
    expect(mocks.listUserAuthenticationMethods).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
    expect(mocks.createTemporaryAccessPassForUser).not.toHaveBeenCalled();
  });

  it("stops before creating a pass if the membership recheck fails", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await confirm();
    mocks.isSignedInUserInAccessPassGroup.mockRejectedValue(new Error("Membership check failed"));
    await act(async () => latest.privateContext.createPass());
    await waitFor(() => expect(latest.privateContext.membership).toBe("error"));
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
  });

  it("does not load saved passes or users when the signed-in user is not a group member", async () => {
    savePass();
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    expect(latest.privateContext.passes).toEqual({});
    expect(mocks.temporaryAccessPassMethodExists).not.toHaveBeenCalled();
    expect(mocks.listAccessPassManagedUsers).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).not.toHaveProperty("passes");
  });

  it("blocks the card while membership is pending, absent or failed and retries verification", async () => {
    const membership = deferred<boolean>();
    mocks.isSignedInUserInAccessPassGroup.mockReturnValueOnce(membership.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    expect(latest.baseCardContext.lifecycle).toBe("loading");
    expect(latest.privateContext.membership).toBe("checking");
    expect(latest.privateContext.canMarkCardComplete).toBe(false);
    expect(mocks.listAccessPassManagedUsers).not.toHaveBeenCalled();
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.privateContext.cardCompleted).toBe(false);
    await act(async () => membership.resolve(false));
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    expect(latest.privateContext.canMarkCardComplete).toBe(false);
    expect(latest.privateContext.canConfirmUser).toBe(false);
    expect(mocks.listAccessPassManagedUsers).not.toHaveBeenCalled();
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.baseCardContext.done).toBe(false);
    mocks.isSignedInUserInAccessPassGroup.mockRejectedValueOnce(new Error("Graph unavailable"));
    await act(async () => latest.privateContext.retryMembershipCheck());
    await waitFor(() => expect(latest.privateContext.membership).toBe("error"));
    expect(latest.privateContext.canMarkCardComplete).toBe(false);
    expect(latest.privateContext.membershipError).toContain("Graph unavailable");
    await act(async () => latest.privateContext.retryMembershipCheck());
    await waitFor(() => expect(latest.privateContext.canMarkCardComplete).toBe(true));
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.baseCardContext.done).toBe(true);
  });

  it("does not restore or change completion for a non-member", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      identityKey: JSON.stringify([account.homeAccountId, account.environment, "tenant-1"]),
      passes: {}, deliveryConfirmed: {}, completed: {}, cardCompleted: true,
    }));
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    expect(latest.baseCardContext.done).toBe(false);
    expect(store.getSnapshot().cards.access_pass_v2).not.toMatchObject({ currentBaseCardStatus: "complete" });
    expect(latest.privateContext.cardCompleted).toBe(true);
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.privateContext.cardCompleted).toBe(true);
  });

  it.each(["tenant", "account"])("ignores a late membership response after a %s change", async (change) => {
    const first = deferred<boolean>();
    mocks.isSignedInUserInAccessPassGroup.mockReturnValueOnce(first.promise).mockResolvedValueOnce(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await act(async () => store.update("azure_login_v2", {
      title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "tenant-confirmed",
      azureAccount: change === "account" ? { ...account, homeAccountId: "other-home" } : account,
      azureTenantId: change === "tenant" ? "tenant-2" : "tenant-1",
    }));
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    await act(async () => first.resolve(true));
    expect(latest.privateContext.membership).toBe("non-member");
    expect(latest.privateContext.canMarkCardComplete).toBe(false);
  });

  it("prevents toggling completion while signed out or running without interrupting creation", async () => {
    const store = createAppContext();
    await render(store);
    expect(latest.privateContext.canMarkCardComplete).toBe(false);
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.baseCardContext.done).toBe(false);
    await act(async () => login(store));
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await act(async () => latest.privateContext.markCardComplete());
    await confirm();
    const policy = deferred<boolean>();
    mocks.ensureTemporaryAccessPassEnabled.mockReturnValueOnce(policy.promise);
    let running!: Promise<void>;
    await act(async () => { running = latest.privateContext.createPass(); });
    expect(latest.privateContext.canMarkCardComplete).toBe(false);
    await act(async () => latest.privateContext.markCardComplete());
    expect(latest.privateContext.cardCompleted).toBe(true);
    await act(async () => { policy.resolve(false); await running; });
    expect(latest.privateContext.passes["user-1"]).toEqual(pass);
    expect(latest.baseCardContext.done).toBe(true);
  });

  it("clears manual completion when the tenant changes", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await act(async () => latest.privateContext.markCardComplete());
    await act(async () => login(store, "tenant-2"));
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    expect(latest.baseCardContext.done).toBe(false);
  });

  it("clears manual completion when another account signs in", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await act(async () => latest.privateContext.markCardComplete());
    const otherAccount = { ...account, homeAccountId: "other-home" };
    await act(async () => store.update("azure_login_v2", {
      title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "tenant-confirmed",
      azureAccount: otherAccount, azureTenantId: "tenant-1",
    }));
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    expect(latest.baseCardContext.done).toBe(false);
  });
});
