/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { BrowserAuthError, InteractionRequiredAuthError } from "@azure/msal-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AzureAccount } from "../../types";

const { msalMocks } = vi.hoisted(() => ({
  msalMocks: { acquireTokenSilent: vi.fn(), acquireTokenRedirect: vi.fn() },
}));

vi.mock("@azure/msal-browser", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@azure/msal-browser")>()),
  PublicClientApplication: class {
    initialize = async () => {};
    acquireTokenSilent = msalMocks.acquireTokenSilent;
    acquireTokenRedirect = msalMocks.acquireTokenRedirect;
  },
}));
vi.mock("../../config/azureConfig", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../config/azureConfig")>()),
  AZURE_CLIENT_ID: "client-1",
}));

const { ensureScopeConsent, getToken, hasScopeConsent, isSessionExpired, renewSession, SessionExpiredError, sessionExpiry, stripMsalRedirectHash } = await import("../msal");

const account = { tenantId: "tenant-1", username: "installer@example.com" } as AzureAccount;
const graph = ["https://graph.microsoft.com/User.Read"];

describe("isSessionExpired", () => {
  it("is true for a refresh token that ran out and a renewal the browser blocked", () => {
    expect(isSessionExpired(new InteractionRequiredAuthError("login_required", ""))).toBe(true);
    expect(isSessionExpired(new InteractionRequiredAuthError("refresh_token_expired", ""))).toBe(true);
    expect(isSessionExpired(new InteractionRequiredAuthError("no_tokens_found", ""))).toBe(true);
    expect(isSessionExpired(new BrowserAuthError("timed_out", ""))).toBe(true);
  });

  it("is false for missing consent and other failures", () => {
    expect(isSessionExpired(new InteractionRequiredAuthError("consent_required", ""))).toBe(false);
    expect(isSessionExpired(new InteractionRequiredAuthError("invalid_grant", "AADSTS65001", "consent_required"))).toBe(false);
    expect(isSessionExpired(new Error("AADSTS90072"))).toBe(false);
  });
});

describe("stripMsalRedirectHash", () => {
  it("removes temporary Microsoft redirect parameters and preserves an app fragment", () => {
    window.history.replaceState({}, "", "/core/?account=org&repo=repo&env=TEST#details&code=secret&client_info=info&state=oauth&session_state=session&clientdata=data");

    expect(stripMsalRedirectHash()).toBe(true);
    expect(window.location.hash).toBe("#details");
    expect(window.location.search).toBe("?account=org&repo=repo&env=TEST");

    window.history.replaceState({}, "", "/core/?account=org#code=secret&state=oauth&session_state=session");
    expect(stripMsalRedirectHash()).toBe(true);
    expect(window.location.hash).toBe("");
  });

  it("does not remove unrelated app fragments", () => {
    window.history.replaceState({}, "", "/core/#details");

    expect(stripMsalRedirectHash()).toBe(false);
    expect(window.location.hash).toBe("#details");
  });
});

describe("getToken", () => {
  beforeEach(() => {
    msalMocks.acquireTokenSilent.mockReset();
    msalMocks.acquireTokenRedirect.mockReset().mockResolvedValue(undefined);
  });

  // A token clears an earlier report, which also resets it between tests.
  afterEach(async () => {
    msalMocks.acquireTokenSilent.mockReset().mockResolvedValue({ accessToken: "token" });
    await getToken(account, graph);
    expect(sessionExpiry.getSnapshot()).toBeNull();
  });

  it("reports a session that ran out without leaving the page", async () => {
    const expired = new InteractionRequiredAuthError("login_required", "");
    msalMocks.acquireTokenSilent.mockRejectedValue(expired);
    const error = await getToken(account, graph).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(SessionExpiredError);
    expect(error).toMatchObject({ name: "SessionExpiredError", message: expect.stringContaining("Azure login 2"), cause: expired });
    expect(isSessionExpired(error)).toBe(true);
    expect(sessionExpiry.getSnapshot()).toMatchObject({ account, scopes: graph });
    expect(msalMocks.acquireTokenRedirect).not.toHaveBeenCalled();
  });

  it("keeps the first report for calls that ran out together", async () => {
    msalMocks.acquireTokenSilent.mockRejectedValue(new InteractionRequiredAuthError("login_required", ""));
    await Promise.allSettled([getToken(account, graph), getToken(account, ["https://management.azure.com/.default"])]);
    expect(sessionExpiry.getSnapshot()?.scopes).toEqual(graph);
  });

  it("tells an expired sign-in apart from missing consent when checking consent", async () => {
    msalMocks.acquireTokenSilent.mockRejectedValue(new InteractionRequiredAuthError("login_required", ""));
    await expect(hasScopeConsent(account, graph)).rejects.toBeInstanceOf(SessionExpiredError);
    msalMocks.acquireTokenSilent.mockRejectedValue(new InteractionRequiredAuthError("consent_required", ""));
    await expect(hasScopeConsent(account, graph)).resolves.toBe(false);
  });

  it("asks for a new sign-in from the card instead of redirecting when consent is checked on an expired one", async () => {
    msalMocks.acquireTokenSilent.mockRejectedValue(new InteractionRequiredAuthError("login_required", ""));
    await expect(ensureScopeConsent(account, graph)).rejects.toBeInstanceOf(SessionExpiredError);
    expect(sessionExpiry.getSnapshot()).toMatchObject({ account, scopes: graph });
    expect(msalMocks.acquireTokenRedirect).not.toHaveBeenCalled();
  });

  it("retries without the bridge page when the app has not registered it", async () => {
    msalMocks.acquireTokenSilent
      .mockRejectedValueOnce(new Error("invalid_client: AADSTS50011: redirect URI mismatch"))
      .mockResolvedValueOnce({ accessToken: "token" });
    await expect(getToken(account, graph)).resolves.toBe("token");
    expect(msalMocks.acquireTokenSilent.mock.calls[0][0]).toHaveProperty("redirectUri");
    expect(msalMocks.acquireTokenSilent.mock.calls[1][0]).not.toHaveProperty("redirectUri");
  });

  it("leaves missing consent to the caller", async () => {
    msalMocks.acquireTokenSilent.mockRejectedValue(new InteractionRequiredAuthError("consent_required", ""));
    await expect(getToken(account, graph)).rejects.toBeInstanceOf(InteractionRequiredAuthError);
    expect(sessionExpiry.getSnapshot()).toBeNull();
  });
});

describe("renewSession", () => {
  it("runs the caller's preparation, then signs in again for the same account", async () => {
    msalMocks.acquireTokenRedirect.mockReset().mockResolvedValue(undefined);
    const beforeRedirect = vi.fn();
    await renewSession({ account, scopes: graph, authority: "https://login.microsoftonline.com/tenant-1", beforeRedirect });
    expect(beforeRedirect).toHaveBeenCalledOnce();
    expect(msalMocks.acquireTokenRedirect).toHaveBeenCalledWith({ scopes: graph, account, loginHint: account.username, authority: "https://login.microsoftonline.com/tenant-1" });
  });
});
