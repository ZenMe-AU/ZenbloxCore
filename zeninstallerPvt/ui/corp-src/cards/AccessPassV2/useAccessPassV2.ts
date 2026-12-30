/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer, useRef, useSyncExternalStore, type Dispatch, type RefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AppContext } from "../../appContext";
import type { BaseCardContext } from "../../components/baseCard/basecardlifecycle";
import { serializeContext } from "../../components/baseCard/serializeContext";
import { getTemporaryAccessPassPolicyState, isSignedInUserInAccessPassGroup, isSignedInUserInternalMember, listAccessPassUsers, getUniqueAccessPassGroupId } from "./api";
import { checkPrerequisites } from "../../components/baseCard/useBaseCard";
import { cardAccess } from "./config";
import { getAccessPassIdentity, newCorrelationId } from "./logic";
import { getToken } from "../../auth/msal";
import { PRIVILEGED_GROUP } from "../CreateAdminUsersV2/config";
import { canTransition, cardId, createInitialState, getBaseCardContext, PAGE_SIZE, reducer } from "./stateMachine";
import { resolve, toFact, firstMatch, issueRules } from "./status";
import type { Facts, Fact, Membership, Issue, AccessPassIdentity, EntraUser, Lifecycle, UseAccessPassV2 } from "./types";

export const STORAGE_KEY = "zeninstaller_corp_access_pass_v2";

// ─── Public API ───────────────────────────────────────────────────────────────

export function getIssue(facts: Facts): Issue | null {
  const rule = facts.signedIn ? firstMatch(issueRules, facts) : null;
  if (!rule) return null;
  const sources = rule.sources(facts);
  return { kind: rule.kind, severity: rule.severity, sources, guidance: rule.guidance(sources) };
}

/**
 * Accessor: returns the hook return type as JSON for debugging/CardInfo.
 * Uses serializeContext to handle redaction of sensitive fields automatically.
 */
export function getHookContextJson(card: UseAccessPassV2): Record<string, unknown> {
  const result = serializeContext(card as object);
  return "error" in result ? {} : result.value;
}

// ─── Implementation ────────────────────────────────────────────────────────────

async function logFailure<T>(event: string, correlation: RefObject<string>, signal: AbortSignal, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!signal.aborted) console.error(event, { correlationId: correlation.current, error });
    throw error;
  }
}

const MEMBERSHIP_FACT: Record<Exclude<Membership, "error">, Fact> = {
  checking: { status: "checking" }, member: { status: "ok" }, "non-member": { status: "negative" }, external: { status: "negative" },
};

export function useAccessPassV2(appStore: AppContext): UseAccessPassV2 {
  const appContext = useSyncExternalStore(appStore.subscribe, appStore.getSnapshot, appStore.getSnapshot);
  const identity = getAccessPassIdentity(appContext);
  const identityKey = identity?.key ?? null;
  const [state, dispatch] = useReducer(reducer, undefined, () => createInitialState(identityKey));
  // System-initiated until the user refreshes; read only by query functions, never during render.
  const correlation = useRef(newCorrelationId());
  const stateCardContext = getBaseCardContext(state);
  const unmet = checkPrerequisites(appContext, stateCardContext);
  if (!identity && !unmet.includes("azure_login_v2")) unmet.push("azure_login_v2");
  const synced = identityKey === state.privateContext.identityKey
    && unmet.length === state.baseCardContext.unmetCardPrerequisites.length
    && unmet.every((id, index) => id === state.baseCardContext.unmetCardPrerequisites[index]);
  if (!synced) dispatch({ type: "sync-prerequisites", identityKey, unmet });
  const readyIdentity = identity && unmet.length === 0 && state.privateContext.identityKey === identityKey ? identity : null;

  const internalQuery = useQuery({
    queryKey: [cardId, "internal-user", identityKey],
    enabled: !!readyIdentity,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before checking user status");
      return logFailure("accessPassV2AccessCheckFailed", correlation, signal,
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
      return logFailure("accessPassV2AccessCheckFailed", correlation, signal,
        () => isSignedInUserInAccessPassGroup(readyIdentity.account, PRIVILEGED_GROUP, readyIdentity.tenantId, signal));
    },
  });
  const membership: Membership = !readyIdentity || internalQuery.isPending || internalQuery.isFetching ? "checking"
    : internalQuery.isError ? "error" : !internalQuery.data ? "external"
      : membershipQuery.isPending || membershipQuery.isFetching ? "checking"
        : membershipQuery.isError ? "error" : membershipQuery.data ? "member" : "non-member";
  const usersQuery = useQuery({
    queryKey: [cardId, "users", identityKey],
    enabled: !!readyIdentity,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before loading users");
      const users = await logFailure("accessPassV2UserLookupFailed", correlation, signal,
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
      return logFailure("accessPassV2PrerequisiteCheckFailed", correlation, signal,
        () => getTemporaryAccessPassPolicyState(readyIdentity.account, readyIdentity.tenantId, signal));
    },
  });
  const groupIdQuery = useQuery({
    queryKey: [cardId, "privileged-group-id", identityKey],
    enabled: !!readyIdentity,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before fetching group ID");
      const token = await getToken(readyIdentity.account, ["Directory.Read.All"], readyIdentity.tenantId);
      signal?.throwIfAborted();
      return logFailure("accessPassV2GroupIdLookupFailed", correlation, signal,
        () => getUniqueAccessPassGroupId(token, PRIVILEGED_GROUP, signal));
    },
  });

  const facts: Facts = {
    signedIn: !!readyIdentity,
    membership: membership === "error"
      ? toFact({ isPending: false, isFetching: false, error: internalQuery.error ?? membershipQuery.error ?? new Error("Membership check failed") })
      : MEMBERSHIP_FACT[membership],
    users: toFact(usersQuery),
    policy: toFact(policyQuery, policyQuery.data === "disabled"),
  };
  const { lifecycle, issue: _ } = resolve(facts);
  if (synced && lifecycle !== state.lifecycle && canTransition(state, lifecycle)) dispatch({ type: "resolved", lifecycle });
  const baseCardContext = stateCardContext;

  // Keep existing user components mounted during refresh failures; hide them and disable new actions.
  const users = readyIdentity ? usersQuery.data ?? [] : [];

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
  const checking = !!readyIdentity && (["membership", "users", "policy"] as const).some((source) => facts[source].status === "checking");
  const privilegedGroupId = groupIdQuery.data ?? null;
  return {
    ...state.privateContext, baseCardContext, appContext, dispatch, identity: readyIdentity, users,
    usersLoading: !!readyIdentity && usersQuery.isFetching, membership, facts,
    canSetAccessPass: !!readyIdentity && users.length > 0 && facts.users.status === "ok"
      && (facts.policy.status === "ok" || facts.policy.status === "negative"),
    refreshing: checking,
    totalPages, visiblePages, goToPage, privilegedGroupId, getIssue,
    refresh: (correlationId: string) => {
      if (!readyIdentity) {
        const azureLogin = appStore.getSnapshot().cards.azure_login_v2;
        const title = azureLogin?.initialised ? azureLogin.title : "Azure";
        reportUiError(new Error(`Sign in with ${title} before refreshing`));
        return;
      }
      correlation.current = correlationId;
      void usersQuery.refetch();
      void policyQuery.refetch();
      void internalQuery.refetch().then((result) => {
        if (result.data === true && !result.isError && getAccessPassIdentity(appStore.getSnapshot())?.key === readyIdentity.key) {
          void membershipQuery.refetch();
        }
      });
      void groupIdQuery.refetch();
    },
  };
}
