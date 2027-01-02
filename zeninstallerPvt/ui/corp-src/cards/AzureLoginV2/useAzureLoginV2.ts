/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { AuthError, BrowserAuthError, BrowserAuthErrorCodes, CacheLookupPolicy, type AuthenticationResult } from "@azure/msal-browser";
import { useQuery } from "@tanstack/react-query";
import { acquireSilent, bridgeRedirectUri, cleanTenantId, getMsal, getToken, isSessionExpired, LOGIN_AUTHORITY, MSA_TENANT, PINNED_TENANT_ID, renewSession, reportSessionExpired, sessionExpiry, stripMsalRedirectHash } from "../../auth/msal";
import { listTenants } from "../../api/azureGraph";
import { ARM_SCOPES, AZURE_CLIENT_ID, LOGIN_SCOPES } from "../../config/azureConfig";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext } from "../../components/baseCard/useBaseCard";
import type { AccountInfo } from "@azure/msal-browser";
import { findIgnoreCase } from "../../logic/search";
import { checkConsent, collectConsentScopes } from "./consent";
import type { ConsentState, UseAzureLoginV2 } from "./types";
export type { UseAzureLoginV2 } from "./types";
import {
  cardId,
  getBaseCardContext,
  initialCardContext,
  initialState,
  reducer,
  resolveStatus,
  type State,
} from "./stateMachine";


// Its own key, so a tenant consent redirect started here is not confirmed by the original Azure login card on the way back.
const SESSION_KEY = "zeninstaller_arm_tenant_v2";
const CONSENT_REDIRECT_KEY = "zeninstaller_consent_redirect_v2";
const CONSENT_CONTEXT_KEY = "zeninstaller_consent_context_v2";
const CONSENT_SKIP_KEY = "zeninstaller_consent_skip_v2";

// Azure refuses writes from a sign-in without MFA; p1 is the value its policy checks.
// The ARM request also asks for MFA, because Azure refuses resource changes from a sign-in without it.
const MFA_CLAIMS = JSON.stringify({ access_token: { acrs: { essential: true, values: ["p1"] } } });

type ConsentRedirectContext = { homeAccountId: string; environment: string; tenantId: string; scopesKey: string };

const POPUP_BLOCKED: readonly string[] = [BrowserAuthErrorCodes.popupWindowError, BrowserAuthErrorCodes.emptyWindowError];
// The pop-up opened but no answer came back: closed, timed out, or e.g. its redirect URL isn't registered.
const POPUP_UNFINISHED: readonly string[] = [BrowserAuthErrorCodes.userCancelled, BrowserAuthErrorCodes.timedOut, BrowserAuthErrorCodes.redirectBridgeEmptyResponse];
const POPUP_UNFINISHED_MESSAGE = "The Microsoft window closed before finishing. Try again to continue on this page instead.";

function isPopupUnfinished(error: unknown): boolean {
  return error instanceof BrowserAuthError && POPUP_UNFINISHED.includes(error.errorCode);
}

// Microsoft answered with a refusal, as opposed to the browser failing to ask.
function isMicrosoftError(error: unknown): boolean {
  return error instanceof AuthError && !(error instanceof BrowserAuthError);
}

function isRejectedConsent(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("errorCode" in error) || typeof error.errorCode !== "string") return false;
  return ["access_denied", "consent_required", "admin_consent_required", "user_cancelled", "aadsts50020", "aadsts700171"].includes(error.errorCode.toLowerCase())
    || ("subError" in error && typeof error.subError === "string" && error.subError.toLowerCase() === "consent_required");
}

function readConsentContext(key = CONSENT_CONTEXT_KEY): ConsentRedirectContext | null {
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) throw new Error("Invalid consent redirect context");
    if (!("homeAccountId" in value) || typeof value.homeAccountId !== "string"
      || !("environment" in value) || typeof value.environment !== "string"
      || !("tenantId" in value) || typeof value.tenantId !== "string"
      || !("scopesKey" in value) || typeof value.scopesKey !== "string") {
      console.error("Azure Login: invalid consent redirect context");
      return null;
    }
    return { homeAccountId: value.homeAccountId, environment: value.environment, tenantId: value.tenantId, scopesKey: value.scopesKey };
  } catch {
    console.error("Azure Login: invalid consent redirect context");
    return null;
  }
}

type RedirectClient = { handleRedirectPromise: () => Promise<AuthenticationResult | null> };
const redirectInFlight = new WeakMap<object, Promise<AuthenticationResult | null>>();

