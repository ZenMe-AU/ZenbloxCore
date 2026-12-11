/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, type AppContext } from "../../../appContext";
import { STORAGE_KEY, useAccessPassV2 } from "../useAccessPassV2";
import type { UseAccessPassV2 } from "../types";
import { ACCESS_PASS_SCOPES, SIGNED_IN_USER_SCOPES } from "../config";
import { useSetAccessPass } from "../useSetAccessPass";
import { cardAccess } from "../config";

const mocks = vi.hoisted(() => ({
  listAccessPassUsers: vi.fn(), ensureTemporaryAccessPassEnabled: vi.fn(), listUserAuthenticationMethods: vi.fn(),
  resetUserPassword: vi.fn(), deleteUserAuthenticationMethod: vi.fn(), createTemporaryAccessPassForUser: vi.fn(),
  generateRandomPassword: vi.fn(),
  isSignedInUserInAccessPassGroup: vi.fn(), isSignedInUserInternalMember: vi.fn(),
  getTemporaryAccessPassPolicyState: vi.fn(),
}));
vi.mock("../api", () => mocks);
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
  let latestUser: ReturnType<typeof useSetAccessPass> | null;
  beforeEach(() => {
    vi.resetAllMocks();
    latestUser = null;
    localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => { });
    mocks.listAccessPassUsers.mockResolvedValue([{ id: "user-1", displayName: "Test User", userPrincipalName: "adm_test@example.com" }]);
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(true);
    mocks.isSignedInUserInternalMember.mockResolvedValue(true);
    mocks.getTemporaryAccessPassPolicyState.mockResolvedValue("enabled");
    mocks.ensureTemporaryAccessPassEnabled.mockResolvedValue(false);
    mocks.listUserAuthenticationMethods.mockResolvedValue([]);
    mocks.resetUserPassword.mockResolvedValue(undefined);
    mocks.deleteUserAuthenticationMethod.mockResolvedValue(undefined);
    mocks.createTemporaryAccessPassForUser.mockResolvedValue({ id: "tap-1", temporaryAccessPass: "test-pass" });
    mocks.generateRandomPassword.mockReturnValue("random-password");
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    queryClient?.clear();
    vi.restoreAllMocks();
  });
  async function render(store: AppContext) {
    function UserHarness() {
      const { identity, users, canSetAccessPass } = latest.privateContext;
      latestUser = useSetAccessPass({ appStore: store, identity: identity!, user: users[0], enabled: canSetAccessPass });
      return null;
    }
    function Harness() {
      latest = useAccessPassV2(store);
      return latest.privateContext.identity && latest.privateContext.users.length > 0
        ? <UserHarness key={latest.privateContext.identity.key} /> : null;
    }
    root = createRoot(document.createElement("div"));
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  }
  async function confirm() {
    await act(async () => latestUser!.confirm());
    await act(async () => latestUser!.dispatch({ type: "photo-id", confirmed: true }));
  }

  it.each([
    JSON.stringify({ identityKey: "old", cardCompleted: true, passes: { "user-1": pass } }),
    '{"accessPassValue":"test-pass"',
  ])("removes obsolete completion and legacy pass storage while signed out", async (stored) => {
    localStorage.setItem(STORAGE_KEY, stored);
    await render(createAppContext());
    expect(latest.baseCardContext.lifecycle).toBe("blocked");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(mocks.listAccessPassUsers).not.toHaveBeenCalled();
  });

  it("returns the two contexts and auto-completes after live Azure login publication", async () => {
    const store = createAppContext();
    await render(store);
    expect(Object.keys(latest)).toEqual(["baseCardContext", "privateContext"]);
    expect(latest.baseCardContext.lifecycle).toBe("blocked");
    expect(mocks.listAccessPassUsers).not.toHaveBeenCalled();
    expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({
      permissions: { status: "partial", azure: { resourceAccess: cardAccess } },
    });
    await act(async () => login(store));
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    expect(latest.baseCardContext.stateMachine.currentState).toBe("complete");
    expect(latest.privateContext.users).toHaveLength(1);
    expect(mocks.listAccessPassUsers).toHaveBeenCalledWith(account, "tenant-1", expect.any(AbortSignal));
    expect(store.getSnapshot().cards.access_pass_v2).toEqual({
      initialised: true, title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready",
      permissions: { status: "partial", azure: { resourceAccess: cardAccess } },
    });
    expect(latest.privateContext).not.toHaveProperty("markCardComplete");
    expect(latest.privateContext).not.toHaveProperty("canMarkCardComplete");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("waits for verified internal admin access and drops completion during rechecks", async () => {
    const membership = deferred<boolean>();
    mocks.isSignedInUserInAccessPassGroup.mockReturnValueOnce(membership.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.privateContext.canSetAccessPass).toBe(true));
    expect(latest.baseCardContext.done).toBe(false);
    await act(async () => membership.resolve(true));
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    const retry = deferred<boolean>();
    mocks.isSignedInUserInAccessPassGroup.mockReturnValueOnce(retry.promise);
    await act(async () => latest.privateContext.retryMembershipCheck());
    await waitFor(() => expect(latest.privateContext.membership).toBe("checking"));
    expect(latest.baseCardContext.done).toBe(false);
    await act(async () => retry.resolve(false));
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    expect(latest.baseCardContext.done).toBe(false);
    await act(async () => latest.privateContext.retryMembershipCheck());
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
  });

  it("gates creation on photo ID, runs the ordered workflow and does not persist pass values", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await act(async () => latestUser!.createPass());
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
    await confirm();
    mocks.listUserAuthenticationMethods.mockResolvedValueOnce([
      { id: "password", "@odata.type": "#microsoft.graph.passwordAuthenticationMethod" },
      { id: "phone", "@odata.type": "#microsoft.graph.phoneAuthenticationMethod" },
    ]);
    await act(async () => latestUser!.createPass());
    expect(latest.baseCardContext).toMatchObject({ lifecycle: "ready", done: false });
    expect(latestUser!.state.pass).toEqual(pass);
    expect(mocks.deleteUserAuthenticationMethod).toHaveBeenCalledExactlyOnceWith(account, "/users/user-1/authentication/phoneMethods/phone", "tenant-1", expect.any(AbortSignal));
    expect(mocks.resetUserPassword).toHaveBeenCalledWith(account, "user-1", "random-password", "tenant-1", expect.any(AbortSignal));
    expect(mocks.generateRandomPassword).toHaveBeenCalledWith(30);
    expect(mocks.deleteUserAuthenticationMethod.mock.invocationCallOrder[0]).toBeLessThan(mocks.resetUserPassword.mock.invocationCallOrder[0]);
    expect(mocks.resetUserPassword.mock.invocationCallOrder[0]).toBeLessThan(mocks.createTemporaryAccessPassForUser.mock.invocationCallOrder[0]);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(JSON.stringify(store.getSnapshot())).not.toContain("test-pass");
    expect(Object.keys(store.getSnapshot().cards.access_pass_v2!)).toEqual([
      "initialised", "title", "currentBaseCardStatus", "currentStatus", "permissions",
    ]);
    await act(async () => root.unmount());
    queryClient.clear();
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    expect(latest.privateContext).toMatchObject({ currentPage: 1, pageInput: "1" });
    expect(latestUser!.state).toMatchObject({ pass: null, steps: [], photoIdConfirmed: false, lifecycle: "ready" });
  });

  it("reports the real password-reset 403 and never creates a pass after failure", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("ready"));
    await confirm();
    mocks.resetUserPassword.mockRejectedValueOnce(new Error('403 /users/user-1: {"error":{"code":"Authorization_RequestDenied"}}'));
    await act(async () => latestUser!.createPass());
    expect(latest.baseCardContext).toMatchObject({ lifecycle: "ready", done: false, stateMachine: { currentState: "ready" } });
    expect(latestUser!.state.error).toContain("User-PasswordProfile.ReadWrite.All");
    expect(latestUser!.state.steps.find((step) => step.id === "rotatePassword")?.status).toBe("error");
    expect(mocks.createTemporaryAccessPassForUser).not.toHaveBeenCalled();
  });

  it("discards late user responses after the tenant changes", async () => {
    const first = deferred<Array<{ id: string; displayName: string }>>();
    mocks.listAccessPassUsers.mockReturnValueOnce(first.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(mocks.listAccessPassUsers).toHaveBeenCalledTimes(1));
    await act(async () => login(store, "tenant-2"));
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    await act(async () => first.resolve([{ id: "old-user", displayName: "Old tenant" }]));
    expect(latest.privateContext.users.map((user) => user.id)).toEqual(["user-1"]);
    expect(latestUser!.state.pass).toBeNull();
  });

  it.each(["tenant", "account", "sign-out"])("stops destructive operations after a mid-run %s change and prevents duplicate starts", async (change) => {
    const policy = deferred<boolean>();
    mocks.ensureTemporaryAccessPassEnabled.mockReturnValueOnce(policy.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    await confirm();
    let running!: Promise<void>;
    await act(async () => { running = latestUser!.createPass(); });
    await act(async () => latestUser!.createPass());
    expect(mocks.ensureTemporaryAccessPassEnabled).toHaveBeenCalledTimes(1);
    const signal = mocks.ensureTemporaryAccessPassEnabled.mock.calls[0][2] as AbortSignal;
    await act(async () => store.update("azure_login_v2", {
      title: "Azure login 2", currentBaseCardStatus: change === "sign-out" ? "ready" : "complete",
      currentStatus: change === "sign-out" ? "signed-out" : "tenant-confirmed",
      azureAccount: change === "sign-out" ? null : change === "account" ? { ...account, homeAccountId: "other-home" } : account,
      azureTenantId: change === "sign-out" ? null : change === "tenant" ? "tenant-2" : "tenant-1",
    }));
    expect(signal.aborted).toBe(true);
    await act(async () => { policy.resolve(false); await running; });
    expect(mocks.listUserAuthenticationMethods).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
    expect(mocks.createTemporaryAccessPassForUser).not.toHaveBeenCalled();
    expect(latestUser!.state.pass).toBeNull();
    expect(console.error).toHaveBeenCalledWith("accessPassV2WorkflowStepFailed", expect.objectContaining({ message: expect.stringContaining("session changed") }));
  });

  it.each([[], [{ id: "user-1", displayName: "Test User" }]])("auto-completes without individual user completion and rechecks on reload", async (users) => {
    mocks.listAccessPassUsers.mockResolvedValue(users);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    expect(latest.privateContext).not.toHaveProperty("completed");
    await act(async () => root.unmount());
    queryClient.clear();
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    await render(store);
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    expect(latest.baseCardContext.done).toBe(false);
  });

  it("separates user lookup failure from verified internal admin completion", async () => {
    mocks.listAccessPassUsers.mockRejectedValueOnce(new Error("Graph unavailable"));
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    expect(latest.privateContext.usersError).toContain("Graph unavailable");
    expect(latest.baseCardContext.summary).toBe("Unable to load Entra users; check prerequisites");
    expect(latest.privateContext.canSetAccessPass).toBe(false);
  });

  it("keeps verified completion while failed reset prerequisites disable the user component", async () => {
    mocks.getTemporaryAccessPassPolicyState.mockRejectedValueOnce(new Error("403 /policies/authenticationMethodsPolicy: Access denied"));
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    await waitFor(() => expect(latest.privateContext.resetPrerequisiteWarning).toContain("Access pass resets are unavailable"));
    expect(latest.baseCardContext.summary).toBe("Internal privileged account validated");
    expect(latest.privateContext.canSetAccessPass).toBe(false);
    await act(async () => latestUser!.confirm());
    await act(async () => latestUser!.createPass());
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
    await act(async () => latest.privateContext.retryResetPrerequisites());
    await waitFor(() => expect(latest.privateContext.canSetAccessPass).toBe(true));
    expect(latest.privateContext.resetPrerequisiteWarning).toBeNull();
    expect(latest.baseCardContext.lifecycle).toBe("complete");
    await confirm();
    expect(latestUser!.canCreate).toBe(true);
    mocks.getTemporaryAccessPassPolicyState.mockRejectedValueOnce(new Error("403 /policies/authenticationMethodsPolicy: Access denied"));
    await act(async () => latest.privateContext.retryResetPrerequisites());
    await waitFor(() => expect(latest.privateContext.canSetAccessPass).toBe(false));
    expect(latestUser!.canCreate).toBe(false);
    await act(async () => latestUser!.createPass());
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
    expect(latest.baseCardContext.lifecycle).toBe("complete");
  });

  it("retains user machines but blocks new pass creation after a failed refresh", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    mocks.listAccessPassUsers.mockRejectedValueOnce(new Error("User lookup failed"));
    await act(async () => latest.privateContext.refresh());
    await waitFor(() => expect(latest.privateContext.usersError).toContain("User lookup failed"));
    expect(latest.privateContext.users).toHaveLength(1);
    expect(latest.privateContext.canSetAccessPass).toBe(false);
    await act(async () => latestUser!.confirm());
    await act(async () => latestUser!.createPass());
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
  });

  it.each(["non-member", "external", "error"] as const)("allows pass actions but not completion for %s access", async (access) => {
    if (access === "external") mocks.isSignedInUserInternalMember.mockResolvedValue(false);
    else if (access === "error") mocks.isSignedInUserInternalMember.mockRejectedValue(new Error("Cannot read user type"));
    else mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.privateContext.membership).toBe(access));
    await waitFor(() => expect(latest.privateContext.canSetAccessPass).toBe(true));
    expect(latest.baseCardContext.done).toBe(false);
    await confirm();
    await act(async () => latestUser!.createPass());
    expect(latestUser!.state.pass).toEqual(pass);
    expect(latestUser!.state.lifecycle).toBe("complete");
    expect(latest.baseCardContext.done).toBe(false);
  });

  it.each(["group", "internal"] as const)("continues a running workflow when %s access is revoked", async (access) => {
    const policy = deferred<boolean>();
    mocks.ensureTemporaryAccessPassEnabled.mockReturnValueOnce(policy.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(latest.baseCardContext.lifecycle).toBe("complete"));
    await confirm();
    let running!: Promise<void>;
    await act(async () => { running = latestUser!.createPass(); });
    if (access === "group") mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    else mocks.isSignedInUserInternalMember.mockResolvedValue(false);
    await act(async () => latest.privateContext.retryMembershipCheck());
    await waitFor(() => expect(latest.privateContext.membership).toBe(access === "group" ? "non-member" : "external"));
    expect(latest.baseCardContext.done).toBe(false);
    await act(async () => { policy.resolve(false); await running; });
    expect(mocks.resetUserPassword).toHaveBeenCalled();
    expect(mocks.createTemporaryAccessPassForUser).toHaveBeenCalled();
  });

  it.each(["tenant", "account"])("ignores late membership after a %s change", async (change) => {
    const first = deferred<boolean>();
    mocks.isSignedInUserInAccessPassGroup.mockReturnValueOnce(first.promise).mockResolvedValueOnce(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await waitFor(() => expect(mocks.isSignedInUserInAccessPassGroup).toHaveBeenCalledTimes(1));
    await act(async () => store.update("azure_login_v2", {
      title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "tenant-confirmed",
      azureAccount: change === "account" ? { ...account, homeAccountId: "other-home" } : account,
      azureTenantId: change === "tenant" ? "tenant-2" : "tenant-1",
    }));
    await waitFor(() => expect(latest.privateContext.membership).toBe("non-member"));
    await act(async () => first.resolve(true));
    expect(latest.privateContext.membership).toBe("non-member");
    expect(latest.baseCardContext.done).toBe(false);
  });
});
