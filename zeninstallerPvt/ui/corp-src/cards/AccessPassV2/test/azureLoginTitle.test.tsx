/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { createAppContext } from "../../../appContext";
import { getAccessPassIdentity } from "../logic";
import { useAccessPassV2 } from "../useAccessPassV2";
import { useSetAccessPass } from "../useSetAccessPass";

const mocks = vi.hoisted(() => ({ ensureTemporaryAccessPassEnabled: vi.fn() }));
vi.mock("../api", () => ({
  ...mocks,
  deleteUserAuthenticationMethod: vi.fn(),
  listUserAuthenticationMethods: vi.fn(),
  resetUserPassword: vi.fn(),
  createTemporaryAccessPassForUser: vi.fn(),
  getTemporaryAccessPassPolicyState: vi.fn(),
  isSignedInUserInAccessPassGroup: vi.fn(),
  isSignedInUserInternalMember: vi.fn(),
  listAccessPassUsers: vi.fn(),
  getUniqueAccessPassGroupId: vi.fn(),
}));

it("uses the current login title for refresh errors, with a fallback before registration", async () => {
  const store = createAppContext();
  const client = new QueryClient();
  const root = createRoot(document.createElement("div"));
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  let card!: ReturnType<typeof useAccessPassV2>;
  function Harness() { card = useAccessPassV2(store); return null; }
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><Harness /></QueryClientProvider>));
    await act(async () => card.refresh("test"));
    expect(card.error).toBe("Sign in with Azure before refreshing");
    await act(async () => store.update("azure_login_v2", {
      title: "Company Azure Login", currentBaseCardStatus: "ready", currentStatus: "signed-out",
      azureAccount: null, azureTenantId: null,
    }));
    await act(async () => card.refresh("test"));
    expect(card.error).toBe("Sign in with Company Azure Login before refreshing");
  } finally {
    await act(async () => root.unmount());
    client.clear();
    consoleError.mockRestore();
  }
});

it("uses the current login title when a pass operation needs consent", async () => {
  const store = createAppContext();
  store.update("azure_login_v2", {
    title: "Company Azure Login", currentBaseCardStatus: "complete", currentStatus: "complete",
    azureAccount: { homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant", localAccountId: "local", username: "user" },
    azureTenantId: "tenant",
  });
  const identity = getAccessPassIdentity(store.getSnapshot())!;
  const user = { id: "target", displayName: "Target", userPrincipalName: "target@example.com" };
  const root = createRoot(document.createElement("div"));
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  let action!: ReturnType<typeof useSetAccessPass>;
  function Harness() { action = useSetAccessPass({ appStore: store, identity, user, enabled: true }); return null; }
  try {
    mocks.ensureTemporaryAccessPassEnabled.mockRejectedValueOnce(new Error("consent_required"));
    await act(async () => root.render(<Harness />));
    await act(async () => action.confirm());
    await act(async () => action.dispatch({ type: "photo-id", confirmed: true }));
    await act(async () => action.createPass());
    expect(action.state.error).toBe("Additional consent is required. Check the required permissions in Company Azure Login, then try again.");
  } finally {
    await act(async () => root.unmount());
    consoleError.mockRestore();
  }
});
