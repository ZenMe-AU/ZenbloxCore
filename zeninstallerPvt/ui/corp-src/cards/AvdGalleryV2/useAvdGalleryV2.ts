/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useReducer, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { armExists, armResourceId, getArmResource, listLocations, resourceGroupScope, type AzureLocation } from "../../api/azureArm";
import type { AppContext } from "../../appContext";
import { useRemoteTerminal, type UseRemoteTerminal } from "../../components/RemoteTerminal/useRemoteTerminal";
import { useCardAppContext } from "../../components/baseCard/useBaseCard";
import { ARM_SCOPES } from "../../config/azureConfig";
import { useAzureTokenV2 } from "../../hooks/useAzureTokenV2";
import { useGithubTargetV2, useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useCardResourceAccessV2, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import type { Stage, StageReport } from "../../types";
import {
  canTransition,
  cardId,
  getBaseCardContext,
  initialCardContext,
  initialState,
  reducer,
  type Lifecycle,
  azureLoginCardId,
  githubLoginCardId,
  repoCardId,
} from "./stateMachine";
import { avdGalleryAccess, GALLERY_GROUP_DEFAULT, LOCATION_SERVICES, PRIVAVD_GALLERY_DIR, PRIVAVD_GALLERY_RESOURCES, USER_READ_SCOPES, type PrivAvdResource } from "./config";
import { fetchActiveRun, fetchCurrentStep, fetchDeployReports, fetchFailedStepUrl, getUsageLocation, listServiceLocations } from "./api";
import { keepSupportedLocations, suggestAzureLocation } from "./location";

export const DEPLOY_WORKFLOW = "deployPrivAvd.yml";
// Must match run-name in deployPrivAvd.yml.
const deployRunName = (envName: string) => `Priv Run PrivAVD/init.ps1 @ ${envName}`;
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
    return resource.display ? resource.display(value)
      : resource.hidden ? resource.defaultValue // Not shown, so a saved value can't be checked; always the default.
        : (values[key] || resource.defaultValue).trim();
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
  resources.filter((resource) => !resource.setting && !resource.hidden);

// A setting filled in from the Prerequisites table, before Deploy.
const isSetting = (resource: PrivAvdResource): boolean => !!resource.setting;
// The variables Deploy saves to GitHub: every resource except the names shown only for display and the settings,
// which the Prerequisites table saves and shows, so Results doesn't list them again.
export const savedVariableKeys = (resources: readonly PrivAvdResource[]): string[] =>
  resources.filter((resource) => !resource.display && !isSetting(resource)).map((resource) => resource.key);
// Of those, the ones saved but never shown, e.g. an image definition's publisher.
export const hiddenVariableKeys = (resources: readonly PrivAvdResource[]): string[] =>
  resources.filter((resource) => resource.hidden && !resource.display).map((resource) => resource.key);
export const settingResources = (resources: readonly PrivAvdResource[]): PrivAvdResource[] => resources.filter(isSetting);
// Of the settings, the ones GitHub doesn't hold yet: the card waits in configure until they are saved.
export const unsavedSettingLabels = (resources: readonly PrivAvdResource[], values: Record<string, string>): string[] =>
  settingResources(resources).filter((resource) => !values[resource.key]).map((resource) => resource.label);

export interface UseAvdGalleryV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: {
    baseCardContext: UseAvdGalleryV2["baseCardContext"];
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
    locations: AzureLocation[]; // The subscription's regions for the PAW location; empty means the region is typed.
    locationsLoading: boolean;
    locationsError: string | null;
    suggestedLocation: string; // Filled in until a region is saved.
    locationMismatch: { galleryGroup: string; existing: string; configured: string } | null; // The existing gallery group is in another region.
    refreshGroupLocation: () => void;
  };
}

function deriveLifecycle({
  unmet,
  loading,
  deploying,
  error,
  variablesError,
  done,
  missingSettings,
}: {
  unmet: readonly string[];
  loading: boolean;
  deploying: boolean;
  error: string | null;
  variablesError: boolean;
  done: boolean;
  missingSettings: readonly string[];
}): Lifecycle {
  if (unmet.length > 0) return "blocked";
  if (deploying) return "action";
  if (loading) return "loading";
  if (variablesError) return "error";
  if (error) return "error";
  if (missingSettings.length > 0) return "configure"; // A removed setting undoes complete too.
  return done ? "complete" : "ready";
}