function handleRedirectOnce(msal: RedirectClient): Promise<AuthenticationResult | null> {
  const existing = redirectInFlight.get(msal);
  if (existing) return existing;
  const pending = msal.handleRedirectPromise();
  void pending.then(stripMsalRedirectHash, stripMsalRedirectHash);
  redirectInFlight.set(msal, pending);
  void pending.then(
    () => setTimeout(() => redirectInFlight.delete(msal), 0),
    () => setTimeout(() => redirectInFlight.delete(msal), 0),
  );
  return pending;
}

// ─── Types ────────────────────────────────────────────────────────────────────

function getConsentState(state: State): ConsentState {
  if (state.lifecycle !== "consent-granted") return { lifecycle: state.lifecycle };
  const { selectedTenantId, consentClientId } = state.privateContext;
  return {
    lifecycle: state.lifecycle,
    permissionsUrl: `https://portal.azure.com/#@${encodeURIComponent(selectedTenantId)}/view/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/~/CallAnAPI/appId/${encodeURIComponent(consentClientId)}`,
  };
}

// Maps a raw MSAL/AADSTS failure to user-facing text — never surface the raw trace/correlation-id blob.
function friendlyTenantError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("AADSTS50020")) {
    return "This account isn't a member of the selected tenant. Use an account that has access or invite this account and grant it tenant and subscription access.";
  }
  if (message.includes("AADSTS700171")) {
    return "Sign-in consent was declined. Choose Sign in again to retry.";
  }
  if (message.includes("AADSTS90072")) {
    return "This account isn't a member of that tenant. Check the tenant or sign in with an account that can access it.";
  }
  return "Couldn't reach that tenant — check the tenant ID or your access, then try again.";
}

function friendlyRedirectError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("AADSTS50020")) {
    return friendlyTenantError(error);
  }
  if (message.includes("AADSTS700171")) {
    return "Sign-in consent was declined. Choose Sign in again to retry.";
  }
  if (message.includes("AADSTS90072")) {
    return friendlyTenantError(error);
  }
  return "The consent request couldn't be completed. Review your access or activate an eligible role in PIM, then try again.";
}

/*
 * Azure sign-in and tenant choice are card-local: downstream cards read the account and confirmed tenant
 * from AppContext instead.
 * It leaves out the parts that belong to the original card's neighbours: the saved-tenant auto-apply from
 * the GitHub variables, the URL restore, the app-registration result's MSA tenant, and setActiveAzureIdentity.
 */
