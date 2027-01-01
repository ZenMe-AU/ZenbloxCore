/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import {
  BrowserAuthError,
  BrowserAuthErrorCodes,
  InteractionRequiredAuthError,
  InteractionRequiredAuthErrorCodes,
  PublicClientApplication,
} from "@azure/msal-browser";
import { AZURE_CLIENT_ID } from "../config/azureConfig";
import { appUrl } from "../logic/oauth";
import type { AzureAccount } from "../types";

export const MSA_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad"; // Microsoft consumer tenant (MSA accounts)

export function cleanTenantId(tenant?: string | null): string | undefined {
  const tid = tenant?.trim();
  return !tid || tid === "undefined" || tid === "null" ? undefined : tid;
}

export const PINNED_TENANT_ID = cleanTenantId(import.meta.env.VITE_AZURE_TENANT_ID);
export const LOGIN_AUTHORITY = `https://login.microsoftonline.com/${PINNED_TENANT_ID ?? "common"}`;

// MSAL v5 pop-ups and hidden iframes answer through this page; it must be a SPA redirect URI on the Entra app.
export const bridgeRedirectUri = () => new URL("redirect.html", appUrl()).href;

let _msal: PublicClientApplication | null = null;
let _initialized = false;

const MSAL_REDIRECT_HASH_KEYS = new Set([
  "code", "error", "error_description", "client_info", "state", "session_state", "clientdata",
  "id_token", "access_token", "token_type", "expires_in", "scope", "claims", "correlation_id",
]);

export function stripMsalRedirectHash(): boolean {
  if (typeof window === "undefined" || !window.location.hash) return false;

  const segments = window.location.hash.slice(1).split("&");
  const remaining = segments.filter((segment) => {
    const key = segment.split("=", 1)[0];
    return !MSAL_REDIRECT_HASH_KEYS.has(key);
  });
  if (remaining.length === segments.length) return false;

  const hash = remaining.length > 0 ? `#${remaining.join("&")}` : "";
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${hash}`);
  return true;
}

export async function getMsal(): Promise<PublicClientApplication | null> {
  if (!AZURE_CLIENT_ID) return null;
  if (!_msal) {
    _msal = new PublicClientApplication({
      auth: {
        clientId: AZURE_CLIENT_ID,
        authority: LOGIN_AUTHORITY,
        redirectUri: appUrl(),
      },
      cache: { cacheLocation: "sessionStorage" },
    });
  }
  if (!_initialized) {
    await _msal.initialize();
    _initialized = true;
  }
  return _msal;
}

// Entra checks the redirect URI on refresh-token requests too, so an app without the bridge registered retries without it.
export async function acquireSilent(msal: PublicClientApplication, request: Parameters<PublicClientApplication["acquireTokenSilent"]>[0]) {
  try {
    return await msal.acquireTokenSilent({ ...request, redirectUri: bridgeRedirectUri() });
  } catch (err) {
    if (!String(err).includes("AADSTS50011")) throw err;
    return msal.acquireTokenSilent(request);
  }
}

export async function ensureScopeConsent(account: AzureAccount, scopes: string[], overrideTenantId?: string): Promise<boolean> {
  const msal = await getMsal();
  if (!msal) return false;
  const tenant = PINNED_TENANT_ID ?? cleanTenantId(overrideTenantId) ?? account.tenantId;
  const authority = tenant && tenant !== MSA_TENANT ? `https://login.microsoftonline.com/${tenant}` : undefined;
  const request = {
    scopes,
    account,
    ...(authority ? { authority } : {}),
    loginHint: account.username,
  };

  try {
    await acquireSilent(msal, request);
    return false;
  } catch (err) {
    // Signing in again leaves the page, so the Azure Login 2 card asks the user first.
    if (isSessionExpired(err)) {
      reportSessionExpired({ account, scopes, authority });
      throw new SessionExpiredError(err);
    }
    //TODO: Interpret the error to identify what went wrong and better communicate it to the user.
    // https://learn.microsoft.com/en-us/javascript/api/@azure/msal-node/interactionrequiredautherror?view=msal-js-latest
    if (!(err instanceof InteractionRequiredAuthError)) throw err;
  }
  //TODO: Improve the handover from silent to interactive by writing a message to the UI, and showing a popup instead of replacing the window with a crypting message from EntraID.

  // Navigates away; nothing after this runs. The user re-runs the card on their way back.
  await msal.acquireTokenRedirect(request);
  return true;
}

// Whether the scopes are already consented, without prompting.
export async function hasScopeConsent(account: AzureAccount, scopes: string[], overrideTenantId?: string): Promise<boolean> {
  try {
    await getToken(account, scopes, overrideTenantId);
    return true;
  } catch (err) {
    // An expired sign-in says nothing about consent; the caller shows it as such.
    if (err instanceof InteractionRequiredAuthError && !isSessionExpired(err)) return false;
    throw err;
  }
}

