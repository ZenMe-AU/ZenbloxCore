/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext, type BaseCardContext } from "../../components/baseCard/useBaseCard";
import { useGithubTargetV2, useGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useCardResourceAccessV2, useRetryWhenAccessPasses, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import { useProvisioning, type UseProvisioning } from "../../hooks/util/useProvisioning";
import { isConsentError } from "../../logic/consent";
import { ORGANIZATION_SCOPES } from "../../config/azureConfig";
import { AUTHENTICATION_METHOD_SCOPES, getEntraLicence, type EntraDevice, type EntraLicence, type EntraUser } from "./api";
import { HOST_POOL_DEFAULT, POLICIES, cardAccess, pawDeviceName } from "./config";
import { currentPawDevice, directoryProblem, errorText, needsWrite, policyDeviceIds, policyInput, policyStatuses, type PolicyStatus } from "./logic";
import { listAccountsWithoutPasskey, policyModule, readDirectory, readSignInLogs, signInLogsModule, type SignInLogs } from "./steps";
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

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  statuses: PolicyStatus[] | null; // Null until read, or with a problem.
  names: Record<string, string>; // The excluded groups and accounts, by id.
  groupMembers: Record<string, EntraUser[]>; // The excluded groups' members.
  problem: string | null; // A group is missing.
  pawDeviceName: string;
  devices: EntraDevice[]; // Every device in Entra, to pick from.
  selectedDevices: EntraDevice[]; // The picks, else the PAW's device.
  devicePicked: boolean; // False while it is the default.
  devicesFromPolicy: boolean; // The default comes from the existing policy.
  pawDevice: EntraDevice | null; // The newest device under the PAW's name.
  pickDevices: (deviceIds: string[]) => void; // With none, the card can't run.
  withoutPasskey: EntraUser[] | null; // Accounts the MFA policy would block; null if unread.
  entraLicence: EntraLicence | null; // Null when it wasn't read.
  signInLogs: SignInLogs | null; // Null when it wasn't read.
  checking: boolean; // Entra is being read again.
  recheck: () => void;
  access: CardResourceAccessV2;
  provisioning: UseProvisioning; // The run's tasks, progress and retry.
  running: boolean;
  canRun: boolean;
  run: () => Promise<void>;
  error: string | null; // Reading Entra failed.
};

export interface UseConditionalAccessV2 {
  baseCardContext: BaseCardContext<Lifecycle>;
  privateContext: PrivateContext & { baseCardContext: UseConditionalAccessV2["baseCardContext"] };
}

