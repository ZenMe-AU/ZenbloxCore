/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer, useRef, useSyncExternalStore, type Dispatch } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AppContext } from "../../appContext";
import {
  createTemporaryAccessPassForUser, deleteUserAuthenticationMethod, ensureTemporaryAccessPassEnabled,
  isSignedInUserInAccessPassGroup, isSignedInUserInternalMember, listUserAuthenticationMethods, listSecondLevelPrivilegedUsers, resetUserPassword, temporaryAccessPassMethodExists,
} from "./api";
import { getMsal } from "../../auth/msal";
import { checkPrerequisites } from "../../components/useBaseCard";
import { ACCESS_PASS_SCOPES, SIGNED_IN_USER_SCOPES } from "./config";
import { getAuthMethodDeletePath, toTapErrorMessage, type AccessPassResult } from "./logic";
import { isConsentError } from "../../logic/consent";
import { generateRandomPassword } from "../../logic/password";
import { createResultStorage } from "../../logic/resultStorage";
import type { AzureAccount } from "../../types";
import { PRIVILEGED_GROUP } from "../CreateAdminUsersV2/config";
import {
  canTransition, cardId, createInitialState, getBaseCardContext, initialState, isRunning, PAGE_SIZE, reducer,
  type Event, type StepId, type StoredResults,
} from "./stateMachine";

export const STORAGE_KEY = "zeninstaller_corp_access_pass_v2";
const storage = createResultStorage<StoredResults>(STORAGE_KEY);

async function checkAccess(account: AzureAccount, tenantId: string, signal?: AbortSignal): Promise<"member" | "non-member" | "external"> {
  const internal = await isSignedInUserInternalMember(account, tenantId, signal);
  signal?.throwIfAborted();
  if (!internal) return "external";
  const member = await isSignedInUserInAccessPassGroup(account, PRIVILEGED_GROUP, tenantId, signal);
  return member ? "member" : "non-member";
}

function getIdentity(snapshot: ReturnType<AppContext["getSnapshot"]>) {
  const login = snapshot.cards.azure_login_v2;
  if (!login?.initialised || login.currentBaseCardStatus !== "complete" || !login.azureAccount || !login.azureTenantId) return null;
  return {
    account: login.azureAccount,
    tenantId: login.azureTenantId,
    key: JSON.stringify([login.azureAccount.homeAccountId, login.azureAccount.environment, login.azureTenantId]),
  };
}

export interface UseAccessPassV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: typeof initialState.privateContext & {
    appContext: ReturnType<AppContext["getSnapshot"]>;
    dispatch: Dispatch<Event>;
    managerUsers: Awaited<ReturnType<typeof listSecondLevelPrivilegedUsers>>;
    managerUsersLoading: boolean;
    managerUsersError: string | null;
    running: boolean;
    canCreate: boolean;
    canConfirmUser: boolean;
    canMarkCardComplete: boolean;
    markCardComplete: () => Promise<void>;
    membershipError: string | null;
    retryMembershipCheck: () => void;
    totalPages: number;
    visiblePages: number[];
    confirmUser: (userId: string) => void;
    createPass: () => Promise<void>;
    requestAccessPassConsent: () => Promise<void>;
    refresh: () => void;
    goToPage: () => void;
  };
}

