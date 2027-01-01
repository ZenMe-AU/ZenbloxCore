/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  dnsZoneScope,
  resourceGroupScope,
  webPubSubScope,
  resourceGroupExists,
  findStorageAccountGroup,
  storageAccountScope,
  armExists,
  armResourceId,
  findDnsZone,
  findWebPubSubGroup,
  findFunctionAppGroup,
  getFunctionAppPrincipalId,
  listLocations,
  type AzureLocation,
} from "./azureArm";
import { getAppNameByAppId, getEntraDomain, getExistingSP } from "../../api/azureGraph";
import { createGithubApi } from "../../api/github";
import type { AppContext, SharedCard } from "../../appContext";
import { getToken } from "../../auth/msal";
import type { ResourceGroupData } from "./ResourceProvisioning";
import { useCardAppContext, type BaseCardContext } from "../../components/baseCard/useBaseCard";
import { ARM_SCOPES, AZURE_CLIENT_ID } from "./azureConfig";
import { githubVariablesQueryRoot, useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useCardResourceAccessV2, type CardResourceAccessV2 } from "./useAzureCardAccessV2";
import { useProvisioning, type UseProvisioning } from "./useProvisioning";
import { getCoreResourceGroupName, getPrivateInstallerAppName, getPrivateResourceGroupName } from "../../logic/naming";
import { isSettled } from "./provisioning";
import { getVariableDisplayName, isDomainName } from "../../logic/variables";
import type { AzureAccount } from "../../types";
import { getResourceGroupLocation, getUsageLocation, listServiceLocations } from "./api";
import { coreInfraAccess, coreInfraGrants, LOCATION_KEY, LOCATION_SERVICES, USER_READ_SCOPES } from "./config";
import { keepSupportedLocations, suggestAzureLocation } from "./location";
import { ENTRA_CUSTOM_DOMAINS_URL, getAppRegistrationUrl, getAzureResourceUrl } from "./consoleUrls";
import { onForbidden, type InstallerAppOutput } from "./provisioningParts";
import { useTerraformStatePart, type UseTerraformStatePart } from "./useTerraformStatePart";
import { useDomainPart, type UseDomainPart } from "./useDomainPart";
import { useFrontendPart, type UseFrontendPart } from "./useFrontendPart";
import { useBackendPart, type UseBackendPart } from "./useBackendPart";
import {
  appRegistrationCardId,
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

// ─── Types ────────────────────────────────────────────────────────────────────

// What the hosting card lists; an empty name is not looked up (e.g. the core names before the company code is set).
type HostingResourceNames = {
  coreGroup: string;
  coreWorkspace: string;
  stateStorage: string;
  stateContainer: string;
  dnsName: string;
  privateGroup: string;
  privateWorkspace: string;
  appInsights: string;
  siteStorage: string;
  apiStorage: string;
  webPubSub: string;
  functionApp: string;
};

type InventoryValues = {
  coreGroup?: boolean;
  coreWorkspace?: boolean;
  stateStorageGroup?: string | null;
  stateContainer?: boolean;
  dnsZone?: boolean;
  customDomain?: boolean;
  privateGroup?: boolean;
  privateWorkspace?: boolean;
  appInsights?: boolean;
  siteStorageGroup?: string | null;
  apiStorageGroup?: string | null;
  webPubSubGroup?: string | null;
  functionAppGroup?: string | null;
};
type InventoryField = keyof InventoryValues;

// What Azure holds now. undefined is unknown (not looked up yet, or the lookup failed); a group of null means not found.
type HostingInventory = InventoryValues & { pending: ReadonlySet<InventoryField> };

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  azureAccount: AzureAccount | null;
  subscriptionId: string;
  tenantId: string;
  corpName: string;
  dnsName: string;
  infra: UseTerraformStatePart;
  createDomain: UseDomainPart;
  frontend: UseFrontendPart;
  backend: UseBackendPart;
  creationAccess: CardResourceAccessV2; // One check for everything the four parts create.
  grantedAccess: CardResourceAccessV2; // The roles a run grants, checked only for a saved setup whose resources Azure all holds.
  location: string; // One region for every part.
  suggestedLocation: string | null; // Null once saved, or while loading.
  editingName: string | null; // The resource row whose name is open for editing.
  setEditingName: (rowKey: string | null) => void;
  otherRegions: string[]; // Existing groups' regions that differ from location.
  locations: AzureLocation[];
  locationsLoading: boolean;
  locationsError: boolean;
  provisioning: UseProvisioning; // All four parts as one task graph.
  groups: ResourceGroupData[]; // Every resource the card makes, by where it lives, and whether Azure holds it.
  missing: string[]; // Settings the run needs before it can start.
  nameProblem: string | null;
  runAllowed: boolean; // The lifecycle and the settings allow a run; run() checks the same.
  buttonMessage: string | null; // Why the run can't start now, said on the button so it doesn't just look disabled.
  buttonBusy: boolean; // That reason is a check or a write in progress.
  runLabel: string; // What the button says when nothing holds the run back: Re-run for a saved setup.
  reportAutoSave: (result: "saved" | "no-changes" | "error") => void; // How saving a run's results to GitHub went.
  run: () => Promise<void>;
  reset: () => void;
  refresh: () => Promise<void>; // Refresh saved prerequisites and all successful updates' read-only verification.
  refreshing: boolean; // The heading refresh or its access/verification checks are still running.
  refreshError: { kind: "refresh_failed" } | null; // The owning UI provides recovery guidance.
  // The GitHub environment the results are saved to; where it lives is Repository & environment 2's githubRepository.
  variables: UseGithubVariablesV2;
};