export function useConditionalAccessV2(appStore: AppContext): UseConditionalAccessV2 {
  const queryClient = useQueryClient();
  const { appContext, prerequisites, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const azureAccount = prerequisites?.[azureLoginCardId].azureAccount ?? null;
  const tenantId = prerequisites?.[azureLoginCardId].azureTenantId ?? "";
  const subscriptionId = prerequisites?.[subscriptionCardId].azureSubscription?.id ?? "";
  const tid = tenantId || undefined;
  const homeAccountId = azureAccount?.homeAccountId;
  const [state, dispatch] = useReducer(reducer, initialState);

  // The host pool's name finds the PAW.
  const { githubApi, target } = useGithubTargetV2(appContext, { githubLoginCardId, repoCardId }, !!prerequisites);
  const variables = useGithubVariablesV2({ target, api: githubApi });
  const hostPool = variables.values.TF_VAR_HOST_POOL_NAME || HOST_POOL_DEFAULT;

  const entraKey = [cardId, "entra", homeAccountId, tenantId] as const;
  const directoryQuery = useQuery({
    queryKey: [...entraKey, "directory", hostPool],
    enabled: !!azureAccount && !!tenantId && !variables.loading,
    staleTime: Infinity,
    retry: false,
    queryFn: () => readDirectory(azureAccount!, tid, hostPool),
  });
  const directory = directoryQuery.data ?? null;
  const directoryError = useMemo(() => (directoryQuery.error ? errorText(directoryQuery.error) : null), [directoryQuery.error]);
  const problem = directory ? directoryProblem(directory) : null;
  // Null is the default; unlisted picks drop out.
  const [pickedIds, pickDevices] = useState<string[] | null>(null);
  const listed = directory?.devices.filter((candidate) => pickedIds?.includes(candidate.deviceId)) ?? [];
  const picked = pickedIds && (listed.length || !pickedIds.length) ? listed : null;
  const pickedDeviceIds = picked?.map((candidate) => candidate.deviceId) ?? null;
  const pawDevice = directory ? currentPawDevice(directory) : null;
  const input = directory ? policyInput(directory, pickedDeviceIds) : null;
  // The portal may upper-case device IDs.
  const letThrough = input?.deviceIds.map((deviceId) => deviceId.toLowerCase()) ?? [];
  const selectedDevices = picked ?? directory?.devices.filter((candidate) => letThrough.includes(candidate.deviceId.toLowerCase())) ?? [];
  const statuses = directory && input && !problem ? policyStatuses(directory.policies, input) : null;

  // A hint only; a failed read shows nothing.
  const groupId = directory?.groupId ?? null;
  const passkeyQuery = useQuery({
    queryKey: [...entraKey, "passkeys", groupId],
    enabled: !!azureAccount && !!groupId,
    staleTime: Infinity,
    retry: false,
    queryFn: () => listAccountsWithoutPasskey(azureAccount!, groupId!, tid),
  });
  const mfaExcluded = statuses?.find((status) => status.key === "phishingResistantMfa")?.excluded;
  const mfaExcludedIds = new Set([...(mfaExcluded?.users ?? []), ...(mfaExcluded?.groups ?? []).flatMap((id) => (directory?.groupMembers[id] ?? []).map((user) => user.id))]);
  const licenceQuery = useQuery({
    queryKey: [...entraKey, "licence"],
    enabled: !!azureAccount && !!tenantId,
    staleTime: Infinity,
    retry: false,
    queryFn: () => getEntraLicence(azureAccount!, tid),
  });
  const corpName = variables.values.NAME ?? "";
  const signInLogsQuery = useQuery({
    queryKey: [...entraKey, "sign-in-logs", subscriptionId, corpName],
    enabled: !!azureAccount && !!subscriptionId && !variables.loading,
    staleTime: Infinity,
    retry: false,
    queryFn: () => readSignInLogs({ azureAccount: azureAccount!, tenantId: tid, subscriptionId, corpName }),
  });
  const signInLogs = signInLogsQuery.data ?? null;
  const recheck = () => void queryClient.invalidateQueries({ queryKey: entraKey });

  const access = useCardResourceAccessV2({ azureAccount, subscriptionId, tenantId: tid }, cardAccess);
  // The next read decides ready or complete.
  const provisioning = useProvisioning(azureAccount ? [
    policyModule({ azureAccount, tenantId: tid, hostPool, pickedDeviceIds, onComplete: recheck }),
    ...(corpName ? [signInLogsModule({ azureAccount, tenantId: tid, subscriptionId, corpName })] : []),
  ] : []);
  const { started: runStarted, reset: resetRun } = provisioning;
  const taskWith = (...wanted: string[]) => [...provisioning.plan.tasks.values()].find((task) => wanted.includes(provisioning.state[task.id]?.status))?.label ?? null;

  const { refetch: reread } = directoryQuery;
  useRetryWhenAccessPasses(access.status, directoryQuery.isError, useCallback(() => void reread(), [reread]));

  // The access check reports missing consent.
  const error = directoryError && !isConsentError(directoryError) ? directoryError : null;

  const prerequisitesMet = !!prerequisites;
  const status = deriveStatus(state, {
    prerequisitesMet,
    blockedSummary,
    checking: directoryQuery.isPending || access.status === "checking" || access.status === "idle",
    accessFailed: access.status === "error",
    accessGap: access.status === "warning",
    readError: error,
    problem,
    statuses,
    running: provisioning.running,
    runningTask: taskWith("running", "retrying"),
    failedTask: taskWith("failed"),
  });
  const { lifecycle, firstCheckDone } = status;
  const baseCardContext = getBaseCardContext(status, unmet);
  useEffect(() => {
    // Blocked forgets the first check and last run.
    if (!prerequisitesMet) {
      dispatch({ type: "blocked" });
      if (runStarted) resetRun();
    } else if (firstCheckDone) dispatch({ type: "first-check-finished" });
  }, [prerequisitesMet, firstCheckDone, runStarted, resetRun]);
  // Flags a move the state graph doesn't list.
  const previousLifecycleRef = useRef(lifecycle);
  useEffect(() => {
    const previous = previousLifecycleRef.current;
    previousLifecycleRef.current = lifecycle;
    if (import.meta.env.DEV && previous !== lifecycle && !canLifecycleTransition(previous, lifecycle)) {
      console.warn(`${cardId}: ${previous} → ${lifecycle} is not in stateGraph`);
    }
  }, [lifecycle]);

  const canRun = canLifecycleTransition(lifecycle, "action") && access.status === "ready" && !!statuses && (statuses.some(needsWrite) || signInLogs === "not-sent") && picked?.length !== 0;
  const run = async () => {
    if (!canRun) return;
    try {
      // Runs every task again; Entra may have changed.
      await provisioning.run(true);
    } finally {
      recheck();
    }
  };

  const conditionalAccessPolicies = statuses?.flatMap(({ key, policy }) => (policy ? [{ key, id: policy.id, name: POLICIES[key].name }] : []));
  const allowedAdminDevices = statuses ? letThrough.length : undefined;
  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
      conditionalAccessPolicies,
      allowedAdminDevices,
      permissions: { status: "partial", azure: { tokenScopes: [...ORGANIZATION_SCOPES, ...AUTHENTICATION_METHOD_SCOPES], resourceAccess: cardAccess } },
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, lifecycle, conditionalAccessPolicies, allowedAdminDevices]);

  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      statuses,
      names: directory?.names ?? {},
      groupMembers: directory?.groupMembers ?? {},
      problem,
      pawDeviceName: pawDeviceName(hostPool),
      devices: directory?.devices ?? [],
      selectedDevices,
      devicePicked: !!picked,
      devicesFromPolicy: !picked && !!directory && !!policyDeviceIds(directory),
      pawDevice,
      pickDevices,
      withoutPasskey: passkeyQuery.data?.filter((user) => !mfaExcludedIds.has(user.id)) ?? null,
      entraLicence: licenceQuery.data ?? null,
      signInLogs,
      checking: directoryQuery.isFetching,
      recheck,
      access,
      provisioning,
      running: provisioning.running,
      canRun,
      run,
      error,
    },
  };
}
