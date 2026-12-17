/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { createAppContext } from "../../appContext";
import type { AzureTokenGetter } from "../../auth/msal";
import { useAzureTokenV2 } from "../useAzureTokenV2";

const mocks = vi.hoisted(() => ({ getToken: vi.fn(async () => "arm-token") }));
vi.mock("../../auth/msal", () => ({ getToken: mocks.getToken }));

const azureAccount = { homeAccountId: "home", environment: "login", tenantId: "home-tenant", localAccountId: "local", username: "user@example.com" };

async function tokenGetter(prerequisitesMet: boolean) {
  const appStore = createAppContext();
  appStore.update("azure_login_v2", { title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "complete", azureAccount, azureTenantId: "picked-tenant" });
  let getAzureToken!: AzureTokenGetter;
  function Probe() {
    ({ getAzureToken } = useAzureTokenV2(appStore.getSnapshot(), "azure_login_v2", prerequisitesMet));
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe />));
  await act(async () => root.unmount());
  return getAzureToken;
}

describe("useAzureTokenV2", () => {
  it("gets tokens as Azure Login 2's account in the tenant it picked", async () => {
    const getAzureToken = await tokenGetter(true);
    await expect(getAzureToken(["arm"])).resolves.toBe("arm-token");
    expect(mocks.getToken).toHaveBeenCalledWith(azureAccount, ["arm"], "picked-tenant");
  });

  it("asks for the sign-in while the card's prerequisites aren't complete", async () => {
    const getAzureToken = await tokenGetter(false);
    await expect(getAzureToken(["arm"])).rejects.toThrow("Sign in on the Azure login 2 card first");
  });
});