export interface UseCoreInfraV2 {
  baseCardContext: BaseCardContext<Lifecycle>;
  privateContext: PrivateContext & { baseCardContext: UseCoreInfraV2["baseCardContext"] };
}

const queryRoot = "core_infra_v2";

// ─── Azure look-ups ───────────────────────────────────────────────────────────

type InventoryLookup = { inputs: string[]; run: () => Promise<unknown> };

// One look-up per resource, keyed by the names it reads, so changing one name looks up only what uses it.
function inventoryLookups(account: AzureAccount, subscriptionId: string, tenantId: string | undefined, names: HostingResourceNames): Partial<Record<InventoryField, InventoryLookup>> {
  const arm = async () => getToken(account, ARM_SCOPES, tenantId);
  const resourceExists = (resourceGroup: string, type: string, name: string, apiVersion: string) => async () =>
    armExists(await arm(), `${armResourceId(subscriptionId, resourceGroup, type, name)}?api-version=${apiVersion}`);
  const lookups: Partial<Record<InventoryField, InventoryLookup>> = {};
  const add = (field: InventoryField, inputs: string[], run: () => Promise<unknown>) => {
    if (inputs.every(Boolean)) lookups[field] = { inputs, run };
  };
  const { coreGroup, coreWorkspace, stateStorage, stateContainer, dnsName, privateGroup, privateWorkspace, appInsights, siteStorage, apiStorage, webPubSub, functionApp } = names;
  add("coreGroup", [coreGroup], () => resourceGroupExists(account, subscriptionId, coreGroup, tenantId));
  add("coreWorkspace", [coreGroup, coreWorkspace], resourceExists(coreGroup, "Microsoft.OperationalInsights/workspaces", coreWorkspace, "2022-10-01"));
  add("stateStorageGroup", [stateStorage], () => findStorageAccountGroup(account, subscriptionId, stateStorage, tenantId));
  add("stateContainer", [stateStorage, stateContainer], async () => {
    const group = await findStorageAccountGroup(account, subscriptionId, stateStorage, tenantId);
    return !!group && armExists(await arm(), `${storageAccountScope(subscriptionId, group, stateStorage)}/blobServices/default/containers/${stateContainer}?api-version=2023-01-01`);
  });
  add("dnsZone", [dnsName], async () => !!(await findDnsZone(account, subscriptionId, dnsName, tenantId)));
  // Before Domain.ReadWrite.All is granted this fails, which leaves it unknown rather than missing.
  add("customDomain", [dnsName], async () => !!(await getEntraDomain(account, dnsName, tenantId)));
  add("privateGroup", [privateGroup], () => resourceGroupExists(account, subscriptionId, privateGroup, tenantId));
  add("privateWorkspace", [privateGroup, privateWorkspace], resourceExists(privateGroup, "Microsoft.OperationalInsights/workspaces", privateWorkspace, "2022-10-01"));
  add("appInsights", [privateGroup, appInsights], resourceExists(privateGroup, "Microsoft.Insights/components", appInsights, "2020-02-02"));
  add("siteStorageGroup", [privateGroup, siteStorage], () => findStorageAccountGroup(account, subscriptionId, siteStorage, tenantId));
  add("apiStorageGroup", [privateGroup, apiStorage], () => findStorageAccountGroup(account, subscriptionId, apiStorage, tenantId));
  add("webPubSubGroup", [privateGroup, webPubSub], () => findWebPubSubGroup(account, subscriptionId, webPubSub, tenantId));
  add("functionAppGroup", [privateGroup, functionApp], () => findFunctionAppGroup(account, subscriptionId, functionApp, tenantId));
  return lookups;
}

// Reads the hosting resources back from Azure; each is looked up again only when its own name changes, or on Start over.
function useHostingInventory({ azureAccount, subscriptionId, tenantId }: { azureAccount: AzureAccount | null; subscriptionId: string; tenantId?: string }, names: HostingResourceNames): HostingInventory {
  const lookups = Object.entries(azureAccount && subscriptionId ? inventoryLookups(azureAccount, subscriptionId, tenantId, names) : {}) as [InventoryField, InventoryLookup][];
  const results = useQueries({
    queries: lookups.map(([field, lookup]) => ({
      queryKey: [queryRoot, "inventory", azureAccount?.homeAccountId, subscriptionId, tenantId, field, ...lookup.inputs],
      staleTime: Infinity,
      retry: false,
      // A failed look-up is unknown, not missing.
      queryFn: () => lookup.run().then((value) => ({ value }), () => ({ value: undefined })),
    })),
  });
  const values: InventoryValues = {};
  const pending = new Set<InventoryField>();
  lookups.forEach(([field], index) => {
    const result = results[index];
    if (result.isFetching || !result.data) pending.add(field);
    else Object.assign(values, { [field]: result.data.value });
  });
  return { ...values, pending };
}