export function useAvdGalleryV2(appStore: AppContext): UseAvdGalleryV2 {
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
  const terminal = useRemoteTerminal({ apiUrl: coreInfra?.initialised ? coreInfra.apiUrl : undefined, account, repoName, workflowId: DEPLOY_WORKFLOW, dir: PRIVAVD_GALLERY_DIR, planRunId: undefined, selectedEnv, activeRunId: activeRun?.id, githubSession, getAzureToken });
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
  // Checked as Azure login 2's account against the subscription and names the workflow reads from the environment, once they are in.
  const subscriptionId = variables.loading ? "" : values.AZURE_SUBSCRIPTION_ID ?? "";
  // Check only after names are saved.
  const tfStateIn = !!values.TF_STATE_RESOURCE_GROUP && !!values.TF_STATE_STORAGE_ACCOUNT;
  const access = useCardResourceAccessV2({ azureAccount, subscriptionId: tfStateIn ? subscriptionId : "", tenantId }, avdGalleryAccess(values.TF_VAR_IMAGE_GALLERY_NAME || GALLERY_GROUP_DEFAULT));
  // The subscription's regions for the PAW location; when the list fails to load, the region is typed by hand.
  const locationsQuery = useQuery({
    queryKey: ["avd_gallery_v2", "locations", azureAccount?.homeAccountId, subscriptionId, tenantId],
    enabled: !!azureAccount && !!subscriptionId,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const [locations, ...supported] = await Promise.all([
        listLocations(azureAccount!, subscriptionId, tenantId),
        ...LOCATION_SERVICES.map((service) => listServiceLocations(azureAccount!, subscriptionId, service, tenantId).catch((error: unknown) => {
          console.warn(`[${cardId}] couldn't read where a service is offered:`, service, error);
          return null;
        })),
      ]);
      return keepSupportedLocations(locations, supported);
    },
  });
  const countryQuery = useQuery({
    queryKey: ["avd_gallery_v2", "country", azureAccount?.homeAccountId, tenantId],
    enabled: !!azureAccount,
    staleTime: Infinity,
    retry: false,
    queryFn: () => getUsageLocation(azureAccount!, tenantId).catch((error: unknown) => {
      console.warn(`[${cardId}] couldn't read the signed-in user's country:`, error);
      return null;
    }),
  });
  // Defaults fill once, so wait for it.
  const suggestionLoading = !values.TF_VAR_PAW_LOCATION && (locationsQuery.isLoading || countryQuery.isLoading);
  // The workflow doesn't report each resource, so they are looked up in Azure.
  const resourceValue = privAvdValue(PRIVAVD_GALLERY_RESOURCES, values);
  const resourcePaths = PRIVAVD_GALLERY_RESOURCES.map((resource) => privAvdArmPath(resource, resourceValue, subscriptionId)).filter((path): path is string => !!path);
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
  const missingSettings = unsavedSettingLabels(PRIVAVD_GALLERY_RESOURCES, values);
  const suggestedLocation = suggestAzureLocation(countryQuery.data, locationsQuery.data);
  const galleryGroup = values.TF_VAR_IMAGE_GALLERY_NAME || GALLERY_GROUP_DEFAULT;
  const groupLocationQuery = useQuery({
    queryKey: ["avd_gallery_v2", "group_location", azureAccount?.homeAccountId, subscriptionId, tenantId, galleryGroup, report?.deployedAt],
    enabled: !!azureAccount && !!subscriptionId,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      try {
        const token = await getAzureToken(ARM_SCOPES);
        const group = await getArmResource(token, `${resourceGroupScope(subscriptionId, galleryGroup)}?api-version=2021-04-01`);
        return group?.location ?? null;
      } catch (error) {
        console.warn(`[${cardId}] couldn't read the region of ${galleryGroup}:`, error);
        return null;
      }
    },
  });
  // Typed regions can be display names.
  const configuredLocation = (values.TF_VAR_PAW_LOCATION || suggestedLocation).toLowerCase().replaceAll(" ", "");
  const groupLocation = groupLocationQuery.data;
  const locationMismatch = !variables.loading && !suggestionLoading && groupLocation && groupLocation !== configuredLocation
    ? { galleryGroup, existing: groupLocation, configured: configuredLocation }
    : null;
  const lifecycle = deriveLifecycle({
    unmet,
    loading: reportLoading || checkingDeployed || variables.loading || access.status === "checking" || suggestionLoading,
    deploying,
    error: deployError,
    variablesError: variables.error,
    done,
    missingSettings,
  });

  const unmetChanged = state.baseCardContext.unmetCardPrerequisites.length !== unmet.length
    || state.baseCardContext.unmetCardPrerequisites.some((id, index) => id !== unmet[index]);
  if (state.lifecycle !== lifecycle || unmetChanged) {
    dispatch({ type: "sync", lifecycle, unmetCardPrerequisites: unmet });
  }

  const deploySummary = stillDeployed ? `Deployed · last deploy ${report.deployStatus === "cancelled" ? "cancelled" : "failed"}`
    : done ? "Deployed"
    : report?.deployStatus === "failed" ? "Last deploy failed"
    : report?.deployStatus === "cancelled" ? "Last deploy cancelled"
    : "Not deployed";
  const summary = lifecycle === "blocked"
    ? blockedSummary
    : lifecycle === "loading"
      ? "Loading deployment status..."
      : lifecycle === "action"
        ? "Deploying..."
        : lifecycle === "error"
          ? variables.error
            ? "Couldn't load GitHub variables"
            : deployError ?? "Deployment failed"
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
      permissions: { status: "partial", azure: { tokenScopes: USER_READ_SCOPES, resourceAccess: avdGalleryAccess(values.TF_VAR_IMAGE_GALLERY_NAME || GALLERY_GROUP_DEFAULT) } },
    });
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, state.lifecycle,
    values.TF_VAR_IMAGE_GALLERY_NAME]);

  // Deploy is offered only where the graph lets the card move to action, once its Azure access check passed.
  const deployAllowed = state.lifecycle !== "configure" && canTransition(state, "action") && access.status === "ready";
  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      deployment: { done, report, failedStepUrl: failedStepQuery.data ?? null, deploying, runningRunId, currentStep: currentStepQuery.isError ? null : currentStepQuery.data ?? null, error: deployError, terminal, deploy, refresh: refreshDeployment },
      foundResources: foundQuery.data ?? [], refreshResources: () => void foundQuery.refetch(),
      variables, selectedEnv, fetchLog, access, deployAllowed, tenantId,
      locations: locationsQuery.data ?? [], locationsLoading: locationsQuery.isLoading, locationsError: locationsQuery.error?.message ?? null,
      suggestedLocation, locationMismatch,
      refreshGroupLocation: () => void groupLocationQuery.refetch(),
    },
  };
}