// ── Tokens ────────────────────────────────────────────────────────────────────

const EXPIRED_SESSION_CODES: readonly string[] = [
  InteractionRequiredAuthErrorCodes.loginRequired,
  InteractionRequiredAuthErrorCodes.noTokensFound,
  InteractionRequiredAuthErrorCodes.refreshTokenExpired,
];

// What a card sees when an Azure call's sign-in ran out; the MSAL error stays as its cause, so access checks still read it as authentication.
export class SessionExpiredError extends Error {
  constructor(cause: unknown) {
    super("Your Azure sign-in expired. Sign in again on the Azure login 2 card.", { cause });
    this.name = "SessionExpiredError";
  }
}

// The 24-hour refresh token a single-page app gets has run out, and MSAL's hidden-iframe renewal failed or timed out (browsers block its cookies).
// Missing consent fails differently (invalid_grant or consent_required).
export function isSessionExpired(err: unknown): boolean {
  if (err instanceof SessionExpiredError) return true;
  if (err instanceof InteractionRequiredAuthError) return EXPIRED_SESSION_CODES.includes(err.errorCode);
  return err instanceof BrowserAuthError && err.errorCode === BrowserAuthErrorCodes.timedOut;
}

// A sign-in that ran out, waiting for the user to sign in again from the Azure Login 2 card.
export type ExpiredSession = {
  account: AzureAccount;
  scopes: string[];
  authority?: string;
  beforeRedirect?: () => void; // What the caller needs back after the round trip, e.g. the tenant it was confirming.
};

let expiredSession: ExpiredSession | null = null;
const expiryListeners = new Set<() => void>();
const notifyExpiry = () => expiryListeners.forEach((listener) => listener());

// Calls whose tokens run out together report once; a report with something to bring back (a tenant being confirmed) takes over.
export function reportSessionExpired(session: ExpiredSession) {
  if (expiredSession && !session.beforeRedirect) return;
  expiredSession = session;
  notifyExpiry();
}

// For useSyncExternalStore in the Azure Login 2 card.
export const sessionExpiry = {
  subscribe(listener: () => void) {
    expiryListeners.add(listener);
    return () => { expiryListeners.delete(listener); };
  },
  getSnapshot: () => expiredSession,
};

// A sign-in round trip for a new refresh token, started by the user from the card; Entra's own session usually lets it through without a prompt. Navigates away.
export async function renewSession({ account, scopes, authority, beforeRedirect }: ExpiredSession): Promise<void> {
  const msal = await getMsal();
  if (!msal) return;
  beforeRedirect?.();
  await msal.acquireTokenRedirect({ scopes, account, loginHint: account.username, ...(authority ? { authority } : {}) });
}

// A token for the given scopes as one chosen identity, acquired per call; a caller holding a sign-in passes this instead of the identity.
export type AzureTokenGetter = (scopes: string[]) => Promise<string>;

export async function getToken(account: AzureAccount, scopes: string[], overrideTenantId?: string, forceRefresh = false): Promise<string> {
  const msal = await getMsal();
  if (!msal) throw new Error("MSAL not configured");

  const isArm = scopes.some((s) => s.includes("management.azure.com"));
  if (isArm && account.tenantId === MSA_TENANT && !overrideTenantId) {
    throw new Error("MSA_NEEDS_TENANT");
  }

  const tenant = PINNED_TENANT_ID ?? cleanTenantId(overrideTenantId) ?? account.tenantId;
  const authority = tenant && tenant !== MSA_TENANT ? `https://login.microsoftonline.com/${tenant}` : undefined;

  try {
    const res = await acquireSilent(msal, {
      scopes,
      account,
      forceRefresh,
      ...(authority ? { authority } : {}),
    });
    // A token means the sign-in works again, e.g. after signing out and in.
    if (expiredSession) {
      expiredSession = null;
      notifyExpiry();
    }
    return res.accessToken;
  } catch (err) {
    if (!isSessionExpired(err)) throw err;
    reportSessionExpired({ account, scopes, authority });
    throw new SessionExpiredError(err);
  }
}

let activeAccount: AzureAccount | null = null;
let activeTenantId: string | undefined;

// Called by whoever owns the selection, so this stays a mirror rather than a second source.
export function setActiveAzureIdentity(account: AzureAccount | null, tenantId?: string): void {
  activeAccount = account;
  // getToken's ?? treats "" as a real tenant, so an unloaded variable has to become undefined.
  activeTenantId = tenantId || undefined;
}

// Acquired per call rather than held: MSAL refreshes silently and callers are minutes apart.
export async function getMsToken(scopes: string[]): Promise<string | null> {
  if (!activeAccount) return null;
  return getToken(activeAccount, scopes, activeTenantId);
}

export async function requireMsToken(scopes: string[]): Promise<string> {
  const token = await getMsToken(scopes);
  if (!token) throw new Error("Sign in with Microsoft first");
  return token;
}