// Groups by where a resource lives; status comes from this run, then Azure, then (if Azure is unknown) the saved result.
type ResourceGroupsInput = Pick<PrivateContext, "infra" | "createDomain" | "frontend" | "backend" | "dnsName" | "subscriptionId" | "tenantId" | "variables"> & {
  hosting: UseProvisioning;
  coreReady: boolean; // The core names come from the company code and domain, so they wait for those.
  inventory: HostingInventory;
  pipelineName: string | null | undefined;
  pipelineChecking: boolean;
};

function hostingResourceGroups({ hosting, infra, createDomain, frontend, backend, dnsName, subscriptionId, tenantId, coreReady, inventory, variables, pipelineName, pipelineChecking }: ResourceGroupsInput): ResourceGroupData[] {
  const variableValues = variables.values;
  const { plan, state } = hosting;
  const portal = (resourceId: string, blade?: string) => getAzureResourceUrl(tenantId, resourceId, blade);
  const taskId = (stageId: string, key: string) => plan.stages.find((stage) => stage.id === stageId)?.steps.find((step) => step.key === key)?.taskId ?? `${stageId}:${key}`;
  const settled = (stageId: string, key: string) => isSettled(state[taskId(stageId, key)]?.status);
  const output = <T,>(stageId: string, key: string) => (settled(stageId, key) ? (state[taskId(stageId, key)]?.output as T) : undefined);

  // Live answer when Azure gave one, else the saved one.
  const live = <T,>(found: T | undefined, saved: T) => (found === undefined ? saved : found);
  const checking = (field: InventoryField) => (inventory.pending.has(field) ? "Checking Azure" : undefined);

  const coreGroup = infra.resourceGroupName;
  const coreGroupExists = settled("core_infra", "rg") || live(inventory.coreGroup, infra.resultMatches || createDomain.done);
  const coreLawExists = settled("core_infra", "law") || live(inventory.coreWorkspace, coreGroupExists);
  const stateStorageGroup =
    output<{ group: string }>("core_infra", "storage")?.group ?? live(inventory.stateStorageGroup, infra.result && infra.resultMatches ? infra.result.stateResourceGroup : null);
  const stateStorageId = stateStorageGroup ? storageAccountScope(subscriptionId, stateStorageGroup, infra.storage.name) : null;
  const stateContainerExists = settled("core_infra", "container") || live(inventory.stateContainer, !!stateStorageId);
  const zoneExists = settled("create_domain", "dns") || live(inventory.dnsZone, createDomain.done);
  const domainExists = settled("create_domain", "domain") || live(inventory.customDomain, createDomain.done);
  const domainCheck = (field: InventoryField) => (createDomain.checkingStatus ? "Checking whether this domain is already set up" : checking(field));

  const privateGroup = frontend.resourceGroupName;
  const frontendResult = frontend.result && frontend.resultMatches ? frontend.result : null;
  const backendResult = backend.result && backend.resultMatches ? backend.result : null;
  const privateGroupExists = settled("private_frontend_infra", "rg") || live(inventory.privateGroup, !!frontendResult || !!backendResult);
  const privateLawExists = settled("private_frontend_infra", "law") || live(inventory.privateWorkspace, privateGroupExists);
  const siteGroup = output<{ group: string }>("private_frontend_infra", "webStorage")?.group ?? live(inventory.siteStorageGroup, frontendResult?.siteStorageGroup ?? (frontendResult ? privateGroup : null));
  const apiGroup = output<{ group: string }>("remote_terminal_infra", "storage")?.group ?? live(inventory.apiStorageGroup, backendResult?.storageGroup ?? (backendResult ? privateGroup : null));
  const wpsGroup = output<{ group: string }>("remote_terminal_infra", "wps")?.group ?? live(inventory.webPubSubGroup, backendResult?.webPubSubGroup ?? (backendResult ? privateGroup : null));
  const appGroup = output<{ group: string }>("remote_terminal_infra", "plan")?.group ?? live(inventory.functionAppGroup, backendResult?.functionAppGroup ?? (backendResult ? privateGroup : null));
  const installerClientId = output<InstallerAppOutput>("private_frontend_infra", "installerApp")?.clientId ?? frontendResult?.installerClientId ?? (variableValues.VITE_AZURE_CLIENT_ID || undefined);
  const pipelineClientId = output<{ appId: string }>("remote_terminal_infra", "pipelineApp")?.appId ?? backendResult?.pipelineClientId
    ?? (pipelineName === backend.pipelineAppName ? variableValues.WEBPUBSUB_CLIENT_ID || undefined : undefined);
  const appInsightsExists = settled("remote_terminal_infra", "appins") || live(inventory.appInsights, !!backendResult);

  return [
    {
      id: "core",
      name: coreGroup,
      href: coreReady && coreGroupExists ? portal(resourceGroupScope(subscriptionId, coreGroup)) : null,
      note: coreReady ? undefined : "Waits for the company code and domain",
      rows: coreReady
        ? [
            {
              key: "coreLaw",
              type: "Log Analytics",
              name: infra.lawName,
              taskIds: [taskId("core_infra", "law")],
              exists: coreLawExists,
              checking: checking("coreWorkspace"),
              href: coreLawExists ? portal(armResourceId(subscriptionId, coreGroup, "Microsoft.OperationalInsights/workspaces", infra.lawName)) : null,
            },
            {
              key: "stateStorage",
              type: "Storage account",
              name: infra.storage.name,
              taskIds: [taskId("core_infra", "storage")],
              exists: !!stateStorageId,
              checking: checking("stateStorageGroup"),
              href: stateStorageId && portal(stateStorageId),
              // Global to Azure, so it has to be changeable when another tenant already holds it.
              edit: infra.storage,
            },
            {
              key: "stateContainer",
              type: "State container",
              name: infra.containerName,
              taskIds: [taskId("core_infra", "container")],
              exists: stateContainerExists,
              checking: checking("stateContainer"),
              href: stateContainerExists && stateStorageId ? portal(stateStorageId, "containersList") : null,
            },
            {
              key: "dnsZone",
              type: "DNS zone",
              name: dnsName,
              taskIds: [taskId("create_domain", "dns")],
              exists: zoneExists,
              checking: domainCheck("dnsZone"),
              // The name servers stay in the deployment details.
              plainStatus: true,
              href: zoneExists ? portal(dnsZoneScope(subscriptionId, coreGroup, dnsName)) : null,
            },
          ]
        : [],
    },
    ...(privateGroup ? [{
      id: "private",
      name: privateGroup,
      href: privateGroupExists ? portal(resourceGroupScope(subscriptionId, privateGroup)) : null,
      rows: [
        {
          key: "privateLaw",
          type: "Log Analytics",
          name: frontend.lawName,
          taskIds: [taskId("private_frontend_infra", "law")],
          exists: privateLawExists,
          checking: checking("privateWorkspace"),
          href: privateLawExists ? portal(armResourceId(subscriptionId, privateGroup, "Microsoft.OperationalInsights/workspaces", frontend.lawName)) : null,
        },
        {
          key: "appInsights",
          type: "Application Insights",
          name: backend.appInsightsName,
          taskIds: [taskId("remote_terminal_infra", "appins")],
          exists: appInsightsExists,
          checking: checking("appInsights"),
          href: appInsightsExists ? portal(armResourceId(subscriptionId, privateGroup, "Microsoft.Insights/components", backend.appInsightsName)) : null,
        },
        // These names are global to Azure, so they have to be changeable when another tenant already holds one.
        {
          key: "siteStorage",
          type: "Site storage account",
          name: frontend.siteStorage.name,
          taskIds: [taskId("private_frontend_infra", "webStorage")],
          verificationTaskIds: [taskId("private_frontend_infra", "webBlob")],
          exists: !!siteGroup,
          checking: checking("siteStorageGroup"),
          configurationMismatch: frontend.siteStorageMismatch,
          href: siteGroup && portal(storageAccountScope(subscriptionId, siteGroup, frontend.siteStorage.name)),
          edit: frontend.siteStorage,
        },
        {
          key: "storage",
          type: "API storage account",
          name: backend.storage.name,
          taskIds: [taskId("remote_terminal_infra", "storage")],
          exists: !!apiGroup,
          checking: checking("apiStorageGroup"),
          href: apiGroup && portal(storageAccountScope(subscriptionId, apiGroup, backend.storage.name)),
          edit: backend.storage,
        },
        {
          key: "webPubSub",
          type: "Web PubSub",
          name: backend.webPubSub.name,
          taskIds: [taskId("remote_terminal_infra", "wps")],
          exists: !!wpsGroup,
          checking: checking("webPubSubGroup"),
          href: wpsGroup && portal(webPubSubScope(subscriptionId, wpsGroup, backend.webPubSub.name)),
          edit: backend.webPubSub,
        },
        {
          key: "functionApp",
          type: "Function App",
          name: backend.functionApp.name,
          taskIds: [taskId("remote_terminal_infra", "plan"), taskId("remote_terminal_infra", "app")],
          exists: !!appGroup,
          checking: checking("functionAppGroup"),
          href: appGroup && portal(armResourceId(subscriptionId, appGroup, "Microsoft.Web/sites", backend.functionApp.name)),
          edit: backend.functionApp,
        },
      ],
    }] : []),
    {
      id: "entra",
      name: "Microsoft Entra ID",
      rows: [
        ...(coreReady
          ? [
              {
                key: "customDomain",
                type: "Custom domain",
                name: dnsName,
                taskIds: [taskId("create_domain", "domain")],
                exists: domainExists,
                checking: domainCheck("customDomain"),
                href: domainExists ? ENTRA_CUSTOM_DOMAINS_URL : null,
              },
            ]
          : []),
        {
          key: "installerApp",
          type: "Sign-in app registration",
          name: getPrivateInstallerAppName(),
          taskIds: [taskId("private_frontend_infra", "installerApp"), taskId("private_frontend_infra", "installerSp")],
          exists: !!installerClientId,
          configurationMismatch: frontend.installerMismatch,
          href: installerClientId && getAppRegistrationUrl(installerClientId),
        },
        ...(backend.pipelineAppName ? [{
          key: "pipelineApp",
          type: "Web PubSub app registration",
          name: backend.pipelineAppName,
          taskIds: [taskId("remote_terminal_infra", "pipelineApp"), taskId("remote_terminal_infra", "pipelineSp")],
          exists: !!pipelineClientId,
          checking: pipelineChecking ? "Checking Azure" : undefined,
          href: pipelineClientId && getAppRegistrationUrl(pipelineClientId),
        }] : []),
      ],
    },
  ];
}

