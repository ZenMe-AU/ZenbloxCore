/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useReducer, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { armExists, armResourceId, getArmResource, resourceGroupScope /* , storageAccountScope */ } from "../../api/azureArm";
import { ARM_SCOPES } from "../../config/azureConfig";
import type { AppContext } from "../../appContext";
import { useRemoteTerminal, type UseRemoteTerminal } from "../../components/RemoteTerminal/useRemoteTerminal";
import { useCardAppContext } from "../../components/baseCard/useBaseCard";
import { useAzureTokenV2 } from "../../hooks/useAzureTokenV2";
import { useGithubTargetV2, useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useCardResourceAccessV2, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import type { Stage, StageReport } from "../../types";
import { DEFAULT_AZURE_LOCATION } from "../../logic/naming";
import { getAzureVmSizePickerUrl, getLatestGalleryImageVersion, listBuildGroups, listTrustedLaunchVmSizes, type AzureVmSize } from "./azure";
import { galleryImageVersion, /* packageStorageAccount, */ PRIVAVD_IMAGE_DIR, PRIVAVD_IMAGE_RESOURCES, /* packageStorageAccountName, */ pawImageAccess, type PrivAvdResource } from "./config";
import { canTransition, cardId, getBaseCardContext, initialCardContext, initialState, reducer, type Lifecycle, azureLoginCardId, githubLoginCardId, repoCardId } from "./stateMachine";
import { fetchActiveRun, fetchCurrentStep, fetchDeployReports, fetchFailedStepUrl } from "./api";

export const DEPLOY_WORKFLOW = "deployPrivAvd.yml";
// Must match run-name in deployPrivAvd.yml.
const deployRunName = (envName: string) => `Priv Run PrivAVD/build.ps1 @ ${envName}`;
const POLL_MS = 60_000;
const STEP_POLL_MS = 10_000;
const MAX_WAIT_MS = 3 * 60 * 60_000; // The golden-image build alone runs for over an hour

const REPORTS_PER_PAGE = 100; // GitHub's maximum.

async function findLastSuccess(read: (page: number) => Promise<(StageReport | null)[]>): Promise<StageReport | null> {
  for (let page = 1; ; page++) {
    const reports = await read(page);
    const success = reports.find((report) => report?.stage.deployStatus === "success");
    if (success) return success;
    if (reports.length < REPORTS_PER_PAGE) return null;
  }
}

function awaitingReport(startedAt: number, read: { data?: StageReport | null; dataUpdatedAt: number; errorUpdatedAt: number }): boolean {
  if (read.data && read.data.createdAt > startedAt) return false;
  if (read.errorUpdatedAt > Math.max(startedAt, read.dataUpdatedAt)) return false;
  return Math.max(read.dataUpdatedAt, read.errorUpdatedAt) < startedAt + MAX_WAIT_MS;
}

// A resource's value as the workflow will read it: GitHub's, else the default.
export const privAvdValue = (resources: readonly PrivAvdResource[], values: Record<string, string>) => {
  const value = (key: string): string => {
    const resource = resources.find((candidate) => candidate.key === key);
    if (!resource) return (values[key] ?? "").trim();
    return resource.display ? resource.display(value) : (values[key] || resource.defaultValue).trim();
  };
  return value;
};

export function privAvdArmPath(resource: PrivAvdResource, value: (key: string) => string, subscriptionId: string): string | null {
  const target = resource.arm?.(value);
  if (!target || !subscriptionId) return null;
  const id = target.type && target.name
    ? armResourceId(subscriptionId, target.resourceGroup, target.type, target.name)
    : resourceGroupScope(subscriptionId, target.resourceGroup);
  return `${id}?api-version=${target.apiVersion}`;
}

// What the workflow creates, as Private hosting environment 2 lists it: one group and what goes in it.
export const createdResources = (resources: readonly PrivAvdResource[]): PrivAvdResource[] =>
  resources.filter((resource) => !resource.setting);

// The settings filled in from the Prerequisites table, before Deploy.
export const settingResources = (resources: readonly PrivAvdResource[]): PrivAvdResource[] => resources.filter((resource) => resource.setting);
// Of the settings, the ones GitHub doesn't hold yet: the card waits in configure until they are saved.
export const unsavedSettingLabels = (resources: readonly PrivAvdResource[], values: Record<string, string>): string[] =>
  settingResources(resources).filter((resource) => !values[resource.key]).map((resource) => resource.label);

export interface UsePawImageV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: {
    baseCardContext: UsePawImageV2["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    deployment: {
      done: boolean;
      report: Stage | null; // The last deploy.
      failedStepUrl: string | null; // Where a failed deploy stopped in GitHub Actions, once looked up.
      deploying: boolean;
      runningRunId: string | null; // The run being waited on; null until GitHub returns its id.
      currentStep: string | null; // The workflow step the running deploy is on.
      error: string | null;
      terminal: UseRemoteTerminal;
      deploy: () => Promise<void>;
      refresh: () => Promise<void>; // Reads the deploy result from GitHub again, e.g. after a run started elsewhere.
    };
    foundResources: readonly string[]; // The ARM paths of the card's resources that exist in Azure.
    refreshResources: () => void;
    variables: UseGithubVariablesV2;
    selectedEnv: ReturnType<typeof useGithubTargetV2>["selectedEnv"];
    fetchLog: ReturnType<typeof useGithubTargetV2>["fetchLog"];
    access: CardResourceAccessV2;
    deployAllowed: boolean;
    tenantId: string | undefined; // Portal links open in this tenant.
    vmSizes: AzureVmSize[]; // What the build VM can be in the PAW region; empty means the size is typed.
    vmSizesLoading: boolean;
    vmSizesError: string | null;
    vmSizePickerUrl: string | null; // The portal's size picker for the same subscription and region; null until both are known.
    latestImageVersion: string | null; // The version the last build published; null before the first one.
    leftoverBuildGroups: readonly { id: string; name: string }[]; // Temporary build groups still in Azure with no build running.
    // packageAccountName: string | null; // The storage account the build uploads its packages to; null until it is worked out.
    galleryLocationCheck: {
      status: "not-checked" | "checking" | "not-deployed" | "compliant" | "mismatch" | "error";
      configuredLocation: string;
      actualLocation: string | null;
      resourceGroupName: string;
      resourceGroupId: string | null;
      error: string | null;
      refresh: () => Promise<void>;
    };
  };
}

