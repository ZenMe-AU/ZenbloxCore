/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import type { AuthenticationResult } from "@azure/msal-browser";
import { useQuery } from "@tanstack/react-query";
import { cleanTenantId, getMsal, getToken, isSessionExpired, LOGIN_AUTHORITY, MSA_TENANT, PINNED_TENANT_ID, renewSession, reportSessionExpired, sessionExpiry } from "../../auth/msal";
import { listTenants } from "../../api/azureGraph";
import { ARM_SCOPES, AZURE_CLIENT_ID, LOGIN_SCOPES } from "../../config/azureConfig";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext } from "../../components/useBaseCard";
import type { AzureAccount, AzureTenant } from "../../types";
import { findIgnoreCase } from "../../logic/search";
import { checkConsent, collectConsentScopes, type ConsentResult, type ConsentScope } from "./consent";
import {
  cardId,
  getBaseCardContext,
  initialCardContext,
  initialState,
  reducer,
  type Lifecycle,
  type State,
} from "./stateMachine";


// Its own key, so a tenant consent redirect started here is not confirmed by the original Azure login card on the way back.
const SESSION_KEY = "zeninstaller_arm_tenant_v2";
const CONSENT_REDIRECT_KEY = "zeninstaller_consent_redirect_v2";

type RedirectClient = { handleRedirectPromise: () => Promise<AuthenticationResult | null> };
const redirectInFlight = new WeakMap<object, Promise<AuthenticationResult | null>>();

function handleRedirectOnce(msal: RedirectClient): Promise<AuthenticationResult | null> {
  const existing = redirectInFlight.get(msal);
  if (existing) return existing;
  const pending = msal.handleRedirectPromise();
  redirectInFlight.set(msal, pending);
  void pending.then(
    () => setTimeout(() => redirectInFlight.delete(msal), 0),
    () => setTimeout(() => redirectInFlight.delete(msal), 0),
  );
  return pending;
}

// ─── Types ────────────────────────────────────────────────────────────────────

type ConsentState =
  | { lifecycle: "consent-granted"; permissionsUrl: string }
  | { lifecycle: Exclude<Lifecycle, "consent-granted"> };

function getConsentState(state: State): ConsentState {
  if (state.lifecycle !== "consent-granted") return { lifecycle: state.lifecycle };
  const { confirmedTenantId, consentClientId } = state.privateContext;
  return {
    lifecycle: state.lifecycle,
    permissionsUrl: `https://portal.azure.com/#@${encodeURIComponent(confirmedTenantId)}/view/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/~/CallAnAPI/appId/${encodeURIComponent(consentClientId)}`,
  };
}

export interface UseAzureLoginV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: {
    baseCardContext: UseAzureLoginV2["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    signedInUsername: string | null;
    loginError: string | null;
    tenants: AzureTenant[];
    tenantsLoaded: boolean;
    tenantsRefreshing: boolean;
    tenantsError: string | null;
    tenantPinned: boolean;
    manualTenantId: string;
    tenantIdError: string | null;
    expiredUsername: string | null; // Whose sign-in ran out, reported by any Azure call; null while it works.
    renewing: boolean;
    renewError: string | null;
    signInAgain: () => Promise<void>;
    login: () => Promise<void>;
    logout: () => Promise<void>;
    refresh: () => void;
    setManualTenantId: (id: string) => void;
    selectTenant: (tenantId: string, fromUser?: boolean) => void;
    consent: ConsentState;
    consentScopes: readonly ConsentScope[];
    consentResults: readonly ConsentResult[];
    consentChecking: boolean;
    consentError: string | null;
    consentBusy: boolean;
    consentSkipped: boolean;
    requestConsent: () => Promise<void>;
    continueWithoutConsent: () => void;
    recheckConsent: () => void;
  };
}

// Maps a raw MSAL/AADSTS failure to user-facing text — never surface the raw trace/correlation-id blob.
function friendlyTenantError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("AADSTS90072")) {
    return "This account isn't a member of that tenant — sign in with a different account, or have an admin add it as a guest first.";
  }
  return "Couldn't reach that tenant — check the tenant ID or your access, then try again.";
}

/*
 * Azure sign-in and tenant choice, built from AzureLogin's useAzureAccount + useAzureLoginCard but with no
 * state shared with them: downstream cards read the account and confirmed tenant from AppContext instead.
 * It leaves out the parts that belong to the original card's neighbours: the saved-tenant auto-apply from
 * the GitHub variables, the URL restore, the app-registration result's MSA tenant, and setActiveAzureIdentity.
 */