// An app's service principal in this tenant; id is undefined while unknown or missing.
function useServicePrincipalObjectId(azureAccount: AzureAccount | null, clientId: string, tenantId: string): { id: string | undefined; loading: boolean } {
  const query = useQuery({
    queryKey: [queryRoot, "service-principal", azureAccount?.homeAccountId, tenantId, clientId],
    enabled: !!azureAccount && !!clientId,
    staleTime: Infinity,
    retry: false,
    queryFn: ({ signal }) => getExistingSP(azureAccount!, clientId, tenantId, signal).then((servicePrincipal) => servicePrincipal?.id ?? null),
  });
  return { id: query.data ?? undefined, loading: query.isLoading };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

// The Private hosting environment card: four parts, one task graph.
export function useCoreInfraV2(appStore: AppContext): UseCoreInfraV2 {
  const queryClient = useQueryClient();
  const [forceUnlocked, setForceUnlocked] = useState(false);
  const [refreshActive, setRefreshActive] = useState(false);
  const [refreshError, setRefreshError] = useState<PrivateContext["refreshError"]>(null);
  const refreshActiveRef = useRef(false);
  const { appContext, prerequisites, actualUnmet, blockedSummary } = useCardAppContext(appStore, initialCardContext, forceUnlocked);
  const azureAccount = prerequisites?.[azureLoginCardId]?.azureAccount ?? null;
  const tenantId = prerequisites?.[azureLoginCardId]?.azureTenantId ?? "";
  const subscriptionId = prerequisites?.[subscriptionCardId]?.azureSubscription?.id ?? "";
  const spClientId = prerequisites?.[appRegistrationCardId]?.azureClientId ?? "";
  const githubRepository = prerequisites?.[repoCardId]?.githubRepository ?? null;

  // GitHub is called from the browser whichever way GitHub login 2 got its token; the backend only exchanges it.
  const githubLogin = appContext.cards[githubLoginCardId];
  const githubToken = prerequisites && githubLogin?.initialised ? githubLogin.githubToken : null;
  const githubApi = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const variables = useGithubVariablesV2({ target: githubRepository, api: githubApi });
  const variableValues = variables.values;
  const corpName = variableValues.NAME ?? "";
  const dnsName = (variableValues.DNS ?? "").toLowerCase(); // Certificates come back in lowercase.
  const privateResourceGroup = corpName ? getPrivateResourceGroupName(corpName) : "";

  const [state, dispatch] = useReducer(reducer, initialState);
  // The subscription's regions; when the list fails to load, the region is typed by hand.
  const locationsQuery = useQuery({
    queryKey: [queryRoot, "locations", azureAccount?.homeAccountId, subscriptionId, tenantId],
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
    queryKey: [queryRoot, "country", azureAccount?.homeAccountId, tenantId],
    enabled: !!azureAccount,
    staleTime: Infinity,
    retry: false,
    queryFn: () => getUsageLocation(azureAccount!, tenantId || undefined).catch((error: unknown) => {
      console.warn(`[${cardId}] couldn't read the signed-in user's country:`, error);
      return null;
    }),
  });
  const savedLocation = variableValues[LOCATION_KEY]?.trim() ?? "";
  // Run's region, then saved, then suggested.
  const location = state.runLocation ?? (savedLocation || suggestAzureLocation(countryQuery.data, locationsQuery.data));
  const locationChecking = !savedLocation && (countryQuery.isFetching || locationsQuery.isFetching);
  const suggestedLocation = savedLocation || locationChecking || variables.loading ? null : location;
  const groupRegionsQuery = useQuery({
    queryKey: [queryRoot, "group-regions", azureAccount?.homeAccountId, subscriptionId, tenantId, corpName],
    enabled: !!azureAccount && !!subscriptionId && !variables.loading,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const names = corpName ? [getCoreResourceGroupName(corpName), privateResourceGroup] : [];
      const regions = await Promise.all(names.map((name) => getResourceGroupLocation(azureAccount!, subscriptionId, name, tenantId).catch((error: unknown) => {
        console.warn(`[${cardId}] couldn't read the region of ${name}:`, error);
        return null;
      })));
      return [...new Set(regions.filter((region) => region !== null))];
    },
  });
  // Typed regions can be display names.
  const regionName = location.toLowerCase().replaceAll(" ", "");
  const otherRegions = locationChecking || variables.loading ? [] : (groupRegionsQuery.data ?? []).filter((region) => region !== regionName);

  const target = { azureAccount, subscriptionId, tenantId, location };
  const infra = useTerraformStatePart({ ...target, corpName, spClientId, variableValues });
  const createDomain = useDomainPart({ ...target, corpName, dnsName });
  const frontend = useFrontendPart({ ...target, corpName, resourceGroupName: privateResourceGroup, variableValues });
  const backend = useBackendPart({
    ...target,
    corpName,
    resourceGroupName: privateResourceGroup,
    variableValues,
    siteStorageAccountName: frontend.siteStorage.name,
    siteStorageTaskId: `${frontend.provisioning.id}:webStorage`,
    // TODO: Decide whether the custom domain should be allowed, or remove these hardcoded fallback origins.
    allowedOrigins: [...new Set([
      window.location.origin, //TODO: This should be removed for production since it will allow public Zeninstaller to connect to the backend if the private network is not enabled.
      ...(dnsName ? [`https://www.${dnsName.toLowerCase()}`, `https://${dnsName.toLowerCase()}`] : []),
      ...(frontend.siteBaseUrl ? [new URL(frontend.siteBaseUrl).origin] : []),
    ])],
    githubAccount: githubRepository?.account ?? null,
    githubRepo: githubRepository?.repository.name ?? "",
    githubRepoId: typeof githubRepository?.repository.id === "number" ? githubRepository.repository.id : null,
    githubEnvName: githubRepository?.environment.name ?? null,
  });
  const parts = [infra, createDomain, frontend, backend];
  const creationRequirements = useMemo(() => coreInfraAccess(
    corpName && dnsName ? { resourceGroup: infra.resourceGroupName, workspace: infra.lawName, storageAccount: infra.storage.name, dnsZone: dnsName } : null,
    corpName ? {
      resourceGroup: frontend.resourceGroupName, workspace: frontend.lawName, siteStorage: frontend.siteStorage.name, apiStorage: backend.storage.name,
      appInsights: backend.appInsightsName, webPubSub: backend.webPubSub.name, functionApp: backend.functionApp.name, servicePlan: backend.planName,
    } : null
  ), [corpName, dnsName, infra.resourceGroupName, infra.lawName, infra.storage.name, frontend.resourceGroupName, frontend.lawName,
    frontend.siteStorage.name, backend.storage.name, backend.appInsightsName, backend.webPubSub.name, backend.functionApp.name, backend.planName]);
  const creationAccess = useCardResourceAccessV2({ azureAccount, subscriptionId, tenantId }, creationRequirements);
  const onTaskError = onForbidden(creationAccess.reportFailure);
  // Shared groups and workspaces are one task each, so they are created once.
  const provisioning = useProvisioning(parts.map((part) => ({ ...part.provisioning, onTaskError })));
  const tasks = [...provisioning.plan.tasks.values()];
  const allSettled = provisioning.started && tasks.every((task) => isSettled(provisioning.state[task.id]?.status));

  const githubActionsPrincipal = useServicePrincipalObjectId(azureAccount, spClientId, tenantId);
  const pipelinePrincipal = useServicePrincipalObjectId(azureAccount, variableValues.WEBPUBSUB_CLIENT_ID ?? "", tenantId);
  const pipelineNameQuery = useQuery({
    queryKey: [queryRoot, "pipeline-name", azureAccount?.homeAccountId, tenantId, variableValues.WEBPUBSUB_CLIENT_ID],
    enabled: !!azureAccount && !!corpName && !!variableValues.WEBPUBSUB_CLIENT_ID,
    staleTime: Infinity,
    retry: false,
    queryFn: ({ signal }) => getAppNameByAppId(azureAccount!, variableValues.WEBPUBSUB_CLIENT_ID, tenantId, signal),
  });
  useEffect(() => {
    if (pipelineNameQuery.error) console.error(`[${cardId}] couldn't read the pipeline app registration:`, pipelineNameQuery.error);
  }, [pipelineNameQuery.error]);
  const githubActions = githubActionsPrincipal.id;
  const pipeline = pipelinePrincipal.id;
  // The Function App's identity, or undefined while the app isn't there.
  const functionAppName = backend.functionApp.name;
  const functionAppQuery = useQuery({
    queryKey: [queryRoot, "function-app-principal", azureAccount?.homeAccountId, subscriptionId, tenantId, functionAppName],
    enabled: !!azureAccount && !!subscriptionId && !!functionAppName,
    staleTime: Infinity,
    retry: false,
    queryFn: () => getFunctionAppPrincipalId(azureAccount!, subscriptionId, functionAppName, tenantId).catch(() => null),
  });
  const functionAppIdentity = functionAppQuery.data ?? undefined;
  const principals = githubActions && pipeline && functionAppIdentity ? { githubActions, pipeline, functionApp: functionAppIdentity } : null;
  const coreReady = !!azureAccount && !!corpName && !!dnsName;
  const inventory = useHostingInventory({ azureAccount, subscriptionId, tenantId }, {
    coreGroup: coreReady ? infra.resourceGroupName : "",
    coreWorkspace: coreReady ? infra.lawName : "",
    stateStorage: coreReady ? infra.storage.name : "",
    stateContainer: infra.containerName,
    dnsName: coreReady && isDomainName(dnsName) ? dnsName : "",
    privateGroup: frontend.resourceGroupName,
    privateWorkspace: frontend.lawName,
    appInsights: backend.appInsightsName,
    siteStorage: frontend.siteStorage.name,
    apiStorage: backend.storage.name,
    webPubSub: backend.webPubSub.name,
    functionApp: functionAppName,
  });
  const groups = hostingResourceGroups({
    hosting: provisioning, infra, createDomain, frontend, backend, dnsName, subscriptionId, tenantId, coreReady, inventory, variables,
    pipelineName: pipelineNameQuery.data, pipelineChecking: pipelineNameQuery.isFetching,
  });
  const rows = groups.flatMap((group) => group.rows);
  // Complete only once every resource is confirmed: made by this run, or found in Azure.
  const resourcesChecking = rows.some((row) => !!row.checking);
  const resourcesConfirmed = !resourcesChecking && rows.every((row) => row.exists);

  const missing: string[] = [];
  if (!corpName) missing.push(getVariableDisplayName("NAME"));
  if (!dnsName) missing.push(getVariableDisplayName("DNS"));
  else if (!isDomainName(dnsName)) missing.push(`a valid ${getVariableDisplayName("DNS")}`);
  if (suggestedLocation) missing.push(getVariableDisplayName(LOCATION_KEY));
  if (backend.runProblem?.id === "github") missing.push("GitHub repository and environment");


  const partsDone = parts.every((part) => part.done);
  // The roles a saved setup granted, checked only once GitHub holds its settings and Azure holds every resource: before that
  // there is nothing to hold a role. Updates from a run are checked individually on their tasks.
  // No subscription keeps it idle, so a missing object id never falls back to the signed-in user.
  const savedSetupConfirmed = partsDone && resourcesConfirmed && !provisioning.started;
  const grantedAccess = useCardResourceAccessV2({ azureAccount, subscriptionId: principals && savedSetupConfirmed ? subscriptionId : "", tenantId }, coreInfraGrants(
    { resourceGroup: infra.resourceGroupName, storageAccount: infra.storage.name },
    { resourceGroup: frontend.resourceGroupName, apiStorage: backend.storage.name, appInsights: backend.appInsightsName, webPubSub: backend.webPubSub.name },
    principals ?? { githubActions: "", pipeline: "", functionApp: "" }
  ));
  const grantsStatus = grantedAccess.status; // Post-update checks live on tasks; saved-setup checks retain their actual result.
  const principalsLoading = githubActionsPrincipal.loading || pipelinePrincipal.loading || functionAppQuery.isLoading;
  // The roles are checked once the identities they are granted to are found.
  const grantsPending = grantsStatus === "checking" || (savedSetupConfirmed && principalsLoading);
  // A confirmed setup whose apps or Function App identity aren't there: the roles they hold can't be there either.
  const identitiesMissing = savedSetupConfirmed && !principals && !principalsLoading;
  const names = [infra.storage, frontend.siteStorage, backend.storage, backend.webPubSub, backend.functionApp];
  const nameChecking = names.some((name) => name.checking);
  const takenName = names.find((name) => name.taken)?.name;
  const nameProblem = backend.runProblem?.id === "name" ? backend.runProblem.detail ?? null
    : takenName ? `"${takenName}" is taken somewhere in Azure — choose a different one` : null;
  const prerequisitesMet = !!prerequisites;
  // GitHub already holds what a run saves: this is a setup to verify, not one to create.
  const savedSetup = infra.done && backend.done && !!variableValues.VITE_AZURE_CLIENT_ID;
  const status = deriveStatus(state, {
    prerequisitesMet,
    blockedSummary,
    runningTask: provisioning.running ? tasks.find((task) => ["running", "retrying"].includes(provisioning.state[task.id]?.status))?.label ?? "" : null,
    waitingTask: tasks.find((task) => provisioning.state[task.id]?.status === "action_required")?.label ?? null,
    failedTask: tasks.find((task) => provisioning.state[task.id]?.status === "failed")?.label ?? null,
    configured: !!AZURE_CLIENT_ID,
    accessStatus: creationAccess.status,
    registeringProviders: creationAccess.registeringProviders,
    variablesLoading: variables.loading,
    rolesError: partsDone && (grantsStatus === "error" || (!allSettled && pipelineNameQuery.isError)),
    verificationError: frontend.installerCheckError || frontend.siteUrlError || frontend.siteStorageCheckError,
    verificationPending: !frontend.done,
    missingSettings: missing,
    nameProblem,
    nameChecking,
    locationChecking,
    setupMissing: frontend.installerMismatch || frontend.siteStorageMismatch || grantsStatus === "warning" || identitiesMissing || (partsDone && !resourcesChecking && !resourcesConfirmed),
    runFinished: allSettled,
    manualVerification: (allSettled && (frontend.siteStorageMismatch || frontend.siteStorageCheckError))
      || tasks.some((task) => provisioning.state[task.id]?.verification === "manual" || (provisioning.rechecking && provisioning.state[task.id]?.verification === "checking")),
    resultsSaved: infra.done && backend.done && !!variableValues.VITE_AZURE_CLIENT_ID,
    verifying: (savedSetup || allSettled) && (createDomain.checkingStatus || frontend.checking || (!allSettled && (resourcesChecking || grantsPending)) || (allSettled && !frontend.done && !frontend.installerMismatch && !frontend.siteStorageMismatch)),
    done: allSettled || (partsDone && grantsStatus === "ready" && resourcesConfirmed),
  });
  const { lifecycle, buttonMessage, buttonBusy, runLabel, firstCheckDone } = status;
  const baseCardContext = { ...getBaseCardContext(status, actualUnmet), forceUnlocked, setForceUnlocked };
  useEffect(() => {
    // Blocked forgets the first checks, so the card checks again once its prerequisites are complete.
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
  // A failed run can be continued and complete re-runs, so those can run too; the settings and names still have to be settled.
  const runAllowed = canLifecycleTransition(lifecycle, "running") && missing.length === 0 && !nameProblem && !nameChecking
    && !locationChecking && !state.editingName && !provisioning.rechecking && !refreshActive && creationAccess.status === "ready";

  // A failed run continues only unfinished updates; an explicit Re-run repeats the idempotent updates and their checks.
  const run = async () => {
    if (!runAllowed) return;
    dispatch({ type: "run-started", location });
    const correlationId = crypto.randomUUID().replaceAll("-", "");
    await provisioning.run(!provisioning.started || allSettled, correlationId);
  };
  const refresh = async () => {
    if (refreshActiveRef.current || provisioning.running || provisioning.rechecking || !variables.target) return;
    const correlationId = crypto.randomUUID().replaceAll("-", "");
    refreshActiveRef.current = true;
    setRefreshActive(true);
    setRefreshError(null);
    try {
      await variables.onRefresh();
      creationAccess.retry(correlationId);
      grantedAccess.retry(correlationId);
      const results = await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: [queryRoot] }, { throwOnError: true }),
        provisioning.recheck(correlationId, true),
      ]);
      const failed = results.find((result) => result.status === "rejected");
      if (failed?.status === "rejected") throw failed.reason;
      const target = variables.target;
      const variableError = queryClient.getQueryState([
        ...githubVariablesQueryRoot, target.account.id, target.repository.name, target.environment.name,
      ])?.error;
      if (variableError) throw variableError;
    } catch (error) {
      console.error(`[${cardId}] Refresh failed`, { correlationId, errorType: error instanceof Error ? error.name : typeof error });
      setRefreshError({ kind: "refresh_failed" });
    } finally {
      refreshActiveRef.current = false;
      setRefreshActive(false);
    }
  };
  // The backend saves nothing of its own, so it has nothing to forget. Azure is asked again what the last run left behind.
  const reset = () => {
    dispatch({ type: "run-reset" });
    provisioning.reset();
    [infra, createDomain, frontend].forEach((part) => part.reset());
    void queryClient.invalidateQueries({ queryKey: [queryRoot, "inventory"] });
    void queryClient.invalidateQueries({ queryKey: [queryRoot, "group-regions"] });
    void queryClient.invalidateQueries({ queryKey: [queryRoot, "pipeline-name"] });
    void queryClient.invalidateQueries({ queryKey: [queryRoot, "installer-redirects"] });
  };

  const apiUrl = actualUnmet.length === 0 && !variables.loading && !variables.error
    ? (backend.resultMatches ? backend.result?.apiUrl : variableValues.VITE_API_URL)?.trim() || undefined
    : undefined;

  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
      permissions: { status: "partial", azure: { tokenScopes: USER_READ_SCOPES, resourceAccess: creationRequirements } },
      corpName: corpName || null,
      dnsName: dnsName || null,
      location: location || null,
      siteBaseUrl: frontend.siteBaseUrl,
      siteStorageAccount: frontend.siteBaseUrl ? frontend.siteStorage.name : undefined,
      apiUrl,
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, lifecycle, corpName, dnsName, location, creationRequirements, frontend.siteBaseUrl, frontend.siteStorage.name, apiUrl]);

  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      azureAccount,
      subscriptionId,
      tenantId,
      corpName,
      dnsName,
      infra,
      createDomain,
      frontend,
      backend,
      creationAccess,
      grantedAccess,
      location,
      suggestedLocation,
      otherRegions,
      editingName: state.editingName,
      setEditingName: (rowKey) => dispatch({ type: "name-editing-changed", rowKey }),
      locations: locationsQuery.data ?? [],
      locationsLoading: locationsQuery.isLoading,
      locationsError: locationsQuery.isError,
      provisioning,
      groups,
      missing,
      nameProblem,
      runAllowed,
      buttonMessage,
      buttonBusy,
      runLabel,
      // Saving by hand afterwards still completes the card: that only needs GitHub to hold the results.
      reportAutoSave: (result) => {
        if (result === "error") dispatch({ type: "auto-save-failed" });
      },
      run,
      reset,
      refresh,
      refreshing: refreshActive || variables.refreshing || provisioning.rechecking || creationAccess.status === "checking" || grantedAccess.status === "checking",
      refreshError,
      variables,
    },
  };
}
