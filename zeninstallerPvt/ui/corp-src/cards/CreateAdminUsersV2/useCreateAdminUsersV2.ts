/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getEntraLicence,
  getGroupByName,
  getSignedInUser,
  getUserByUpn,
  listAdminPairs,
  listGroupUsers,
  listUsersByEmployeeId,
  listVerifiedDomainsViaOrganization,
  searchUsers,
  type AdminPair,
  type EntraUser,
  type VerifiedDomain,
} from "../../api/azureGraph";
import { createGithubApi } from "../../api/github";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext, type BaseCardContext } from "../../components/baseCard/useBaseCard";
import { AZURE_CLIENT_ID } from "../../config/azureConfig";
import { useCardResourceAccessV2, useRetryWhenAccessPasses, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import { hasRbacRoleAtScope } from "../../api/azureArm";
import { useGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { isConsentError } from "../../logic/consent";
import type { SetupStep } from "../../types";
import { ADMIN_GROUPS, BREAK_GLASS_GROUP, PIM_OPTION, PIM_VARIABLE, PRIVILEGED_ACCOUNT_GROUPS, PRIVILEGED_GROUP, TF_STATE_ROLE, USER_ACCOUNT_GROUPS, createAdminUsersAccess, licenceAllows, tfStateScope, type LicenceState, type RoleTarget } from "./config";
import { adminRowErrors, adminRowIssues, adminRowWarnings, duplicateUpns, errorText, isUntouched, newAdmin, rowUpns, withoutCreated, type AdminRow, type FoundAccount, type RowIssue, type WaitingAdmin } from "./logic";
import { adminUsersSteps, runAdminUsers } from "./steps";
import { type RowId } from "./rowId";
import {
  azureLoginCardId,
  canLifecycleTransition,
  cardId,
  deriveStatus,
  getBaseCardContext,
  githubLoginCardId,
  initialCardContext,
  initialState,
  reducer,
  repoCardId,
  subscriptionCardId,
  type Lifecycle,
} from "./stateMachine";

// After a run, Entra is read again this long after it; an admin it still doesn't list after the last read is unlisted.
const RECHECK_DELAYS_MS = [3000, 10000, 30000];

type Directory = { missingGroups: string[]; existingAdmins: AdminPair[]; signedInUser: EntraUser; breakGlassMembers: EntraUser[] };

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  admins: AdminRow[];
  rowErrors: Partial<Record<RowId, string>>; // Each row's first problem; rowIssues has them all.
  rowIssues: Partial<Record<RowId, RowIssue[]>>; // Every problem, with its field and few words for the header.
  rowWarnings: Partial<Record<RowId, string>>; // A row reusing accounts Entra already has, confirmed as this person.
  duplicateUpns: Partial<Record<RowId, { upn: string; row: number }>>; // A row whose UPN an earlier row already uses.
  takenUpns: Map<string, FoundAccount>; // The accounts Entra already has under the rows' UPNs, by lowercase UPN.
  addAdmin: () => RowId; // Returns the new row's key.
  updateAdmin: (key: RowId, patch: Partial<Omit<AdminRow, "key">>) => void;
  removeAdmin: (key: RowId) => void;
  searchUsers: (query: string) => Promise<EntraUser[]>; // For the manager picker.
  signedInUser: EntraUser | null; // Every user account's default manager; null until read.
  breakGlassUsers: EntraUser[]; // BreakGlassUsers' members after the run.
  breakGlassChanges: { add: EntraUser[]; remove: EntraUser[] }; // What that changes in the group.
  setBreakGlassUsers: (users: EntraUser[]) => void;
  domains: VerifiedDomain[] | null; // The tenant's verified domains; null until read.
  defaultDomain: string; // The corp domain once verified, otherwise the tenant's primary; empty until the domains are read.
  missingGroups: string[] | null; // Null until Entra was read.
  stateRoleMissing: boolean; // PrivilegedAccounts exists without its role on the Terraform state.
  existingAdmins: AdminPair[] | null; // Admins already in Entra; null until read.
  waitingAdmins: WaitingAdmin[]; // A run finished them, but Entra doesn't list them as existing yet.
  existingAndWaitingAdmins: AdminPair[]; // The manager picker and the employee ID check treat both as existing.
  checking: boolean; // Entra is being read again.
  recheck: () => void; // Reads Entra again, for the admins it doesn't list yet.
  entraLicence: LicenceState;
  licenceError: string | null; // Why the licence couldn't be read, unless it's missing consent.
  roleTarget: RoleTarget; // Who holds the groups' directory roles.
  usePim: boolean; // Roles marked pim are eligible rather than active.
  setUsePim: (pim: boolean) => void;
  pimSaveError: string | null; // Saving the PIM choice failed.
  access: CardResourceAccessV2;
  steps: SetupStep[];
  running: boolean;
  canRun: boolean;
  run: () => Promise<void>;
  reset: () => void;
  consentRequired: boolean;
  error: string | null; // Reading the groups or admins failed.
};

export interface UseCreateAdminUsersV2 {
  baseCardContext: BaseCardContext<Lifecycle>;
  privateContext: PrivateContext & { baseCardContext: UseCreateAdminUsersV2["baseCardContext"] };
}

const messageOf = (error: unknown) => (error ? errorText(error) : null);

export function useCreateAdminUsersV2(appStore: AppContext): UseCreateAdminUsersV2 {
  const queryClient = useQueryClient();
  const { appContext, prerequisites, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const azureAccount = prerequisites?.[azureLoginCardId].azureAccount ?? null;
  const tenantId = prerequisites?.[azureLoginCardId].azureTenantId ?? "";
  const subscriptionId = prerequisites?.[subscriptionCardId].azureSubscription?.id ?? "";
  const tid = tenantId || undefined;
  const homeAccountId = azureAccount?.homeAccountId;
  const [state, dispatch] = useReducer(reducer, initialState);

  // The corp domain is the GitHub environment's DNS variable, once Repository & environment 2 shares one; GitHub is called from the browser.
  const repo = appContext.cards[repoCardId];
  const githubRepository = prerequisites && repo?.initialised ? repo.githubRepository : null;
  const githubLogin = appContext.cards[githubLoginCardId];
  const githubToken = githubRepository && githubLogin?.initialised ? githubLogin.githubToken : null;
  const githubApi = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const variables = useGithubVariablesV2({ target: githubToken ? githubRepository : null, api: githubApi });
  const dnsName = variables.values.DNS ?? "";

  // The user's input.
  const [admins, setAdmins] = useState<AdminRow[]>(() => [newAdmin()]);
  const [pimChoice, setUsePim] = useState<boolean | null>(null);
  const [breakGlassPick, setBreakGlassUsers] = useState<EntraUser[] | null>(null);
  const [pimSaveError, setPimSaveError] = useState<string | null>(null);
  // Saved to GitHub on run.
  const savedPim = variables.values[PIM_VARIABLE];
  const savePim = (pim: boolean) => {
    const { api, target } = variables;
    if (!api || !target || savedPim === String(pim)) return;
    setPimSaveError(null);
    void (savedPim ? api.updateVariable : api.createVariable)(target.account, target.repository.name, PIM_VARIABLE, String(pim), target.environment.name)
      .then(() => variables.onConfirmed(PIM_VARIABLE, String(pim)), (failure: unknown) => setPimSaveError(errorText(failure)));
  };
  const addAdmin = () => {
    const admin = newAdmin();
    setAdmins((previous) => [...previous, admin]);
    return admin.key;
  };
  const updateAdmin = (key: string, patch: Partial<Omit<AdminRow, "key">>) => {
    setAdmins((previous) => previous.map((admin) => (admin.key === key ? { ...admin, ...patch } : admin)));
  };
  const removeAdmin = (key: string) => setAdmins((previous) => previous.filter((admin) => admin.key !== key));

  // ─── Reads ──────────────────────────────────────────────────────────────────

  // The groups still missing, the admins already in Entra and the signed-in user; read again after each run.
  const entraKey = [cardId, "entra", homeAccountId, tenantId] as const;
  const directoryQuery = useQuery({
    queryKey: [...entraKey, "directory"],
    enabled: !!azureAccount && !!tenantId,
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<Directory> => {
      const [found, existingAdmins, signedInUser] = await Promise.all([
        Promise.all(ADMIN_GROUPS.map((group) => getGroupByName(azureAccount!, group.name, tid))),
        listAdminPairs(azureAccount!, { user: USER_ACCOUNT_GROUPS, privileged: PRIVILEGED_ACCOUNT_GROUPS }, tid),
        getSignedInUser(azureAccount!, tid),
      ]);
      const breakGlassGroup = found[ADMIN_GROUPS.findIndex((group) => group.name === BREAK_GLASS_GROUP)];
      const breakGlassMembers = breakGlassGroup ? await listGroupUsers(azureAccount!, breakGlassGroup.id, tid) : [];
      return { missingGroups: ADMIN_GROUPS.filter((_, index) => !found[index]).map((group) => group.name), existingAdmins, signedInUser, breakGlassMembers };
    },
  });
  const missingGroups = directoryQuery.data?.missingGroups ?? null;
  const existingAdmins = directoryQuery.data?.existingAdmins ?? null;
  const signedInUser = directoryQuery.data?.signedInUser ?? null;
  const breakGlassMembers = directoryQuery.data?.breakGlassMembers ?? [];
  const breakGlassUsers = breakGlassPick
    ?? [...breakGlassMembers, ...(signedInUser && !breakGlassMembers.some((member) => member.id === signedInUser.id) ? [signedInUser] : [])];
  const breakGlassChanges = {
    add: breakGlassUsers.filter((user) => !breakGlassMembers.some((member) => member.id === user.id)),
    remove: breakGlassMembers.filter((member) => !breakGlassUsers.some((user) => user.id === member.id)),
  };
  const directoryError = messageOf(directoryQuery.error);

  // The licence, which selects the role-assignment mode and PIM, and the verified domains; both need the same permission.
  const tenantQuery = useQuery({
    queryKey: [cardId, "licence-and-domains", homeAccountId, tenantId],
    enabled: !!azureAccount && !!tenantId,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const [licence, domains] = await Promise.all([getEntraLicence(azureAccount!, tid), listVerifiedDomainsViaOrganization(azureAccount!, tid)]);
      return { licence, domains };
    },
  });
  const entraLicence: LicenceState = tenantQuery.data?.licence ?? (tenantQuery.isError ? "unknown" : null);
  const domains = tenantQuery.data?.domains ?? null;
  const tenantError = messageOf(tenantQuery.error);
  const defaultDomain = domains?.find((domain) => domain.name.toLowerCase() === dnsName.toLowerCase())?.name ?? domains?.find((domain) => domain.isDefault)?.name ?? "";

  // The rows' UPNs and employee IDs are looked up once typing pauses, not on every keystroke.
  const upnList = [...new Set(admins.flatMap((admin) => rowUpns(admin, defaultDomain)))].join(" ");
  const employeeIdList = [...new Set(admins.map((admin) => admin.employeeId.trim()).filter(Boolean))].join("\n");
  const [lookup, setLookup] = useState({ upns: upnList, employeeIds: employeeIdList });
  useEffect(() => {
    const timer = setTimeout(() => setLookup({ upns: upnList, employeeIds: employeeIdList }), 500);
    return () => clearTimeout(timer);
  }, [upnList, employeeIdList]);
  // A lookup that fails counts as not taken; the run looks again before it reuses anything.
  const takenUpnsQuery = useQuery({
    queryKey: [...entraKey, "taken-upns", lookup.upns],
    enabled: !!azureAccount,
    staleTime: Infinity,
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const upns = lookup.upns ? lookup.upns.split(" ") : [];
      const found = await Promise.all(upns.map((upn) => getUserByUpn(azureAccount!, upn, tid).catch(() => null)));
      return new Map(upns.flatMap((upn, index) => (found[index] ? [[upn.toLowerCase(), found[index]] as const] : [])));
    },
  });
  const takenUpns = takenUpnsQuery.data ?? new Map<string, FoundAccount>();
  const employeeIdQuery = useQuery({
    queryKey: [...entraKey, "employee-ids", lookup.employeeIds],
    enabled: !!azureAccount,
    staleTime: Infinity,
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const ids = lookup.employeeIds ? lookup.employeeIds.split("\n") : [];
      const found = await Promise.all(ids.map((employeeId) => listUsersByEmployeeId(azureAccount!, employeeId, tid).catch(() => [])));
      return new Map(ids.map((employeeId, index) => [employeeId.toLowerCase(), found[index]]));
    },
  });
  const employeeIdAccounts = employeeIdQuery.data ?? new Map<string, FoundAccount[]>();
  const recheck = () => void queryClient.invalidateQueries({ queryKey: entraKey });
  const findUsers = (query: string) => (azureAccount ? searchUsers(azureAccount, query, tid) : Promise.resolve([]));

  // ─── Derived ────────────────────────────────────────────────────────────────

  const roleTarget: RoleTarget = licenceAllows("p1", entraLicence) ? "group" : "users";
  const usePim = licenceAllows(PIM_OPTION.needs, entraLicence) && (pimChoice ?? savedPim !== "false");
  const access = useCardResourceAccessV2({ azureAccount, subscriptionId, tenantId: tid }, createAdminUsersAccess(usePim));
  const { TF_STATE_RESOURCE_GROUP: resourceGroup, TF_STATE_STORAGE_ACCOUNT: storageAccount } = variables.values;
  const tfState = resourceGroup && storageAccount ? { resourceGroup, storageAccount } : null;
  const stateRoleQuery = useQuery({
    queryKey: [...entraKey, "state-role", subscriptionId, resourceGroup, storageAccount],
    enabled: !!azureAccount && !!subscriptionId && !!tfState,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const group = await getGroupByName(azureAccount!, PRIVILEGED_GROUP, tid);
      return !!group && hasRbacRoleAtScope(azureAccount!, tfStateScope(subscriptionId, tfState!), group.id, TF_STATE_ROLE, tid);
    },
  });
  const stateRoleMissing = stateRoleQuery.data === false && !!missingGroups && !missingGroups.includes(PRIVILEGED_GROUP);
  // Their accounts exist, so they count as existing while Entra doesn't list them yet.
  const waitingAdmins = state.created.filter((createdAdmin) => !existingAdmins?.some((pair) => pair.user.id === createdAdmin.user.id));
  const existingAndWaitingAdmins = [...(existingAdmins ?? []), ...waitingAdmins];
  const rowErrors = adminRowErrors(admins, existingAndWaitingAdmins, defaultDomain, takenUpns, employeeIdAccounts);
  const rowIssues = adminRowIssues(admins, existingAndWaitingAdmins, defaultDomain, takenUpns, employeeIdAccounts);
  const rowWarnings = adminRowWarnings(admins, defaultDomain, takenUpns, rowErrors);

  // A read that failed for missing consent shows the consent notice instead of its error.
  const consentRequired = state.runNeedsConsent || [directoryError, tenantError].some((error) => !!error && isConsentError(error));
  const error = directoryError && !isConsentError(directoryError) ? directoryError : null;
  const licenceError = tenantError && !isConsentError(tenantError) ? tenantError : null;

  const { refetch: reread } = directoryQuery;
  useRetryWhenAccessPasses(access.status, directoryQuery.isError, useCallback(() => void reread(), [reread]));

  const prerequisitesMet = !!prerequisites;
  const status = deriveStatus(state, {
    prerequisitesMet,
    blockedSummary,
    configured: !!AZURE_CLIENT_ID,
    checking: directoryQuery.isPending || tenantQuery.isPending || variables.loading || stateRoleQuery.isLoading || access.status === "checking" || access.status === "idle",
    accessFailed: access.status === "error",
    accessGap: access.status === "warning",
    readError: error,
    missingGroups,
    stateRoleMissing,
    adminsToAdd: admins.filter((admin) => !isUntouched(admin)).length,
  });
  const { lifecycle, firstCheckDone } = status;
  const baseCardContext = getBaseCardContext(status, unmet);
  useEffect(() => {
    // Blocked forgets the first check and the last run, so the card checks again once its prerequisites are complete.
    if (!prerequisitesMet) dispatch({ type: "blocked" });
    else if (firstCheckDone) dispatch({ type: "first-check-finished" });
  }, [prerequisitesMet, firstCheckDone]);
  // The graph documents the derived moves; flag one it doesn't list so the diagram gets fixed, not the card blocked.
  const previousLifecycleRef = useRef(lifecycle);
  useEffect(() => {
    const previous = previousLifecycleRef.current;
    previousLifecycleRef.current = lifecycle;
    if (import.meta.env.DEV && previous !== lifecycle && !canLifecycleTransition(previous, lifecycle)) {
      console.warn(`${cardId}: ${previous} → ${lifecycle} is not in stateGraph`);
    }
  }, [lifecycle]);

  // ─── Run ────────────────────────────────────────────────────────────────────

  const canRun = canLifecycleTransition(lifecycle, "running") && state.steps.length === 0 && !!defaultDomain && !!signedInUser
    && access.status === "ready" && licenceAllows("none", entraLicence) && Object.keys(rowErrors).length === 0;
  // steps.ts does the work; the reducer keeps the checklist and the consent flag.
  const run = async () => {
    if (!canRun || !azureAccount || !tenantId || !signedInUser) return;
    const input = { azureAccount, tenantId, subscriptionId, tfState, admins, defaultDomain, signedInUser, breakGlass: breakGlassChanges, roleTarget, usePim, takenUpns };
    savePim(usePim);
    dispatch({ type: "run-started", steps: adminUsersSteps(input).map((step) => ({ ...step, status: "pending" as const })) });
    const updateStep = (stepId: string, stepStatus: SetupStep["status"], detail?: string) => dispatch({ type: "step-updated", stepId, status: stepStatus, detail });
    const fail = (stepId: string, failure: unknown) => {
      const message = errorText(failure);
      if (isConsentError(message)) dispatch({ type: "consent-needed" });
      updateStep(stepId, "error", message);
    };
    let finished: Awaited<ReturnType<typeof runAdminUsers>> = [];
    try {
      finished = await runAdminUsers({ ...input, updateStep, fail });
      // Finished admins can't be edited or run again; they wait, read-only, until a read after the run lists them as existing.
      setAdmins((previous) => withoutCreated(previous, finished));
    } finally {
      dispatch({ type: "run-finished", created: finished });
      recheck();
    }
  };

  // The reads after a run; a run that creates admins starts them again, and they stop once Entra lists everyone.
  const allListed = waitingAdmins.length === 0;
  const createdCount = state.created.length;
  useEffect(() => {
    if (allListed) return;
    const timers = RECHECK_DELAYS_MS.map((delay, index) =>
      setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: [cardId, "entra"] });
        if (index === RECHECK_DELAYS_MS.length - 1) dispatch({ type: "entra-timed-out" });
      }, delay)
    );
    return () => timers.forEach(clearTimeout);
  }, [queryClient, createdCount, allListed]);

  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
      permissions: { status: "partial", azure: { resourceAccess: createAdminUsersAccess(usePim) } },
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, lifecycle, usePim]);

  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      admins,
      rowErrors,
      rowIssues,
      rowWarnings,
      duplicateUpns: duplicateUpns(admins),
      takenUpns,
      addAdmin,
      updateAdmin,
      removeAdmin,
      searchUsers: findUsers,
      signedInUser,
      breakGlassUsers,
      breakGlassChanges,
      setBreakGlassUsers,
      domains,
      defaultDomain,
      missingGroups,
      stateRoleMissing,
      existingAdmins,
      waitingAdmins,
      existingAndWaitingAdmins,
      checking: directoryQuery.isFetching,
      recheck,
      entraLicence,
      licenceError,
      roleTarget,
      usePim,
      setUsePim,
      pimSaveError,
      access,
      steps: state.steps,
      running: state.running,
      canRun,
      run,
      reset: () => dispatch({ type: "reset" }),
      consentRequired,
      error,
    },
  };
}