export function useAzureLoginV2(appStore: AppContext): UseAzureLoginV2 {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { appContext } = useCardAppContext(appStore, initialCardContext);
  const { account, manualTenantId, confirmedTenantId, tenantConfirmationVersion, loginError, tenantIdError } = state.privateContext;
  const [initialTenantId] = useState(() => appContext.urlParams.tenant);
  const initialTenantApplied = useRef(false);
  const hasActiveUrlSession = useRef(false);
  const [consentRequestError, setConsentRequestError] = useState<string | null>(null);

  const tenantsQuery = useQuery({
    queryKey: [cardId, "tenants", account?.homeAccountId, account?.tenantId],
    enabled: !!account,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const acc = account!;
      try {
        const list = await listTenants(acc);
        if (list.length > 0) return list;
      } catch {
        /* MSA / consent — fall through to the tenantProfiles fallback */
      }
      const ids = Array.from(acc.tenantProfiles?.keys() ?? []).filter((id) => id !== MSA_TENANT);
      return ids.map((id) => ({ tenantId: id, displayName: id }));
    },
  });
  const tenants = useMemo(() => tenantsQuery.data ?? [], [tenantsQuery.data]);
  const tenantsLoaded = !!account && !tenantsQuery.isPending;
  const matchedTenant = tenants.find((tenant) => tenant.tenantId.toLowerCase() === manualTenantId.toLowerCase())
    ?? tenants.find((tenant) => tenant.displayName.toLowerCase() === manualTenantId.toLowerCase());

  // On mount: handle the redirect callback OR restore an existing session.
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        if (!AZURE_CLIENT_ID) {
          dispatch({ type: "unconfigured" });
          return;
        }
        const msal = await getMsal();
        if (!msal || cancelled) {
          if (!cancelled) dispatch({ type: "session-empty" });
          return;
        }
        const redirectKind = sessionStorage.getItem(CONSENT_REDIRECT_KEY);
        const consentRedirect = redirectKind === "true" || redirectKind === "tenant";
        let result: AuthenticationResult | null;
        try {
          result = await handleRedirectOnce(msal);
        } catch (error) {
          if (!consentRedirect || msal.getAllAccounts().length === 0) throw error;
          console.error("Azure consent redirect failed:", error);
          if (redirectKind === "tenant") sessionStorage.removeItem(SESSION_KEY);
          if (!cancelled) setConsentRequestError("The consent request was rejected after you selected a tenant.");
          result = null;
        } finally {
          if (consentRedirect) sessionStorage.removeItem(CONSENT_REDIRECT_KEY);
        }
        if (cancelled) return;

        const savedTenant = cleanTenantId(sessionStorage.getItem(SESSION_KEY));

        // Azure Login's consent standard omits authority prechecks; the target requires advance
        // notice and user initiation. This restoration path still needs that refactor.
        // Probe for an ARM token so the pending-consent redirect fires here rather than
        // surfacing later as an unexplained failure in whichever card reads ARM first.
        const tryConfirmArm = async (acc: AzureAccount, tenant: string | undefined) => {
          try {
            await getToken(acc, ARM_SCOPES, tenant);
            if (tenant) sessionStorage.removeItem(SESSION_KEY);
            return tenant ?? null;
          } catch (err) {
            // ARM consent not yet granted — redirect for ARM
            const message = err instanceof Error ? err.message : "";
            if ((message.includes("AADSTS65001") || message.includes("interaction_required")) && tenant) {
              await msal.acquireTokenRedirect({
                scopes: ARM_SCOPES,
                authority: `https://login.microsoftonline.com/${tenant}`,
              });
            }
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
        // An MSA account pre-fills its first real tenant, without treating it as user confirmation.
        const msaTenant = acc.tenantId === MSA_TENANT
          ? Array.from(acc.tenantProfiles?.keys() ?? []).find((id) => id !== MSA_TENANT)
          : undefined;
        const prefill = savedTenant ?? msaTenant;
        const confirmedTenant = await tryConfirmArm(acc, savedTenant);
        if (!cancelled) dispatch({
          type: "session-restored",
          account: acc,
          prefilledTenantId: prefill ?? PINNED_TENANT_ID ?? "",
          confirmedTenantId: confirmedTenant ?? PINNED_TENANT_ID ?? null,
        });
      } catch (err) {
        console.error("MSAL init error:", err);
        if (!cancelled) dispatch({ type: "session-empty" });
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async () => {
    dispatch({ type: "login-requested" });
    try {
      const msal = await getMsal();
      if (!msal) {
        dispatch({ type: "login-failed", error: "Microsoft authentication is not configured" });
        return;
      }
      // Navigates away to Microsoft; the mount check above picks the session up on the way back.
      await msal.loginRedirect({
        scopes: LOGIN_SCOPES,
        authority: LOGIN_AUTHORITY,
        prompt: "select_account",
      });
    } catch (err) {
      console.error("loginRedirect failed:", err);
      dispatch({ type: "login-failed", error: err instanceof Error ? err.message : "Login failed" });
    }
  }, []);

  const confirmTenantId = useCallback(
    async (tenantIdArg?: string) => {
      if (!account) return;
      const tid = (tenantIdArg ?? manualTenantId).trim();
      if (!tid) {
        dispatch({ type: "tenant-confirmation-failed", error: "Please enter your Tenant ID" });
        return;
      }
      dispatch({ type: "tenant-confirmation-started", tenantId: tid });
      const msal = await getMsal();
      if (!msal) {
        dispatch({ type: "tenant-confirmation-failed", error: "Microsoft authentication is not configured" });
        return;
      }

      // Use tenant-specific account from cache if available (avoids re-consent on repeat visits)
      const tenantAccount = msal.getAllAccounts().find((candidate) => candidate.tenantId === tid) ?? account;

      try {
        // Silent ARM acquire first (listTenants/listSubscriptions are ARM-only) — may create a new AAD tenant account in MSAL cache
        await msal.acquireTokenSilent({
          scopes: ARM_SCOPES,
          account: tenantAccount,
          authority: `https://login.microsoftonline.com/${tid}`,
        });
        // Re-query cache and keep the best account for this tenant
        const bestAccount = msal.getAllAccounts().find((candidate) => candidate.tenantId === tid) ?? tenantAccount;
        dispatch({ type: "tenant-confirmed", tenantId: tid, account: bestAccount });
        return;
      } catch (err) {
        // The sign-in ran out: the expiry dialog signs in again for this tenant, which confirms it on the way back.
        if (isSessionExpired(err)) {
          dispatch({ type: "tenant-confirmation-failed", error: "Your Azure sign-in expired. Sign in again to confirm this tenant." });
          reportSessionExpired({
            account: tenantAccount,
            scopes: ARM_SCOPES,
            authority: `https://login.microsoftonline.com/${tid}`,
            beforeRedirect: () => sessionStorage.setItem(SESSION_KEY, tid),
          });
          return;
        }
        const message = err instanceof Error ? err.message : "";
        const needsConsent = message.includes("AADSTS65001") || message.includes("interaction_required") || message.includes("MSA_NEEDS_TENANT");
        if (!needsConsent) {
          dispatch({ type: "tenant-confirmation-failed", error: friendlyTenantError(err) });
          return;
        }
      }

      // Azure Login's consent standard omits authority prechecks; see TECHNICAL_DESIGN.md
      // for the advance notice and recovery required by the refactor.
      // No cached token for this tenant → redirect for consent
      sessionStorage.setItem(SESSION_KEY, tid);
      try {
        await msal.loginRedirect({
          scopes: ARM_SCOPES,
          authority: `https://login.microsoftonline.com/${tid}`,
          prompt: "consent",
        });
        dispatch({ type: "tenant-consent-redirected" });
      } catch (err) {
        sessionStorage.removeItem(SESSION_KEY);
        dispatch({ type: "tenant-confirmation-failed", error: err instanceof Error ? err.message : "Failed to redirect" });
      }
    },
    [account, manualTenantId]
  );

  // Pick a tenant from the dropdown → point at it and confirm ARM access.
  const selectTenant = useCallback(
    (tenantId: string, fromUser = false) => {
      const tid = tenantId.trim();
      setConsentRequestError(null);
      if (fromUser) {
        if (!account || !tid) {
          setConsentRequestError("Sign in and select a tenant before requesting consent.");
          return;
        }
        dispatch({ type: "tenant-confirmation-started", tenantId: tid });
        void (async () => {
          let previousTenant: string | null = null;
          let savedTenant = false;
          try {
            const currentScopes = collectConsentScopes(appStore.getSnapshot());
            if (currentScopes.length === 0) throw new Error("No Azure delegated permissions have been declared");
            const msal = await getMsal();
            if (!msal) throw new Error("Microsoft authentication is not configured");
            const armScopes = currentScopes.filter((scope) => scope.resource === "https://management.azure.com").map((scope) => scope.scope);
            const extraScopes = currentScopes.filter((scope) => scope.resource !== "https://management.azure.com").map((scope) => scope.scope);
            previousTenant = sessionStorage.getItem(SESSION_KEY);
            sessionStorage.setItem(SESSION_KEY, tid);
            sessionStorage.setItem(CONSENT_REDIRECT_KEY, "tenant");
            savedTenant = true;
            // Azure Login's consent standard omits authority prechecks; see TECHNICAL_DESIGN.md
            // for the advance notice and recovery required by the refactor.
            await msal.loginRedirect({
              account,
              authority: `https://login.microsoftonline.com/${tid}`,
              scopes: [...new Set([...ARM_SCOPES, ...armScopes])],
              extraScopesToConsent: extraScopes,
            });
            dispatch({ type: "tenant-consent-redirected" });
          } catch (error) {
            if (savedTenant) {
              sessionStorage.removeItem(CONSENT_REDIRECT_KEY);
              if (previousTenant === null) sessionStorage.removeItem(SESSION_KEY);
              else sessionStorage.setItem(SESSION_KEY, previousTenant);
            }
            console.error("Combined consent request failed:", error);
            dispatch({ type: "tenant-confirmation-failed", error: "Couldn't start the consent request. Check your Azure sign-in and try again." });
          }
        })();
        return;
      }
      if (!account?.tenantProfiles?.has(tid)) {
        (async () => {
          const msal = await getMsal();
          if (!msal) return;
          // Azure Login's consent standard omits authority prechecks; see TECHNICAL_DESIGN.md
          // for the advance notice and recovery required by the refactor.
          await msal.acquireTokenRedirect({
            account: account ?? undefined,
            scopes: ARM_SCOPES,
            authority: `https://login.microsoftonline.com/${tid}`,
          });
        })();
      }
      void confirmTenantId(tid);
    },
    [account, appStore, confirmTenantId]
  );

  useEffect(() => {
    if (initialTenantApplied.current || !initialTenantId || !account || !tenantsLoaded) return;
    initialTenantApplied.current = true;
    const match = tenants.find((tenant) => tenant.tenantId.toLowerCase() === initialTenantId.toLowerCase())
      ?? findIgnoreCase(tenants, (tenant) => tenant.displayName, initialTenantId);
    if (match) selectTenant(match.tenantId);
  }, [initialTenantId, account, tenantsLoaded, tenants, selectTenant]);

  // One MSAL client serves both Azure login cards, so this clears the original card's cached tokens too.
  const logout = useCallback(async () => {
    const msal = await getMsal();
    if (msal) await msal.clearCache().catch(() => {});
    dispatch({ type: "logout-completed" });
  }, []);

  // Reserved for manually refreshing the Azure session and tenant data.
  const refresh = useCallback(() => { void tenantsQuery.refetch(); }, [tenantsQuery.refetch]);

  // ── Projection ────────────────────────────────────────────────────────────
  const tenantId = confirmedTenantId ? PINNED_TENANT_ID ?? confirmedTenantId : null;
  const consentListing = useMemo(() => {
    try {
      return { scopes: collectConsentScopes(appContext), error: null };
    } catch (error) {
      console.error("Azure consent permissions could not be collected:", error);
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
        console.error("Azure consent check failed:", error);
        throw error;
      }
    },
  });
  const consentResults = consentQuery.isError ? [] : consentQuery.data ?? [];
  const consentError = consentListing.error ?? consentRequestError ?? (consentQuery.isError ? "Couldn't check Azure consent. Check your sign-in and try again." : null);
  const consentClientId = account && tenantId && AZURE_CLIENT_ID && !consentQuery.isFetching && !consentError
    && consentScopes.length > 0 && consentResults.length === consentScopes.length
    && consentResults.every((result, index) => result.scope.scope === consentScopes[index].scope && result.user === "available")
    ? AZURE_CLIENT_ID : undefined;
  // Project immediately so stale consent never unlocks dependent cards while the reducer catches up.
  const expectedConsentState = consentClientId ? "consent-granted" : state.privateContext.consentSkipped ? "consent-skipped" : "tenant-confirmed";
  const projectedState = tenantId && state.lifecycle !== expectedConsentState
    ? reducer(state, consentClientId ? { type: "consent-granted", clientId: consentClientId, tenantId } : { type: "consent-unconfirmed" })
    : state;
  const baseCardContext = getBaseCardContext(projectedState, tenants);
  useEffect(() => {
    if (tenantId && state.lifecycle !== expectedConsentState) {
      dispatch(consentClientId ? { type: "consent-granted", clientId: consentClientId, tenantId } : { type: "consent-unconfirmed" });
    }
  }, [tenantId, consentClientId, expectedConsentState, state.lifecycle]);
  const [consentBusy, setConsentBusy] = useState(false);
  const consentPending = useRef(false);
  const continueWithoutConsent = () => {
    if (!account || !tenantId || consentPending.current) {
      console.error("Azure consent skip failed: confirm the Azure account and tenant and wait for any consent request to finish");
      setConsentRequestError("Confirm your Azure account and tenant before continuing without consent.");
      return;
    }
    dispatch({ type: state.privateContext.consentSkipped ? "consent-skip-cleared" : "consent-skipped" });
  };
  const requestConsent = async () => {
    if (!account || !tenantId || consentPending.current || consentListing.error) return;
    consentPending.current = true;
    setConsentBusy(true);
    setConsentRequestError(null);
    let savedTenant = false;
    let previousTenant: string | null = null;
    try {
      const msal = await getMsal();
      if (!msal) throw new Error("Microsoft authentication is not configured");
      const login = appStore.getSnapshot().cards[cardId];
      if (!login?.initialised || login.azureTenantId !== tenantId || login.azureAccount?.homeAccountId !== account.homeAccountId
        || login.azureAccount.localAccountId !== account.localAccountId
        || login.azureAccount.environment !== account.environment) throw new Error("Azure identity changed before consent");
      const currentScopes = collectConsentScopes(appStore.getSnapshot());
      const firstResource = currentScopes[0]?.resource;
      if (!firstResource) throw new Error("No Azure delegated permissions have been declared");
      previousTenant = sessionStorage.getItem(SESSION_KEY);
      sessionStorage.setItem(SESSION_KEY, tenantId);
      savedTenant = true;
      sessionStorage.setItem(CONSENT_REDIRECT_KEY, "true");
      // Azure Login's consent standard omits authority prechecks; see TECHNICAL_DESIGN.md
      // for the advance notice and recovery required by the refactor.
      await msal.acquireTokenRedirect({
        account,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        scopes: currentScopes.filter((scope) => scope.resource === firstResource).map((scope) => scope.scope),
        extraScopesToConsent: currentScopes.filter((scope) => scope.resource !== firstResource).map((scope) => scope.scope),
      });
    } catch (error) {
      console.error("Azure consent request failed:", error);
      if (savedTenant) {
        sessionStorage.removeItem(CONSENT_REDIRECT_KEY);
        if (previousTenant === null) sessionStorage.removeItem(SESSION_KEY);
        else sessionStorage.setItem(SESSION_KEY, previousTenant);
      }
      setConsentRequestError("Couldn't start the consent request. Check your Azure sign-in and try again.");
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
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: projectedState.lifecycle,
      permissions: { status: "partial", azure: { tokenScopes: [...LOGIN_SCOPES, ...ARM_SCOPES] } },
      azureAccount: account ? {
        homeAccountId: account.homeAccountId,
        environment: account.environment,
        tenantId: account.tenantId,
        localAccountId: account.localAccountId,
        username: account.username,
      } : null,
      azureTenantId: tenantId,
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, projectedState.lifecycle, account, tenantId]);

  // Signing in again leaves the page, so it waits for the user's click rather than interrupting their work.
  const expiredSession = useSyncExternalStore(sessionExpiry.subscribe, sessionExpiry.getSnapshot);
  const [renewing, setRenewing] = useState(false);
  const [renewError, setRenewError] = useState<string | null>(null);
  const signInAgain = useCallback(async () => {
    if (!expiredSession) return;
    setRenewing(true);
    setRenewError(null);
    try {
      await renewSession(expiredSession);
    } catch (err) {
      setRenewError(err instanceof Error ? err.message : "Could not start the sign-in");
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
      tenantsRefreshing: tenantsQuery.isFetching && !tenantsQuery.isPending,
      tenantsError: tenantsQuery.error instanceof Error ? tenantsQuery.error.message : null,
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
      consentSkipped: state.privateContext.consentSkipped,
      requestConsent,
      continueWithoutConsent,
      recheckConsent: () => { void consentQuery.refetch(); },
    },
  };
}