export function useAzureLoginV2(appStore: AppContext): UseAzureLoginV2 {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { appContext } = useCardAppContext(appStore, initialCardContext);
  const { account, manualTenantId, selectedTenantId, tenantConfirmationVersion, loginError, tenantIdError } = state.privateContext;
  const [initialTenantId] = useState(() => appContext.urlParams.tenant);
  const [initialTenantPending, setInitialTenantPending] = useState(!!initialTenantId);
  const [initialTenantRestoring, setInitialTenantRestoring] = useState(!!initialTenantId);
  const initialTenantApplied = useRef(false);
  const hasActiveUrlSession = useRef(false);
  const selectionVersion = useRef(0);
  const latestState = useRef(state);
  useLayoutEffect(() => { latestState.current = state; }, [state]);
  const [consentRequestError, setConsentRequestError] = useState<string | null>(null);
  const expiredSession = useSyncExternalStore(sessionExpiry.subscribe, sessionExpiry.getSnapshot, sessionExpiry.getSnapshot);

  const tenantsQuery = useQuery({
    queryKey: [cardId, "tenants", account?.homeAccountId, account?.tenantId],
    enabled: !!account,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const acc = account!;
      const correlationId = crypto.randomUUID().replaceAll("-", "");
      try {
        const discovered = await listTenants(acc, undefined, correlationId);
        return {
          tenants: discovered,
          warning: null,
        };
      } catch {
        console.error("Azure Login: tenant listing failed", { correlationId });
        const ids = Array.from(acc.tenantProfiles?.keys() ?? []).filter((id) => id !== MSA_TENANT);
        return {
          tenants: ids.map((id) => ({ tenantId: id, displayName: id })),
          warning: ids.length > 0
            ? "Couldn't load the full tenant list. Cached tenants are shown; you can also enter a tenant ID."
            : null,
        };
      }
    },
  });
  const tenants = useMemo(() => tenantsQuery.data?.tenants ?? [], [tenantsQuery.data]);
  const tenantsLoaded = !!account && !tenantsQuery.isPending;
  const matchedTenant = tenants.find((tenant) => tenant.tenantId.toLowerCase() === manualTenantId.toLowerCase())
    ?? tenants.find((tenant) => tenant.displayName.toLowerCase() === manualTenantId.toLowerCase());

  // On mount: handle the redirect callback OR restore an existing session.
  useEffect(() => {
    let cancelled = false;
    const version = selectionVersion.current;
    const stale = () => cancelled || version !== selectionVersion.current;
    async function init() {
      try {
        if (!AZURE_CLIENT_ID) {
          stripMsalRedirectHash();
          dispatch({ type: "session-failed", error: "VITE_AZURE_CLIENT_ID is not configured. Redeploy Zeninstaller with the required environment configuration." });
          return;
        }
        const msal = await getMsal();
        if (!msal || stale()) {
          if (!stale()) {
            stripMsalRedirectHash();
            console.error("Azure Login: authentication configuration unavailable");
            dispatch({ type: "session-failed", error: "Azure authentication configuration is unavailable. Check the browser console and try redeploying Zeninstaller." });
          }
          return;
        }
        const redirectKind = sessionStorage.getItem(CONSENT_REDIRECT_KEY);
        const consentRedirect = redirectKind === "true" || redirectKind === "tenant";
        const redirectContext = consentRedirect ? readConsentContext() : null;
        const skipContext = readConsentContext(CONSENT_SKIP_KEY);
        let redirectFailed = false;
        let redirectError = false;
        let redirectFailure: unknown = null;
        let result: AuthenticationResult | null;
        try {
          result = await handleRedirectOnce(msal);
        } catch (error) {
          if (!consentRedirect || msal.getAllAccounts().length === 0) throw error;
          console.error("Azure Login: consent redirect failed");
          redirectError = true;
          redirectFailure = error;
          redirectFailed = isRejectedConsent(error);
          result = null;
        } finally {
          if (consentRedirect && !stale()) {
            sessionStorage.removeItem(CONSENT_REDIRECT_KEY);
            sessionStorage.removeItem(CONSENT_CONTEXT_KEY);
          }
        }
        if (stale()) return;

        const savedTenant = cleanTenantId(sessionStorage.getItem(SESSION_KEY));

        const tryConfirmArm = async (acc: AccountInfo, tenant: string | undefined) => {
          if (!tenant) return null;
          try {
            await getToken(acc, ARM_SCOPES, tenant);
            if (!stale()) sessionStorage.removeItem(SESSION_KEY);
            return tenant;
          } catch {
            console.error("Azure Login: tenant verification failed");
            return null;
          }
        };

        const accounts = result?.account ? [result.account] : msal.getAllAccounts();
        if (accounts.length === 0) {
          dispatch({ type: "session-empty" });
          return;
        }
        const acc = (savedTenant ? accounts.find((candidate) => candidate.tenantId === savedTenant) : undefined)
          ?? accounts.find((candidate) => candidate.tenantId !== MSA_TENANT) ?? accounts[0];
        const restoredSkip = !!skipContext && skipContext.homeAccountId === acc.homeAccountId
          && skipContext.environment === acc.environment && (!savedTenant || savedTenant === skipContext.tenantId);
        if (skipContext && !restoredSkip) sessionStorage.removeItem(CONSENT_SKIP_KEY);
        const msaTenant = Array.from(acc.tenantProfiles?.keys() ?? []).find((id) => id !== MSA_TENANT);
        const matchesIdentity = !!redirectContext
          && redirectContext.homeAccountId === acc.homeAccountId
          && redirectContext.environment === acc.environment
          && redirectContext.tenantId === savedTenant;
        const matchesRedirect = matchesIdentity
          && redirectContext.scopesKey === JSON.stringify(collectConsentScopes(appStore.getSnapshot()));
        const prefill = savedTenant ?? (restoredSkip ? skipContext.tenantId : undefined) ?? msaTenant;
        const selectedTenant = restoredSkip ? skipContext.tenantId : await tryConfirmArm(acc, savedTenant);
        if (redirectError && !stale()) setConsentRequestError(redirectFailed
          ? friendlyRedirectError(redirectFailure)
          : "The consent request couldn't be completed. Check your connection and sign-in, then try again.");
        if (!stale()) dispatch({
          type: "session-restored",
          account: acc,
          prefilledTenantId: prefill ?? PINNED_TENANT_ID ?? "",
          selectedTenantId: selectedTenant,
          consentFailed: redirectError && matchesRedirect,
          consentSkipped: restoredSkip,
        });
      } catch {
        console.error("Azure Login: session restoration failed");
        if (!stale()) dispatch({ type: "session-failed" });
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [appStore]);

  // A pop-up keeps this page loaded; the redirect remains for when a pop-up can't work. Resolves null once redirecting.
  const popupUnavailable = useRef(false);
  const popupOrRedirect = useCallback(async (popup: () => Promise<AuthenticationResult>, redirect: () => Promise<void>) => {
    if (!popupUnavailable.current) {
      try {
        return await popup();
      } catch (error) {
        if (isPopupUnfinished(error)) popupUnavailable.current = true;
        if (!(error instanceof BrowserAuthError && POPUP_BLOCKED.includes(error.errorCode))) throw error;
      }
    }
    await redirect();
    return null;
  }, []);

  const login = useCallback(async (correlationId?: string) => {
    dispatch({ type: "login-requested" });
    try {
      const msal = await getMsal();
      if (!msal) {
        dispatch({ type: "login-failed", error: "Microsoft authentication is not configured" });
        return;
      }
      const request = { scopes: LOGIN_SCOPES, authority: LOGIN_AUTHORITY, prompt: "select_account" };
      // After a redirect, the mount check above picks the session up on the way back.
      const result = await popupOrRedirect(
        () => msal.loginPopup({ ...request, redirectUri: bridgeRedirectUri() }),
        () => msal.loginRedirect(request),
      );
      if (!result) return;
      dispatch({
        type: "session-restored",
        account: result.account,
        prefilledTenantId: PINNED_TENANT_ID ?? Array.from(result.account.tenantProfiles?.keys() ?? []).find((id) => id !== MSA_TENANT) ?? "",
        selectedTenantId: null,
      });
    } catch (error) {
      console.error("Azure Login: sign-in failed", { correlationId });
      dispatch({ type: "login-failed", error: isPopupUnfinished(error) ? POPUP_UNFINISHED_MESSAGE : "Couldn't start Azure sign-in. Try again." });
    }
  }, [popupOrRedirect]);

  const confirmTenantId = useCallback(
    async (tenantIdArg?: string) => {
      if (!account) {
        setConsentRequestError("Sign in before confirming a tenant.");
        return;
      }
      const version = ++selectionVersion.current;
      const tid = (tenantIdArg ?? manualTenantId).trim();
      if (!tid) {
        dispatch({ type: "tenant-confirmation-failed", error: "Please enter your Tenant ID" });
        return;
      }
      dispatch({ type: "tenant-confirmation-started", tenantId: tid });
      try {
        const msal = await getMsal();
        if (!msal) throw new Error("Microsoft authentication is not configured");
        const isTenantAccount = (candidate: AccountInfo) => candidate.tenantId.toLowerCase() === tid.toLowerCase()
          && candidate.homeAccountId === account.homeAccountId && candidate.environment === account.environment;
        const tenantAccount = msal.getAllAccounts().find(isTenantAccount) ?? account;
        // Silent ARM acquire first (listTenants/listSubscriptions are ARM-only) — may create a new AAD tenant account in MSAL cache
        await acquireSilent(msal, {
          scopes: ARM_SCOPES,
          account: tenantAccount,
          authority: `https://login.microsoftonline.com/${tid}`,
        });
        // Re-query cache and keep the best account for this tenant
        const bestAccount = msal.getAllAccounts().find(isTenantAccount) ?? tenantAccount;
        if (version === selectionVersion.current) dispatch({ type: "tenant-confirmed", tenantId: tid, account: bestAccount });
        return;
      } catch (err) {
        if (version !== selectionVersion.current) return;
        // The sign-in ran out: the expiry dialog signs in again for this tenant, which confirms it on the way back.
        if (isSessionExpired(err)) {
          dispatch({ type: "tenant-confirmation-failed", error: "Your Azure sign-in expired. Sign in again to confirm this tenant." });
          reportSessionExpired({
            account,
            scopes: ARM_SCOPES,
            authority: `https://login.microsoftonline.com/${tid}`,
            beforeRedirect: () => sessionStorage.setItem(SESSION_KEY, tid),
          });
          return;
        }
        console.error("Azure Login: tenant verification failed");
        dispatch({ type: "tenant-confirmation-failed", error: friendlyTenantError(err) });
      }
    },
    [account, manualTenantId]
  );

  // Pick a tenant from the dropdown → point at it and confirm ARM access.
  const selectTenant = useCallback(
    (tenantId: string, fromUser = false) => {
      const tid = tenantId.trim();
      setInitialTenantRestoring(false);
      setConsentRequestError(null);
      sessionStorage.removeItem(CONSENT_SKIP_KEY);
      if (fromUser) {
        if (!account || !tid) {
          setConsentRequestError("Sign in and select a tenant before requesting consent.");
          return;
        }
        const version = ++selectionVersion.current;
        dispatch({ type: "tenant-confirmation-started", tenantId: tid });
        void (async () => {
          let previousTenant: string | null = null;
          let savedTenant = false;
          try {
            const currentScopes = collectConsentScopes(appStore.getSnapshot());
            if (currentScopes.length === 0) throw new Error("No Azure delegated permissions have been declared");
            const msal = await getMsal();
            if (!msal) throw new Error("Microsoft authentication is not configured");
            if (version !== selectionVersion.current
              || JSON.stringify(currentScopes) !== JSON.stringify(collectConsentScopes(appStore.getSnapshot()))) {
              throw new Error("Azure selection or permissions changed");
            }
            const armScopes = currentScopes.filter((scope) => scope.resource === "https://management.azure.com").map((scope) => scope.scope);
            const extraScopes = currentScopes.filter((scope) => scope.resource !== "https://management.azure.com").map((scope) => scope.scope);
            const authority = `https://login.microsoftonline.com/${tid}`;
            const tenantAccount = msal.getAllAccounts().find((candidate) => candidate.tenantId === tid) ?? account;
            // Silent first. MSAL's hidden iframe is skipped: it is slow enough to get the pop-up below blocked.
            const alreadyGranted = await Promise.all([{ scopes: ARM_SCOPES, claims: MFA_CLAIMS }, ...currentScopes.map(({ scope }) => ({ scopes: [scope] }))].map((request) =>
              msal.acquireTokenSilent({ ...request, account: tenantAccount, authority, cacheLookupPolicy: CacheLookupPolicy.AccessTokenAndRefreshToken }),
            )).then(() => true, () => false);
            if (version !== selectionVersion.current) return;
            let confirmedAccount = tenantAccount;
            if (!alreadyGranted) {
              const request = { account, authority, scopes: [...new Set([...ARM_SCOPES, ...armScopes])], extraScopesToConsent: extraScopes, claims: MFA_CLAIMS };
              // Azure Login's consent standard omits authority prechecks; see TECHNICAL_DESIGN.md
              // for the advance notice and recovery required by the refactor.
              const result = await popupOrRedirect(
                () => msal.loginPopup({ ...request, redirectUri: bridgeRedirectUri() }),
                async () => {
                  previousTenant = sessionStorage.getItem(SESSION_KEY);
                  sessionStorage.setItem(SESSION_KEY, tid);
                  savedTenant = true;
                  sessionStorage.setItem(CONSENT_REDIRECT_KEY, "tenant");
                  sessionStorage.setItem(CONSENT_CONTEXT_KEY, JSON.stringify({
                    homeAccountId: account.homeAccountId, environment: account.environment, tenantId: tid, scopesKey: JSON.stringify(currentScopes),
                  } satisfies ConsentRedirectContext));
                  await msal.loginRedirect(request);
                },
              );
              if (version !== selectionVersion.current) return;
              if (!result) {
                dispatch({ type: "tenant-consent-redirected" });
                return;
              }
              confirmedAccount = result.account;
            }
            sessionStorage.setItem(SESSION_KEY, tid);
            dispatch({ type: "tenant-confirmed", tenantId: tid, account: confirmedAccount });
          } catch (error) {
            if (savedTenant && version === selectionVersion.current) {
              sessionStorage.removeItem(CONSENT_REDIRECT_KEY);
              sessionStorage.removeItem(CONSENT_CONTEXT_KEY);
              if (previousTenant === null) sessionStorage.removeItem(SESSION_KEY);
              else sessionStorage.setItem(SESSION_KEY, previousTenant);
            }
            console.error("Azure Login: combined consent request failed");
            if (version === selectionVersion.current) dispatch({
              type: "tenant-confirmation-failed",
              error: isPopupUnfinished(error) ? POPUP_UNFINISHED_MESSAGE
                : isMicrosoftError(error) ? friendlyRedirectError(error)
                : "Couldn't start the consent request. Check your Azure sign-in and try again.",
              consentFailed: true,
            });
          }
        })();
        return;
      }
      void confirmTenantId(tid);
    },
    [account, appStore, confirmTenantId, popupOrRedirect]
  );

  useEffect(() => {
    if (initialTenantApplied.current || !initialTenantPending || !initialTenantId || !account || !tenantsLoaded) return;
    initialTenantApplied.current = true;
    setInitialTenantPending(false);
    if (selectionVersion.current || selectedTenantId || state.privateContext.consentFailed) return;
    const match = tenants.find((tenant) => tenant.tenantId.toLowerCase() === initialTenantId.toLowerCase())
      ?? findIgnoreCase(tenants, (tenant) => tenant.displayName, initialTenantId);
    if (PINNED_TENANT_ID && match?.tenantId.toLowerCase() !== PINNED_TENANT_ID.toLowerCase()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL restoration starts external tenant verification.
    if (match) void confirmTenantId(match.tenantId);
    else dispatch({ type: "manual-tenant-changed", tenantId: initialTenantId });
  }, [initialTenantPending, initialTenantId, account, tenantsLoaded, tenants, selectedTenantId, state.privateContext.consentFailed, confirmTenantId]);

  // One MSAL client serves both Azure login cards, so this clears the original card's cached tokens too.
  const logout = useCallback(async () => {
    selectionVersion.current++;
    dispatch({ type: "logout-completed" });
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(CONSENT_REDIRECT_KEY);
      sessionStorage.removeItem(CONSENT_CONTEXT_KEY);
      sessionStorage.removeItem(CONSENT_SKIP_KEY);
      const msal = await getMsal();
      if (!msal) throw new Error("Microsoft authentication is not configured");
      await msal.clearCache();
    } catch {
      console.error("Azure Login: local sign-out failed");
      dispatch({ type: "login-failed", error: "Couldn't clear the Azure session. Sign in again and retry sign-out." });
    }
  }, []);

  // Reserved for manually refreshing the Azure session and tenant data.
  const refresh = useCallback(() => { void tenantsQuery.refetch(); }, [tenantsQuery.refetch]);

  // ── Projection ────────────────────────────────────────────────────────────
  const tenantId = selectedTenantId ? PINNED_TENANT_ID ?? selectedTenantId : null;
  const consentListing = useMemo(() => {
    try {
      return { scopes: collectConsentScopes(appContext), error: null };
    } catch {
      console.error("Azure Login: consent permission listing failed");
      return { scopes: [], error: "Couldn't read the cards' Azure permissions. Check their configuration." };
    }
  }, [appContext]);
  const consentScopes = consentListing.scopes;
  const scopesKey = JSON.stringify(consentScopes);
  const consentQuery = useQuery({
    // A new confirmation must recheck even when the tenant and scopes are unchanged.
    queryKey: [cardId, "consent", account?.homeAccountId, account?.localAccountId, account?.environment, tenantId, tenantConfirmationVersion, scopesKey],
    enabled: !!account && !!tenantId && !!AZURE_CLIENT_ID && consentScopes.length > 0,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      try {
        return await checkConsent(account!, tenantId!, consentScopes);
      } catch (error) {
        console.error("Azure Login: consent check failed");
        throw error;
      }
    },
  });
  const consentResults = consentQuery.isError ? [] : consentQuery.data ?? [];
  const consentError = consentListing.error ?? (consentQuery.isError ? "Couldn't check Azure consent. Check your sign-in and try again." : null) ?? consentRequestError;
  const consentClientId = account && tenantId && !expiredSession && AZURE_CLIENT_ID && !consentQuery.isFetching && !consentListing.error && !consentQuery.isError
    && consentScopes.length > 0 && consentResults.length === consentScopes.length
    && consentResults.every((result, index) => result.scope.scope === consentScopes[index].scope && result.user === "available")
    ? AZURE_CLIENT_ID : undefined;
  // Project immediately so stale consent never unlocks dependent cards while the reducer catches up.
  const resolution = resolveStatus({
    state, tenantId, consentGranted: !!consentClientId, sessionExpired: !!expiredSession,
    consentCheckFailed: !!consentListing.error || consentQuery.isError,
    consentRequestFailed: !!consentRequestError && !consentClientId,
  });
  const expectedConsentState = resolution.lifecycle;
  const projectedState = tenantId && state.lifecycle !== expectedConsentState
    ? reducer(state, consentClientId ? { type: "consent-granted", clientId: consentClientId, tenantId } : { type: "consent-unconfirmed" })
    : state;
  const restoringInitialTenant = !!account && initialTenantRestoring;
  const baseCardContext = getBaseCardContext(restoringInitialTenant
    ? { ...initialState, baseCardContext: projectedState.baseCardContext }
    : projectedState, tenants);
  useEffect(() => {
    if (!restoringInitialTenant || initialTenantPending || state.lifecycle === "confirming-tenant"
      || (tenantId && !state.privateContext.consentSkipped && consentQuery.isFetching)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Finish the one-time restoration after its async checks settle.
    setInitialTenantRestoring(false);
  }, [restoringInitialTenant, initialTenantPending, state.lifecycle, state.privateContext.consentSkipped, tenantId, consentQuery.isFetching]);
  useEffect(() => {
    if (tenantId && state.lifecycle !== expectedConsentState) {
      dispatch(consentClientId ? { type: "consent-granted", clientId: consentClientId, tenantId } : { type: "consent-unconfirmed" });
    }
  }, [tenantId, consentClientId, expectedConsentState, state.lifecycle, expiredSession]);
  const [consentBusy, setConsentBusy] = useState(false);
  const consentPending = useRef(false);
  const continueWithoutConsent = () => {
    const selected = manualTenantId.trim();
    if (!account || !selected || !state.privateContext.consentFailed || consentPending.current) {
      console.error("Azure Login: continuation requires a tenant and failed consent attempt");
      setConsentRequestError("Sign in, select a tenant and try consent before continuing without it.");
      return;
    }
    sessionStorage.setItem(CONSENT_SKIP_KEY, JSON.stringify({
      homeAccountId: account.homeAccountId, environment: account.environment, tenantId: selected, scopesKey,
    } satisfies ConsentRedirectContext));
    sessionStorage.removeItem(SESSION_KEY);
    setConsentRequestError(null);
    dispatch({ type: "consent-skipped" });
  };
  const requestConsent = async () => {
    if (!account || !tenantId || consentPending.current || consentListing.error) {
      setConsentRequestError("Confirm your Azure account and tenant before requesting consent.");
      return;
    }
    const version = selectionVersion.current;
    consentPending.current = true;
    setConsentBusy(true);
    setConsentRequestError(null);
    let savedTenant = false;
    let previousTenant: string | null = null;
    try {
      const msal = await getMsal();
      if (!msal) throw new Error("Microsoft authentication is not configured");
      const currentScopes = collectConsentScopes(appStore.getSnapshot());
      const currentIdentity = latestState.current.privateContext;
      if (version !== selectionVersion.current || currentIdentity.selectedTenantId !== tenantId
        || currentIdentity.account?.homeAccountId !== account.homeAccountId
        || currentIdentity.account.localAccountId !== account.localAccountId
        || currentIdentity.account.environment !== account.environment
        || JSON.stringify(currentScopes) !== scopesKey) throw new Error("Azure identity or permissions changed before consent");
      const firstResource = currentScopes[0]?.resource;
      if (!firstResource) throw new Error("No Azure delegated permissions have been declared");
      const request = {
        account,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        scopes: currentScopes.filter((scope) => scope.resource === firstResource).map((scope) => scope.scope),
        extraScopesToConsent: currentScopes.filter((scope) => scope.resource !== firstResource).map((scope) => scope.scope),
      };
      // Azure Login's consent standard omits authority prechecks; see TECHNICAL_DESIGN.md
      // for the advance notice and recovery required by the refactor.
      const result = await popupOrRedirect(
        () => msal.acquireTokenPopup({ ...request, redirectUri: bridgeRedirectUri() }),
        async () => {
          previousTenant = sessionStorage.getItem(SESSION_KEY);
          sessionStorage.setItem(SESSION_KEY, tenantId);
          savedTenant = true;
          sessionStorage.setItem(CONSENT_REDIRECT_KEY, "true");
          sessionStorage.setItem(CONSENT_CONTEXT_KEY, JSON.stringify({
            homeAccountId: account.homeAccountId, environment: account.environment, tenantId, scopesKey: JSON.stringify(currentScopes),
          } satisfies ConsentRedirectContext));
          await msal.acquireTokenRedirect(request);
        },
      );
      if (result && version === selectionVersion.current) await consentQuery.refetch();
    } catch (error) {
      console.error("Azure Login: consent request failed");
      const unfinished = isPopupUnfinished(error);
      const refused = isMicrosoftError(error);
      if ((unfinished || refused) && version === selectionVersion.current) dispatch({ type: "consent-failed" });
      if (savedTenant && version === selectionVersion.current) {
        sessionStorage.removeItem(CONSENT_REDIRECT_KEY);
        sessionStorage.removeItem(CONSENT_CONTEXT_KEY);
        if (previousTenant === null) sessionStorage.removeItem(SESSION_KEY);
        else sessionStorage.setItem(SESSION_KEY, previousTenant);
      }
      if (version === selectionVersion.current) setConsentRequestError(unfinished ? POPUP_UNFINISHED_MESSAGE
        : refused ? friendlyRedirectError(error)
        : "Couldn't start the consent request. Check your Azure sign-in and try again.");
    } finally {
      consentPending.current = false;
      setConsentBusy(false);
    }
  };
  const initialTenantMatch = initialTenantId
    ? tenants.find((tenant) => tenant.tenantId.toLowerCase() === initialTenantId.toLowerCase())
      ?? findIgnoreCase(tenants, (tenant) => tenant.displayName, initialTenantId)
    : undefined;
  const urlInitialised = !initialTenantId || (tenantsLoaded && (
    !initialTenantMatch || state.lifecycle === "confirming-tenant" || !!tenantId || state.lifecycle === "error"
  ));
  useEffect(() => {
    if (!urlInitialised || state.lifecycle === "confirming-tenant") return;
    if (account) hasActiveUrlSession.current = true;
    else if (!hasActiveUrlSession.current) return;
    appStore.updateUrl({ tenant: tenantId ?? undefined });
  }, [appStore, account, urlInitialised, state.lifecycle, tenantId]);
  useEffect(() => {
    const publishIdentity = !!account && !!tenantId && baseCardContext.lifecycle === "complete";
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: baseCardContext.stateMachine.currentState,
      permissions: { status: "partial", azure: { tokenScopes: [...LOGIN_SCOPES, ...ARM_SCOPES] } },
      azureAccount: publishIdentity ? {
        homeAccountId: account.homeAccountId,
        environment: account.environment,
        tenantId: account.tenantId,
        localAccountId: account.localAccountId,
        username: account.username,
      } : null,
      azureTenantId: publishIdentity ? tenantId : null,
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, baseCardContext.stateMachine.currentState, account, tenantId]);

  // Signing in again leaves the page, so it waits for the user's click rather than interrupting their work.
  const [renewing, setRenewing] = useState(false);
  const [renewError, setRenewError] = useState<string | null>(null);
  const signInAgain = useCallback(async () => {
    if (!expiredSession) return;
    setRenewing(true);
    setRenewError(null);
    try {
      await renewSession(expiredSession);
    } catch {
      console.error("Azure Login: session renewal failed");
      setRenewError("Couldn't start Azure sign-in. Try again.");
      setRenewing(false);
    }
  }, [expiredSession]);

  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      signedInUsername: account?.username ?? null,
      loginError,
      tenants,
      tenantsLoaded,
      initialTenantPending,
      tenantsRefreshing: tenantsQuery.isFetching && !tenantsQuery.isPending,
      tenantsError: tenantsQuery.data?.warning ?? (tenantsQuery.isError ? "Couldn't load the tenant list. Try again." : null),
      tenantPinned: !!PINNED_TENANT_ID,
      manualTenantId: PINNED_TENANT_ID ?? matchedTenant?.tenantId ?? manualTenantId,
      tenantIdError,
      expiredUsername: expiredSession?.account.username ?? null,
      renewing,
      renewError,
      signInAgain,
      login,
      logout,
      refresh,
      setManualTenantId: (tenantIdValue) => dispatch({ type: "manual-tenant-changed", tenantId: tenantIdValue }),
      selectTenant,
      consent: getConsentState(projectedState),
      consentScopes,
      consentResults,
      consentChecking: consentQuery.isFetching,
      consentError,
      consentBusy,
      consentSkipped: projectedState.lifecycle === "consent-skipped",
      consentFailed: state.privateContext.consentFailed,
      issue: resolution.issue,
      requestConsent,
      continueWithoutConsent,
      recheckConsent: () => {
        if (!account || !tenantId || expiredSession || consentListing.error || consentScopes.length === 0) {
          setConsentRequestError("Confirm your Azure account and tenant and check the permission configuration before rechecking consent.");
          return;
        }
        void consentQuery.refetch();
      },
    },
  };
}