function deriveLifecycle(unmet: readonly string[], loading: boolean, deploying: boolean, variablesError: boolean, error: string | null, done: boolean, missingSettings: readonly string[]): Lifecycle {
  if (unmet.length > 0) return "blocked";
  if (deploying) return "action";
  if (loading) return "loading";
  if (variablesError || error) return "error";
  if (missingSettings.length > 0) return "configure"; // A removed setting undoes complete too.
  return done ? "complete" : "ready";
}

export function usePawImageV2(appStore: AppContext): UsePawImageV2 {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { appContext, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const { githubApi, githubSession, fetchLog, target, selectedEnv } = useGithubTargetV2(appContext, { githubLoginCardId, repoCardId }, unmet.length === 0);
  const { azureAccount, tenantId, getAzureToken } = useAzureTokenV2(appContext, azureLoginCardId, unmet.length === 0);

  const account = target?.account ?? null;
  const repoName = target?.repository.name ?? "";
  const envName = selectedEnv?.name;
  const readable = !!githubSession && !!account && !!repoName && !!envName;
  const coreInfra = appContext.cards.core_infra_v2;
  const targetKey = JSON.stringify([account?.id, repoName, envName]);
  const [started, setStarted] = useState<{ targetKey: string; at: number; runId: string | null } | null>(null);
  const startedHere = started?.targetKey === targetKey ? started : null;
  // Finds a run started before a page reload or from GitHub.
  const activeRunQuery = useQuery({
    queryKey: [cardId, "active_run", account?.id, repoName, envName],
    enabled: readable,
    staleTime: Infinity,
    retry: false,
    queryFn: () => fetchActiveRun(githubSession!.token.reveal(), account!, repoName, DEPLOY_WORKFLOW, deployRunName(envName!)).catch((error: unknown) => {
      console.warn(`[${cardId}] couldn't look for a running deploy:`, error);
      throw error;
    }),
  });
  const activeRun = activeRunQuery.data;
  const terminal = useRemoteTerminal({ apiUrl: coreInfra?.initialised ? coreInfra.apiUrl : undefined, account, repoName, workflowId: DEPLOY_WORKFLOW, dir: PRIVAVD_IMAGE_DIR, planRunId: undefined, selectedEnv, activeRunId: activeRun?.id, githubSession, getAzureToken });
  const startTerminal = terminal.start;
  const waitingOn = activeRun && (!startedHere || activeRun.createdAt > startedHere.at)
    ? { at: activeRun.createdAt, runId: activeRun.id }
    : startedHere;
  const reportQuery = useQuery({
    queryKey: [cardId, "report", account?.id, repoName, envName],
    enabled: readable,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => (await fetchDeployReports(githubSession!.token.reveal(), account!, repoName, envName!, 1, 1))[0] ?? null,
    refetchInterval: (current) => (waitingOn && awaitingReport(waitingOn.at, current.state) ? POLL_MS : false),
  });
  const lastReport = reportQuery.data ?? null;
  const report = lastReport?.stage ?? null;
  const reportLoading = reportQuery.isLoading || activeRunQuery.isLoading;
  const deploying = !!waitingOn && awaitingReport(waitingOn.at, reportQuery);
  const timedOut = !!waitingOn && !deploying && !reportQuery.error && !(lastReport && lastReport.createdAt > waitingOn.at);
  const deployError = deploying ? null
    : reportQuery.error ? (reportQuery.error instanceof Error ? reportQuery.error.message : "Could not read the deploy result")
    : timedOut ? "The deploy is taking longer than expected — check GitHub Actions."
    : null;
  const deploy = useCallback(async () => {
    if (!readable) return;
    const at = Date.now();
    setStarted({ targetKey, at, runId: null });
    const onDispatched = (runId: string | null) => setStarted((current) => (current?.at === at ? { ...current, runId } : current));
    if (!(await startTerminal(undefined, onDispatched))) setStarted((current) => (current?.at === at ? null : current));
  }, [readable, targetKey, startTerminal]);
  const refetchReport = reportQuery.refetch;
  const refetchActiveRun = activeRunQuery.refetch;
  const refreshDeployment = useCallback(async () => {
    if (readable) await Promise.all([refetchReport(), refetchActiveRun()]);
  }, [readable, refetchReport, refetchActiveRun]);
  const runningRunId = deploying ? waitingOn.runId : null;
  const currentStepQuery = useQuery({
    queryKey: [cardId, "current_step", account?.id, repoName, runningRunId],
    enabled: readable && !!runningRunId,
    retry: false,
    refetchInterval: STEP_POLL_MS,
    queryFn: () => fetchCurrentStep(githubSession!.token.reveal(), account!, repoName, runningRunId!),
  });
  const failedRunId = report?.deployStatus === "failed" ? report.deployRunId : undefined;
  const failedStepQuery = useQuery({
    queryKey: [cardId, "failed_step", account?.id, repoName, failedRunId],
    enabled: !!githubSession && !!account && !!failedRunId,
    staleTime: Infinity,
    retry: false,
    queryFn: () => fetchFailedStepUrl(githubSession!.token.reveal(), account!, repoName, failedRunId!),
  });
  const lastDeployFellShort = !!report && report.deployStatus !== "success";
  const lastSuccessQuery = useQuery({
    queryKey: [cardId, "last_success", account?.id, repoName, envName, lastReport?.createdAt],
    enabled: readable && lastDeployFellShort,
    staleTime: Infinity,
    retry: false,
    queryFn: () => findLastSuccess((page) => fetchDeployReports(githubSession!.token.reveal(), account!, repoName, envName!, REPORTS_PER_PAGE, page)),
  });

  const variables = useGithubVariablesV2({ target, api: githubApi });
  const { values } = variables;
  // Checked as Azure login 2's account against the subscription and gallery the workflow reads from the environment, once they are in.
  const subscriptionId = variables.loading ? "" : values.AZURE_SUBSCRIPTION_ID ?? "";
  // The build VM's sizes in the PAW region; when the list fails to load, the size is typed by hand.
  // Until PAW image gallery 2 saves the region, the one its Location starts at, so the list is there either way.
  const location = values.TF_VAR_PAW_LOCATION || DEFAULT_AZURE_LOCATION;
  const vmSizesQuery = useQuery({
    queryKey: ["paw_image_v2", "vm_sizes", azureAccount?.homeAccountId, subscriptionId, location, tenantId],
    enabled: !!azureAccount && !!subscriptionId && !!location,
    staleTime: Infinity,
    retry: false,
    queryFn: () => listTrustedLaunchVmSizes(azureAccount!, subscriptionId, location, tenantId),
  });
  const galleryGroup = values.TF_VAR_IMAGE_GALLERY_NAME ?? "";
  // Winget-Repo was removed; nothing uses this account.
  // const packageAccountQuery = useQuery({
  //   queryKey: ["paw_image_v2", "package_account", subscriptionId, galleryGroup],
  //   enabled: !!subscriptionId && !!galleryGroup,
  //   staleTime: Infinity,
  //   queryFn: () => packageStorageAccountName(subscriptionId, galleryGroup),
  // });
  const configuredLocation = values.TF_VAR_PAW_LOCATION ?? "";
  const galleryLocationCheckEnabled = !!azureAccount && !variables.loading && !!subscriptionId && !!galleryGroup && !!configuredLocation;
  const galleryLocationQuery = useQuery({
    queryKey: ["paw_image_v2", "gallery_location", azureAccount?.homeAccountId, tenantId, subscriptionId, galleryGroup, configuredLocation /* , packageAccountQuery.data */],
    enabled: galleryLocationCheckEnabled, // && !!packageAccountQuery.data
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const token = await getAzureToken(ARM_SCOPES);
      const resourceGroup = await getArmResource(token, `${resourceGroupScope(subscriptionId, galleryGroup)}?api-version=2021-04-01`);
      // const [resourceGroup, packageAccount] = await Promise.all([
      //   getArmResource(token, `${resourceGroupScope(subscriptionId, galleryGroup)}?api-version=2021-04-01`),
      //   getArmResource(token, `${storageAccountScope(subscriptionId, galleryGroup, packageAccountQuery.data!)}?api-version=2023-01-01`),
      // ]);
      const normalizeLocation = (value: string | undefined) => (value ?? "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      const expectedLocation = normalizeLocation(configuredLocation);
      const resourceGroupMismatch = !!resourceGroup && normalizeLocation(resourceGroup.location) !== expectedLocation;
      // const packageAccountMismatch = !!packageAccount && normalizeLocation(packageAccount.location) !== expectedLocation;
      const actualLocation = resourceGroup?.location ?? null;
      // const actualLocation = resourceGroupMismatch
      //   ? resourceGroup.location ?? null
      //   : packageAccountMismatch
      //     ? packageAccount.location ?? null
      //     : resourceGroup?.location ?? packageAccount?.location ?? null;
      return {
        resourceGroupExists: !!resourceGroup,
        mismatch: resourceGroupMismatch, // || packageAccountMismatch
        actualLocation,
      };
    },
  });
  const galleryLocationCheckStatus = !galleryLocationCheckEnabled
    ? "not-checked"
    : /* packageAccountQuery.isLoading || */ galleryLocationQuery.isFetching
      ? "checking"
      : /* packageAccountQuery.isError || */ galleryLocationQuery.isError
        ? "error"
        : !galleryLocationQuery.data?.resourceGroupExists
          ? "not-deployed"
          : galleryLocationQuery.data.mismatch
            ? "mismatch"
            : "compliant";
  const imageName = values.TF_VAR_IMAGE_NAME ?? "";
  // Looked up again after each build.
  const latestVersionQuery = useQuery({
    queryKey: ["paw_image_v2", "latest_version", azureAccount?.homeAccountId, subscriptionId, galleryGroup, imageName, tenantId, report?.deployedAt],
    enabled: !!azureAccount && !!subscriptionId && !!galleryGroup && !!imageName,
    staleTime: Infinity,
    retry: false,
    queryFn: () => getLatestGalleryImageVersion(azureAccount!, subscriptionId, galleryGroup, imageName, tenantId),
  });
  // Looked up again after each build; not during one, whose own group would show.
  const lookForLeftovers = !!azureAccount && !!subscriptionId && !reportLoading && !deploying;
  const leftoverGroupsQuery = useQuery({
    queryKey: [cardId, "leftover_build_groups", azureAccount?.homeAccountId, tenantId, subscriptionId, report?.deployedAt],
    enabled: lookForLeftovers,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => listBuildGroups(await getAzureToken(ARM_SCOPES), subscriptionId),
  });
  // Check only after names are saved.
  const access = useCardResourceAccessV2(
    { azureAccount, subscriptionId: galleryGroup && imageName ? subscriptionId : "", tenantId },
    pawImageAccess(galleryGroup, imageName),
  );
  const builtResources = [...PRIVAVD_IMAGE_RESOURCES, galleryImageVersion(latestVersionQuery.data ?? null) /* , ...(packageAccountQuery.data ? [packageStorageAccount(packageAccountQuery.data)] : []) */];
  // The workflow doesn't report each resource, so they are looked up in Azure.
  const resourceValue = privAvdValue(builtResources, values);
  const resourcePaths = builtResources.map((resource) => privAvdArmPath(resource, resourceValue, subscriptionId)).filter((path): path is string => !!path);
  const foundQuery = useQuery({
    queryKey: [cardId, "found", azureAccount?.homeAccountId, tenantId, resourcePaths, report?.deployedAt],
    enabled: !!azureAccount && resourcePaths.length > 0 && !reportLoading,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const token = await getAzureToken(ARM_SCOPES);
      const exists = await Promise.all(resourcePaths.map((path) => armExists(token, path)));
      return resourcePaths.filter((_, index) => exists[index]);
    },
  });
  const allFound = resourcePaths.length > 0 && resourcePaths.every((path) => foundQuery.data?.includes(path));
  // A deploy that isn't a success still counts as done while everything it creates is in Azure and an earlier one succeeded.
  const stillDeployed = lastDeployFellShort && allFound && !!lastSuccessQuery.data;
  const checkingDeployed = lastDeployFellShort && (foundQuery.isLoading || (allFound && lastSuccessQuery.isLoading));
  const done = report?.deployStatus === "success" || stillDeployed;
  const missingSettings = unsavedSettingLabels(PRIVAVD_IMAGE_RESOURCES, values);
  const lifecycle = deriveLifecycle(unmet, reportLoading || checkingDeployed || variables.loading || access.status === "checking"
    || galleryLocationCheckStatus === "checking",
    deploying, variables.error, deployError
    ?? (galleryLocationCheckStatus === "error"
      ? galleryLocationQuery.error?.message /* ?? packageAccountQuery.error?.message */ ?? "Could not check the PAW gallery location."
      : null),
    done, missingSettings);
  const unmetChanged = state.baseCardContext.unmetCardPrerequisites.length !== unmet.length
    || state.baseCardContext.unmetCardPrerequisites.some((id, index) => id !== unmet[index]);
  if (state.lifecycle !== lifecycle || unmetChanged) dispatch({ type: "sync", lifecycle, unmetCardPrerequisites: unmet });

  const deploySummary = stillDeployed ? `Deployed · last deploy ${report.deployStatus === "cancelled" ? "cancelled" : "failed"}`
    : done ? "Deployed"
    : report?.deployStatus === "failed" ? "Last deploy failed"
    : report?.deployStatus === "cancelled" ? "Last deploy cancelled"
    : "Not deployed";
  const summary = lifecycle === "blocked"
    ? blockedSummary
    : lifecycle === "loading"
      ? "Loading image build status..."
      : lifecycle === "action"
        ? "Building image..."
        : lifecycle === "error"
          ? variables.error ? "Couldn't load GitHub variables"
            : galleryLocationCheckStatus === "error" ? `Couldn't check the PAW gallery location: ${galleryLocationQuery.error?.message /* ?? packageAccountQuery.error?.message */ ?? "unknown error"}`
              : deployError ?? "Image build failed"
          : lifecycle === "configure"
            ? `Set ${missingSettings.join(", ")}`
            : deploySummary;
  const baseCardContext = getBaseCardContext(state, summary);
  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: state.lifecycle,
      permissions: { status: "partial", azure: { resourceAccess: pawImageAccess(galleryGroup, imageName) } },
    });
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, state.lifecycle, galleryGroup, imageName]);

  // Deploy is offered only where the graph lets the card move to action, once its Azure access check passed.
  const deployAllowed = state.lifecycle !== "configure" && canTransition(state, "action") && access.status === "ready"
    && galleryLocationCheckStatus !== "checking" && galleryLocationCheckStatus !== "mismatch" && galleryLocationCheckStatus !== "error";
  return { baseCardContext, privateContext: { baseCardContext, appContext,
    deployment: { done, report, failedStepUrl: failedStepQuery.data ?? null, deploying, runningRunId, currentStep: currentStepQuery.isError ? null : currentStepQuery.data ?? null, error: deployError, terminal, deploy, refresh: refreshDeployment },
    foundResources: foundQuery.data ?? [], refreshResources: () => {
      void foundQuery.refetch();
      if (lookForLeftovers) void leftoverGroupsQuery.refetch();
    },
    variables, selectedEnv, fetchLog, access, deployAllowed, tenantId,
    vmSizes: vmSizesQuery.data ?? [], vmSizesLoading: vmSizesQuery.isLoading, vmSizesError: vmSizesQuery.error?.message ?? null,
    vmSizePickerUrl: subscriptionId && location ? getAzureVmSizePickerUrl(tenantId, subscriptionId, location, values.TF_VAR_BUILD_VM_SIZE ?? "") : null,
    latestImageVersion: latestVersionQuery.data ?? null,
    leftoverBuildGroups: lookForLeftovers ? leftoverGroupsQuery.data ?? [] : [],
    // packageAccountName: packageAccountQuery.data ?? null,
    galleryLocationCheck: {
      status: galleryLocationCheckStatus,
      configuredLocation,
      actualLocation: galleryLocationQuery.data?.actualLocation ?? null,
      resourceGroupName: galleryGroup,
      resourceGroupId: galleryLocationCheckEnabled ? resourceGroupScope(subscriptionId, galleryGroup) : null,
      error: galleryLocationQuery.error?.message /* ?? packageAccountQuery.error?.message */ ?? null,
      refresh: async () => { await galleryLocationQuery.refetch(); },
    } } };
}
