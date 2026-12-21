/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { ensureEntraActions } from "../../../api/azureGraph";
import { ensureScopeConsent, hasScopeConsent } from "../../../auth/msal";
import { MissingAccessError } from "../../../logic/azureAccess";
import { AzureHttpError } from "../../../api/azureFetch";
import theme from "../../../theme";
import type { AzureAccount, CardResourceAccessRequest } from "../../../types";
import AzureAccessCheck from "../AzureAccessCheck";
import { AccessCheckError, useCardResourceAccessV2, type CardResourceAccessV2 } from "../useAzureCardAccessV2";
import { entraPimUrl } from "../accessUrls";
import { ROLE_READ_SCOPES } from "../azureConfig";

vi.mock("../../../auth/msal", () => ({
  getToken: vi.fn(async () => "token"),
  hasScopeConsent: vi.fn(async () => true),
  ensureScopeConsent: vi.fn(async () => false),
}));
vi.mock("../../../api/azureGraph", () => ({ ensureEntraActions: vi.fn(async () => {}) }));

const account: AzureAccount = {
  homeAccountId: "home", tenantId: "tenant", environment: "login.microsoftonline.com", username: "test", localAccountId: "user",
};
const request: CardResourceAccessRequest = {
  armRoles: [], resourceProviders: [], appConsent: [], entraRoles: ["microsoft.directory/applications/create"],
};
const correlationId = "1234567890abcdef1234567890abcdef";

async function renderAccess(currentRequest = request) {
  let access: CardResourceAccessV2 | undefined;
  function Harness() {
    access = useCardResourceAccessV2({ azureAccount: account, subscriptionId: "sub", tenantId: "tenant" }, currentRequest);
    return <AzureAccessCheck access={access} tenantId="tenant" />;
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["azure-resource-access", "other-card"], { missingRoles: "old shared shape" });
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  await act(async () => root.render(<ThemeProvider theme={theme}><QueryClientProvider client={client}><Harness /></QueryClientProvider></ThemeProvider>));
  return {
    container, client, access: () => access!,
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
      client.clear();
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(ensureEntraActions).mockReset().mockResolvedValue(undefined);
  vi.mocked(hasScopeConsent).mockReset().mockResolvedValue(true);
  vi.mocked(ensureScopeConsent).mockClear();
});

it("renders structured Entra gaps and explicit links, and rechecks silently", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ value: [{ actions: ["*"] }] }))));
  vi.mocked(ensureEntraActions).mockRejectedValue(new MissingAccessError(
    "raw diagnostic: assign it to you\n\nactivate it in PIM\n\nsecret response",
    ["microsoft.directory/applications/create", "microsoft.directory/servicePrincipals/create", "action-three", "action-four"],
    "Global Administrator",
  ));
  const { container, client, access, unmount } = await renderAccess();
  try {
    await vi.waitFor(() => expect(access().status).toBe("warning"));
    expect(access().missingEntra).toEqual({
      role: "Global Administrator",
      permissions: ["microsoft.directory/applications/create", "microsoft.directory/servicePrincipals/create", "action-three", "action-four"],
    });
    expect(container.textContent).toContain("Global Administrator");
    expect(container.textContent).not.toContain("raw diagnostic");
    expect(container.textContent).not.toContain("Ask an administrator");
    expect(container.querySelector(`a[href="${entraPimUrl}"]`)).not.toBeNull();
    await act(async () => [...container.querySelectorAll("button")].find((button) => button.textContent === "Show 1 more")!.click());
    expect(container.textContent).toContain("action-four");
    expect(client.getQueryData(["azure-resource-access", "other-card"])).toEqual({ missingRoles: "old shared shape" });
    await act(async () => {
      await expect(access().check(correlationId)).rejects.toBeInstanceOf(AccessCheckError);
    });
    vi.mocked(ensureEntraActions).mockResolvedValue(undefined);
    await act(async () => [...container.querySelectorAll("button")].find((button) => button.textContent === "Recheck Entra roles")!.click());
    await vi.waitFor(() => expect(access().status).toBe("ready"));
    expect(ensureScopeConsent).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it("keeps missing role-read consent separate from a missing Entra role", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ value: [{ actions: ["*"] }] }))));
  vi.mocked(hasScopeConsent).mockResolvedValue(false);
  const { access, container, unmount } = await renderAccess();
  try {
    await vi.waitFor(() => expect(access().status).toBe("warning"));
    expect(access().missingConsent).toEqual(ROLE_READ_SCOPES);
    expect(access().missingEntra).toBeNull();
    expect(ensureEntraActions).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Grant consent");
    expect(container.textContent).not.toContain("Global Administrator");
  } finally {
    await unmount();
  }
});

it.each([new AzureHttpError(403, "sensitive denied body"), new Error("sensitive unknown body")])(
  "keeps failed checks separate from gaps and never exposes diagnostics",
  async (error) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ value: [{ actions: ["*"] }] }))));
    vi.mocked(ensureEntraActions).mockRejectedValue(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { access, container, unmount } = await renderAccess();
    try {
      await vi.waitFor(() => expect(access().status).toBe("error"));
      expect(access().failure).toMatchObject({ kind: error instanceof AzureHttpError ? "denied" : "unknown", operation: "check" });
      expect(access().missingEntra).toBeNull();
      expect(container.textContent).toContain("Couldn't verify access.");
      expect(container.querySelector('[role="alert"]')).not.toBeNull();
      expect(container.textContent).not.toContain("sensitive");
      expect(JSON.stringify(access())).not.toContain("sensitive");
      await act(async () => {
        await expect(access().check(correlationId)).rejects.toThrow("Core Infra access check failed");
      });
      expect(log).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ correlationId, operation: "check" }));
      expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive");
    } finally {
      await unmount();
    }
  },
);
