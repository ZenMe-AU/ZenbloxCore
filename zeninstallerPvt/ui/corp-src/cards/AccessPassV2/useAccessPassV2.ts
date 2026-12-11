/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AppContext } from "../../appContext";
import { getTemporaryAccessPassPolicyState, isSignedInUserInAccessPassGroup, isSignedInUserInternalMember, listAccessPassUsers } from "./api";
import { checkPrerequisites } from "../../components/useBaseCard";
import { cardAccess } from "./config";
import { getAccessPassIdentity, toTapErrorMessage } from "./logic";
import { isConsentError } from "../../logic/consent";
import { PRIVILEGED_GROUP } from "../CreateAdminUsersV2/config";
import { cardId, createInitialState, getBaseCardContext, PAGE_SIZE, reducer } from "./stateMachine";
import type { UseAccessPassV2 } from "./types";

export const STORAGE_KEY = "zeninstaller_corp_access_pass_v2";

async function logFailure<T>(event: string, signal: AbortSignal, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!signal.aborted) console.error(event, error);
    throw error;
  }
}

export function useAccessPassV2(appStore: AppContext): UseAccessPassV2 {
  const appContext = useSyncExternalStore(appStore.subscribe, appStore.getSnapshot, appStore.getSnapshot);
  const identity = getAccessPassIdentity(appContext);
  const identityKey = identity?.key ?? null;
  const [state, dispatch] = useReducer(reducer, undefined, () => createInitialState(identityKey));
  const stateCardContext = getBaseCardContext(state);
  const unmet = checkPrerequisites(appContext, stateCardContext);
  if (!identity && !unmet.includes("azure_login_v2")) unmet.push("azure_login_v2");
  if (identityKey !== state.privateContext.identityKey
    || unmet.length !== state.baseCardContext.unmetCardPrerequisites.length
    || unmet.some((id, index) => id !== state.baseCardContext.unmetCardPrerequisites[index])) {
    dispatch({ type: "sync-prerequisites", identityKey, unmet });
  }
  const readyIdentity = identity && unmet.length === 0 && state.privateContext.identityKey === identityKey ? identity : null;

  const internalQuery = useQuery({
    queryKey: [cardId, "internal-user", identityKey],
    enabled: !!readyIdentity,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before checking user status");
      return logFailure("accessPassV2AccessCheckFailed", signal,
        () => isSignedInUserInternalMember(readyIdentity.account, readyIdentity.tenantId, signal));
    },
  });
  const internalVerified = !!readyIdentity && internalQuery.data === true && !internalQuery.isError && !internalQuery.isFetching;
  const membershipQuery = useQuery({
    queryKey: [cardId, "privileged-membership", identityKey],
    enabled: internalVerified,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before checking membership");
      return logFailure("accessPassV2AccessCheckFailed", signal,
        () => isSignedInUserInAccessPassGroup(readyIdentity.account, PRIVILEGED_GROUP, readyIdentity.tenantId, signal));
    },
  });
  const membership = !readyIdentity || internalQuery.isPending || internalQuery.isFetching ? "checking"
    : internalQuery.isError ? "error" : !internalQuery.data ? "external"
      : membershipQuery.isPending || membershipQuery.isFetching ? "checking"
        : membershipQuery.isError ? "error" : membershipQuery.data ? "member" : "non-member";
  if (membership !== state.privateContext.membership) dispatch({ type: "membership-checked", membership });
  const accessError = internalQuery.error ?? membershipQuery.error;
  const membershipError = membership === "error" && accessError ? toTapErrorMessage(accessError, "membership") : null;
  const usersQuery = useQuery({
    queryKey: [cardId, "users", identityKey],
    enabled: !!readyIdentity,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before loading users");
      const users = await logFailure("accessPassV2UserLookupFailed", signal,
        () => listAccessPassUsers(readyIdentity.account, readyIdentity.tenantId, signal));
      signal.throwIfAborted();
      return users;
    },
  });
  const policyQuery = useQuery({
    queryKey: [cardId, "reset-prerequisites", identityKey],
    enabled: !!readyIdentity,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before checking access-pass prerequisites");
      return logFailure("accessPassV2PrerequisiteCheckFailed", signal,
        () => getTemporaryAccessPassPolicyState(readyIdentity.account, readyIdentity.tenantId, signal));
    },
  });
  const resetPrerequisitesChecking = !!readyIdentity && (policyQuery.isPending || policyQuery.isFetching);
  const resetPrerequisiteWarning = !readyIdentity ? null
    : policyQuery.isError ? toTapErrorMessage(policyQuery.error, "prerequisites")
    : policyQuery.data === "disabled" ? "Temporary Access Pass is disabled in this tenant."
    : null;
  // Keep existing user components mounted during refresh failures; hide them and disable new actions.
  const users = readyIdentity ? usersQuery.data ?? [] : [];
  const usersError = readyIdentity && usersQuery.error ? toTapErrorMessage(usersQuery.error, "users") : null;
  const consentRequired = !!usersQuery.error && isConsentError(usersQuery.error.message);
  const baseCardContext = usersError ? { ...stateCardContext, summary: "Unable to load user accounts" } : stateCardContext;
  if (readyIdentity && !usersQuery.isPending && !usersQuery.isFetching
    && (!state.privateContext.usersChecked || state.privateContext.usersError !== usersError || state.privateContext.consentRequired !== consentRequired)) {
    dispatch({ type: "checked", error: usersError, consentRequired });
  }

  const totalPages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  if (state.privateContext.currentPage > totalPages) dispatch({ type: "page", page: totalPages, totalPages });
  const startPage = Math.max(1, Math.min(state.privateContext.currentPage - 2, totalPages - 4));
  const visiblePages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => startPage + index);
  useEffect(() => { localStorage.removeItem(STORAGE_KEY); }, []);
  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title, currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: state.lifecycle,
      permissions: { status: "partial", azure: { resourceAccess: cardAccess } },
    });
  }, [appStore, baseCardContext.title, baseCardContext.lifecycle, state.lifecycle]);

  const reportUiError = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error("accessPassV2CommandFailed", message);
    dispatch({ type: "ui-error", error: message });
  };
  const goToPage = () => {
    const page = Number(state.privateContext.pageInput);
    if (!Number.isInteger(page) || page < 1) reportUiError(new Error("Enter a valid page number"));
    else dispatch({ type: "page", page, totalPages });
  };
  return {
    baseCardContext,
    privateContext: {
      ...state.privateContext, baseCardContext, appContext, dispatch, identity: readyIdentity, users,
      usersLoading: !!readyIdentity && usersQuery.isFetching, usersError,
      canSetAccessPass: !!readyIdentity && users.length > 0 && !usersError && !usersQuery.isFetching
        && policyQuery.isSuccess && !resetPrerequisitesChecking,
      resetPrerequisiteWarning, resetPrerequisitesChecking, membershipError,
      refreshing: !!readyIdentity && (usersQuery.isFetching || resetPrerequisitesChecking || membership === "checking"),
      totalPages, visiblePages, goToPage,
      refresh: () => {
        if (!readyIdentity) { reportUiError(new Error("Sign in with Azure login 2 before refreshing")); return; }
        void usersQuery.refetch();
        void policyQuery.refetch();
        void internalQuery.refetch().then((result) => {
          if (result.data === true && !result.isError && getAccessPassIdentity(appStore.getSnapshot())?.key === readyIdentity.key) {
            void membershipQuery.refetch();
          }
        });
      },
    },
  };
}