export function useAccessPassV2(appStore: AppContext): UseAccessPassV2 {
  const queryClient = useQueryClient();
  const appContext = useSyncExternalStore(appStore.subscribe, appStore.getSnapshot, appStore.getSnapshot);
  const identity = getIdentity(appContext);
  const identityKey = identity?.key ?? null;
  const [state, dispatch] = useReducer(reducer, undefined, () => createInitialState(identityKey, storage.load()));
  const stateCardContext = getBaseCardContext(state);
  const unmet = checkPrerequisites(appContext, stateCardContext);
  if (!identity && !unmet.includes("azure_login_v2")) unmet.push("azure_login_v2");
  if (identityKey !== state.privateContext.identityKey
    || unmet.length !== state.baseCardContext.unmetCardPrerequisites.length
    || unmet.some((id, index) => id !== state.baseCardContext.unmetCardPrerequisites[index])) {
    dispatch({ type: "sync-prerequisites", identityKey, unmet, saved: storage.load() });
  }
  const readyIdentity = identity && unmet.length === 0 && state.privateContext.identityKey === identityKey ? identity : null;

  const membershipKey = [cardId, "authorised-user", identityKey] as const;
  const membershipQuery = useQuery({
    queryKey: membershipKey,
    enabled: !!readyIdentity,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before checking membership");
      return checkAccess(readyIdentity.account, readyIdentity.tenantId, signal);
    },
  });
  const membership = !readyIdentity || membershipQuery.isPending || membershipQuery.isFetching ? "checking"
    : membershipQuery.isError ? "error" : membershipQuery.data;
  if (membership !== state.privateContext.membership) dispatch({ type: "membership-checked", membership });
  const membershipError = membership === "error" && membershipQuery.error
    ? toTapErrorMessage(membershipQuery.error, "users") : null;
  const authorised = membership === "member";
  const baseCardContext = membership === "non-member" || membership === "external" || membership === "error"
    ? { ...stateCardContext, lifecycle: "ready" as const, done: false, summary: membership === "non-member" ? "PrivilegedAccounts membership required" : membership === "external" ? "Internal user required" : "Could not verify user access" }
    : stateCardContext;

  const usersQuery = useQuery({
    queryKey: [cardId, "managed-users", identityKey],
    enabled: !!readyIdentity && authorised,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before loading managed users");
      const users = await listSecondLevelPrivilegedUsers(readyIdentity.account, PRIVILEGED_GROUP, readyIdentity.tenantId, signal);
      signal.throwIfAborted();
      return users;
    },
  });
  const managerUsers = readyIdentity && authorised && !usersQuery.isError ? usersQuery.data ?? [] : [];
  const managerUsersError = readyIdentity && authorised && usersQuery.error ? toTapErrorMessage(usersQuery.error, "users") : null;
  const validationQuery = useQuery({
    queryKey: [cardId, "validate-passes", identityKey],
    enabled: !!readyIdentity && authorised && state.privateContext.validationPending,
    retry: false,
    staleTime: 0, // Always check Entra again instead of reusing the last result.
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (!readyIdentity) throw new Error("Sign in to Azure before checking saved passes");
      const passes = state.privateContext.passes;
      const checked = await Promise.all(Object.entries(passes).map(async ([userId, pass]) => {
        if (pass.tenantId !== readyIdentity.tenantId || pass.targetUserId !== userId) throw new Error("A saved pass does not match the selected tenant and user");
        const exists = await temporaryAccessPassMethodExists(readyIdentity.account, userId, pass.tapMethodId, readyIdentity.tenantId);
        return { userId, pass, exists };
      }));
      signal.throwIfAborted();
      return Object.fromEntries(checked.filter((item) => item.exists).map((item) => [item.userId, item.pass]));
    },
  });
  if (readyIdentity && authorised && state.privateContext.validationPending) {
    if (validationQuery.isSuccess && !validationQuery.isFetching) dispatch({ type: "validated", passes: validationQuery.data });
    else if (validationQuery.isError && !validationQuery.isFetching) {
      dispatch({
        type: "validation-failed",
        error: `Couldn't validate saved access passes: ${toTapErrorMessage(validationQuery.error, "tap")}`,
        consentRequired: isConsentError(validationQuery.error.message),
      });
    }
  }
  if (readyIdentity && authorised && state.lifecycle === "loading" && !state.privateContext.validationPending && !usersQuery.isPending && !usersQuery.isFetching) {
    dispatch({ type: "checked", error: managerUsersError, consentRequired: !!usersQuery.error && isConsentError(usersQuery.error.message) });
  }

  const totalPages = Math.max(1, Math.ceil(managerUsers.length / PAGE_SIZE));
  if (state.privateContext.currentPage > totalPages) dispatch({ type: "page", page: totalPages, totalPages });
  const startPage = Math.max(1, Math.min(state.privateContext.currentPage - 2, totalPages - 4));
  const visiblePages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => startPage + index);
  const runRef = useRef<{ identityKey: string } | null>(null);
  const completionRef = useRef(false);
  const membershipRef = useRef(membership);
  const stateRef = useRef(state);
  useEffect(() => {
    membershipRef.current = membership;
    stateRef.current = state;
  }, [membership, state]);
  useEffect(() => () => { runRef.current = null; }, []);

  useEffect(() => {
    if (!identityKey || !authorised || state.privateContext.identityKey !== identityKey || state.privateContext.validationPending) return;
    storage.save({
      identityKey, passes: state.privateContext.passes,
      deliveryConfirmed: state.privateContext.deliveryConfirmed, completed: state.privateContext.completed, cardCompleted: state.privateContext.cardCompleted,
    });
  }, [identityKey, authorised, state.privateContext.identityKey, state.privateContext.validationPending,
    state.privateContext.passes, state.privateContext.deliveryConfirmed, state.privateContext.completed, state.privateContext.cardCompleted]);
  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title, currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: state.lifecycle,
      permissions: { status: "partial", azure: { tokenScopes: [...SIGNED_IN_USER_SCOPES, ...ACCESS_PASS_SCOPES] } },
    });
  }, [appStore, baseCardContext.title, baseCardContext.lifecycle, state.lifecycle]);

  const reportUiError = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error("accessPassV2CommandFailed", message);
    dispatch({ type: "ui-error", error: message });
  };
  const confirmUser = (userId: string) => {
    if (!authorised || !canTransition(state, "confirming") || managerUsersError || usersQuery.isFetching || !managerUsers.some((user) => user.id === userId)) {
      reportUiError(new Error("Complete Azure login and select a managed user before creating an access pass"));
      return;
    }
    dispatch({ type: "confirm-user", userId });
  };
  const createPass = async () => {
    if (runRef.current || completionRef.current || !readyIdentity || !authorised || managerUsersError || usersQuery.isFetching || !canTransition(state, "policy")
      || !managerUsers.some((user) => user.id === state.privateContext.selectedUserId)) {
      reportUiError(new Error("Verify the selected managed user's photo ID before creating an access pass"));
      return;
    }
    const run = { identityKey: readyIdentity.key };
    runRef.current = run;
    const { account, tenantId } = readyIdentity;
    const userId = state.privateContext.selectedUserId;
    let started = false;
    const assertCurrent = () => {
      if (runRef.current !== run || getIdentity(appStore.getSnapshot())?.key !== run.identityKey) {
        throw new Error("Access pass creation stopped because the Azure session changed. Sign-in methods may already have been removed.");
      }
      if (started && (membershipRef.current === "non-member" || membershipRef.current === "external" || membershipRef.current === "error")) {
        throw new Error("Access pass creation stopped because user access could not be verified. Sign-in methods may already have been removed.");
      }
    };
    let stepId: StepId = "policy";
    try {
      assertCurrent();
      const access = await checkAccess(account, tenantId);
      assertCurrent();
      queryClient.setQueryData(membershipKey, access);
      if (access !== "member") {
        reportUiError(new Error("An internal user in PrivilegedAccounts is required to create an access pass"));
        return;
      }
      if (membershipRef.current === "non-member" || membershipRef.current === "external" || membershipRef.current === "error") throw new Error("User access could not be verified");
      dispatch({ type: "membership-checked", membership: "member" });
      dispatch({ type: "start" });
      started = true;
      const justEnabled = await ensureTemporaryAccessPassEnabled(account, tenantId);
      assertCurrent();
      dispatch({ type: "step-finished", stepId, status: justEnabled ? "done" : "skipped", detail: justEnabled ? "Enabled Temporary Access Pass for this tenant" : "Already enabled" });

      stepId = "removeMethods";
      const methods = await listUserAuthenticationMethods(account, userId, tenantId);
      assertCurrent();
      const paths = methods.map((method) => getAuthMethodDeletePath(userId, method)).filter((path): path is string => !!path);
      for (const path of paths) {
        assertCurrent();
        await deleteUserAuthenticationMethod(account, path, tenantId);
      }
      assertCurrent();
      dispatch({ type: "step-finished", stepId, status: "done",
        detail: paths.length ? `Removed ${paths.length} existing method${paths.length === 1 ? "" : "s"}` : "No removable methods found" });

      stepId = "rotatePassword";
      await resetUserPassword(account, userId, generateRandomPassword(30), tenantId);
      assertCurrent();
      dispatch({ type: "step-finished", stepId, status: "done", detail: "Password randomized to a new 30-character value" });

      stepId = "tap";
      const pass = await createTemporaryAccessPassForUser(account, userId, tenantId);
      assertCurrent();
      const result: AccessPassResult = { accessPassValue: pass.temporaryAccessPass, tenantId, targetUserId: userId, tapMethodId: pass.id };
      dispatch({ type: "pass-created", result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("accessPassV2WorkflowStepFailed", { stepId, message });
      if (runRef.current === run && getIdentity(appStore.getSnapshot())?.key === run.identityKey) {
        const consentRequired = isConsentError(message);
        if (stepId === "policy" && !started) {
          reportUiError(error);
          void membershipQuery.refetch();
        } else {
          dispatch({ type: "run-failed", consentRequired, error: consentRequired
            ? 'Additional consent required. Click "Grant consent", then try again.' : toTapErrorMessage(error, stepId) });
        }
      }
    } finally {
      if (runRef.current === run) runRef.current = null;
    }
  };
  const requestAccessPassConsent = async () => {
    try {
      if (!readyIdentity) throw new Error("Sign in with Azure login 2 before granting consent");
      const msal = await getMsal();
      if (!msal) throw new Error("Microsoft sign-in is not configured");
      await msal.acquireTokenRedirect({
        scopes: ACCESS_PASS_SCOPES, account: readyIdentity.account,
        authority: `https://login.microsoftonline.com/${readyIdentity.tenantId}`,
      });
    } catch (error) { reportUiError(error); }
  };
  const goToPage = () => {
    const page = Number(state.privateContext.pageInput);
    if (!Number.isInteger(page) || page < 1) reportUiError(new Error("Enter a valid page number"));
    else dispatch({ type: "page", page, totalPages });
  };
  const canMarkCardComplete = !!readyIdentity && authorised && state.lifecycle !== "loading" && !isRunning(state.lifecycle);
  const markCardComplete = async () => {
    if (!canMarkCardComplete || getIdentity(appStore.getSnapshot())?.key !== readyIdentity?.key) {
      reportUiError(new Error(membership !== "member"
        ? "An internal user in PrivilegedAccounts is required to change card completion."
        : "Complete Azure login 2 and wait for access pass creation to finish before changing card completion"));
      return;
    }
    if (completionRef.current || runRef.current || !readyIdentity) return;
    completionRef.current = true;
    try {
      const access = await checkAccess(readyIdentity.account, readyIdentity.tenantId);
      if (getIdentity(appStore.getSnapshot())?.key !== readyIdentity.key) throw new Error("Azure session changed while checking membership");
      queryClient.setQueryData(membershipKey, access);
      if (access !== "member") throw new Error("An internal user in PrivilegedAccounts is required to change card completion.");
      if (runRef.current || isRunning(stateRef.current.lifecycle) || stateRef.current.lifecycle === "loading") {
        throw new Error("Wait for access pass creation to finish before changing card completion");
      }
      dispatch({ type: "membership-checked", membership: "member" });
      dispatch({ type: "mark-card-complete" });
    } catch (error) {
      if (getIdentity(appStore.getSnapshot())?.key === readyIdentity.key) {
        reportUiError(error);
        void membershipQuery.refetch();
      }
    } finally {
      completionRef.current = false;
    }
  };
  return {
    baseCardContext,
    privateContext: {
      ...state.privateContext, passes: authorised ? state.privateContext.passes : {}, appContext, dispatch, managerUsers,
      managerUsersLoading: !!readyIdentity && usersQuery.isPending, managerUsersError,
      running: isRunning(state.lifecycle), canCreate: authorised && canTransition(state, "policy") && managerUsers.length > 0 && !managerUsersError && !usersQuery.isFetching,
      canConfirmUser: authorised && canTransition(state, "confirming") && managerUsers.length > 0 && !managerUsersError && !usersQuery.isFetching,
      canMarkCardComplete, markCardComplete, membershipError,
      retryMembershipCheck: () => {
        if (!readyIdentity) { reportUiError(new Error("Sign in with Azure login 2 before checking membership")); return; }
        void membershipQuery.refetch();
      },
      totalPages, visiblePages, confirmUser, createPass, requestAccessPassConsent, goToPage,
      refresh: () => {
        if (!readyIdentity || !authorised) { reportUiError(new Error("PrivilegedAccounts membership is required before refreshing users")); return; }
        dispatch({ type: "sync-prerequisites", identityKey, unmet, saved: null });
        void usersQuery.refetch();
      },
    },
  };
}
