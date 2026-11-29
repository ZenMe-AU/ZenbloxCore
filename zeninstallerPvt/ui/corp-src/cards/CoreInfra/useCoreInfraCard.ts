/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useRef, useState } from "react";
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
} from "../../api/azureArm";
import { getEntraDomain } from "../../api/azureGraph";
import { getToken } from "../../auth/msal";
import { useProvisioning, type UseProvisioning } from "../../hooks/util/useProvisioning";
import { isSettled } from "../../logic/provisioning";
import { DEFAULT_AZURE_LOCATION, getPrivateInstallerAppName } from "../../logic/naming";
import { ARM_SCOPES, AZURE_CLIENT_ID } from "../../config/azureConfig";
import { getVariableDisplayName, isDomainName } from "../../logic/variables";
import { ENTRA_CUSTOM_DOMAINS_URL, getAppRegistrationUrl, getAzureResourceUrl } from "../../logic/consoleUrls";
import type { ResourceGroupData } from "../../components/ResourceProvisioning";
import { useCardResourceAccess, type CardResourceAccess } from "../../hooks/util/useAzureCardAccess";
import { useServicePrincipalId } from "../../hooks/util/useAzurePermissions";
import { coreInfraAccess, coreInfraGrants } from "./config";
import { onForbidden, type ResourceName } from "./provisioningParts";
import { useTerraformStatePart, type UseTerraformStatePart } from "./useTerraformStatePart";
import { useDomainPart, type UseDomainPart } from "./useDomainPart";
import { useFrontendPart, type UseFrontendPart } from "./useFrontendPart";
import { useBackendPart, type UseBackendPart } from "./useBackendPart";
import type { Account, AzureAccount, AzureSpTarget, AzureTarget, CardHook, CardRequirements, CardStatus } from "../../types";

type FaceInput = {
  parts: readonly { done: boolean }[];
  access: Pick<CardResourceAccess, "status">;
  grants: Pick<CardResourceAccess, "status">; // The roles the run grants; ready means the setup is complete.
  names?: readonly Pick<ResourceName, "checking">[]; // The editable names, which are checked against Azure.
  setup?: { checking: boolean; missing: boolean }; // Whether Azure holds every resource and identity a saved setup made.
  configured: boolean; // This app's Azure registration, the signed-in account and a subscription are all there.
  corpName: string;
  hosting?: Pick<UseProvisioning, "plan" | "state" | "running">;
};

export const coreInfraAppContextId = "core_infra" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [coreInfraAppContextId]: Record<never, never>;
  }
}

// The card's face over its four parts; while the card runs, the run speaks first.
export function hostingEnvironmentFace({ parts, access, grants, names = [], setup = { checking: false, missing: false }, configured, corpName, hosting }: FaceInput): Pick<CardHook, "done" | "status" | "summary"> {
  const partsDone = parts.every((part) => part.done);
  // Complete only once Azure holds every resource too, not just once GitHub holds the settings.
  const done = partsDone && grants.status === "ready" && !setup.checking && !setup.missing;
  // The card runs the parts as one graph, so its run speaks first: what runs now, then what waits on the user.
  if (hosting) {
    const tasks = [...hosting.plan.tasks.values()];
    const runningTask = hosting.running ? tasks.find((task) => ["running", "retrying"].includes(hosting.state[task.id]?.status)) : undefined;
    if (hosting.running) return { done, status: "loading", summary: runningTask?.label ?? "Setting up the hosting environment" };
    const waiting = tasks.find((task) => hosting.state[task.id]?.status === "action_required");
    if (waiting) return { done, status: "error", summary: `Action required: ${waiting.label}` };
    const failed = tasks.find((task) => hosting.state[task.id]?.status === "failed");
    if (failed) return { done, status: "error", summary: `Failed: ${failed.label}` };
  }
  // Then what stops a run: setup, a check in flight, missing access, a missing company code.
  const face = (status: CardStatus, summary: string) => ({ done, status, summary });
  if (!configured) return face("error", "Unavailable");
  if (access.status === "checking") return face("loading", "Checking Azure resource access");
  if (names.some((name) => name.checking)) return face("loading", "Checking a resource name");
  if (access.status === "error") return face("error", "Insufficient permissions to continue");
  if (!corpName) return face("warning", `${getVariableDisplayName("NAME")} not set`);
  if (partsDone && setup.checking) return face("loading", "Checking the saved setup");
  if (partsDone && grants.status === "checking") return face("loading", "Checking the roles the setup granted");
  if (setup.missing) return face("warning", "Some of the setup is missing — re-run");
  return done ? face("complete", "Hosting environment ready") : face("warning", "Set up the private hosting environment");
}

type LoadedLocations = { account: AzureAccount; subscriptionId: string; tenantId?: string; locations: AzureLocation[]; error: string | null };

// The subscription's regions; when the list fails to load, the region is typed by hand.
export function useAzureLocations({ azureAccount, subscriptionId, tenantId }: AzureTarget) {
  const [loaded, setLoaded] = useState<LoadedLocations | null>(null);
  useEffect(() => {
    if (!azureAccount || !subscriptionId) return;
    let cancelled = false;
    const settle = (locations: AzureLocation[], error: string | null) => {
      if (!cancelled) setLoaded({ account: azureAccount, subscriptionId, tenantId, locations, error });
    };
    listLocations(azureAccount, subscriptionId, tenantId).then(
      (locations) => settle(locations, null),
      (err) => settle([], err instanceof Error ? err.message : "Failed to load Azure regions")
    );
    return () => {
      cancelled = true;
    };
  }, [azureAccount, subscriptionId, tenantId]);
  const current = loaded && loaded.account === azureAccount && loaded.subscriptionId === subscriptionId && loaded.tenantId === tenantId ? loaded : null;
  return { locations: current?.locations ?? [], locationsLoading: !!azureAccount && !!subscriptionId && !current, locationsError: current?.error ?? null };
}

export interface UseCoreInfraCardParams extends AzureSpTarget {
  corpName: string;
  dnsName: string;
  variableValues: Record<string, string>;
  appOrigin: string; // This app's origin, which the site and the relay must allow.
  githubAccount: Account | null;
  githubRepo: string;
  githubRepoId: number | null;
  githubEnvName: string | null;
}

export interface UseCoreInfraCard extends CardHook {
  readonly cardId: "core_infra";
  cardRequirements: CardRequirements;
  cardDependencyLabel: string;
  infra: UseTerraformStatePart;
  createDomain: UseDomainPart;
  frontend: UseFrontendPart;
  backend: UseBackendPart;
  creationAccess: CardResourceAccess; // One check for everything the four parts create.
  grantedAccess: CardResourceAccess; // The roles a run grants, checked only for a saved setup whose resources Azure all holds.
  location: string; // One region for every part.
  setLocation: (location: string) => void;
  locations: AzureLocation[];
  locationsLoading: boolean;
  locationsError: string | null;
  provisioning: UseProvisioning; // All four parts as one task graph.
  groups: ResourceGroupData[]; // Every resource the card makes, by where it lives, and whether Azure holds it.
  setupMissing: boolean; // A saved setup Azure doesn't fully hold, so a run recreates it.
  nameProblem: string | null;
  run: () => Promise<void>;
  reset: () => void;
}

type ResourceGroupsProps = Pick<UseCoreInfraCard, "infra" | "createDomain" | "frontend" | "backend"> & {
  dnsName: string;
  subscriptionId: string;
  tenantId: string;
  hosting: UseProvisioning;
  coreReady: boolean; // The core names come from the company code and domain, so they wait for those.
  inventory: HostingInventory; // What Azure holds now; wins over this browser's saved results once known.
  variableValues: Record<string, string>; // The app registrations' client ids are saved in the GitHub environment.
};

// Groups by where a resource lives; status comes from this run, then Azure, then (if Azure is unknown) the saved result.
export function hostingResourceGroups({ hosting, infra, createDomain, frontend, backend, dnsName, subscriptionId, tenantId, coreReady, inventory, variableValues }: ResourceGroupsProps): ResourceGroupData[] {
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
  const installerClientId = output<string>("private_frontend_infra", "installerApp") ?? frontendResult?.installerClientId ?? (variableValues.VITE_AZURE_CLIENT_ID || undefined);
  const pipelineClientId = output<{ appId: string }>("remote_terminal_infra", "pipelineApp")?.appId ?? backendResult?.pipelineClientId ?? (variableValues.WEBPUBSUB_CLIENT_ID || undefined);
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
    {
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
          exists: !!siteGroup,
          checking: checking("siteStorageGroup"),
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
    },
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
          href: installerClientId && getAppRegistrationUrl(installerClientId),
        },
        {
          key: "pipelineApp",
          type: "Web PubSub app registration",
          name: backend.pipelineAppName,
          taskIds: [taskId("remote_terminal_infra", "pipelineApp"), taskId("remote_terminal_infra", "pipelineSp")],
          exists: !!pipelineClientId,
          href: pipelineClientId && getAppRegistrationUrl(pipelineClientId),
        },
      ],
    },
  ];
}

// The Function App's identity; id is undefined while unknown or missing.
function useFunctionAppPrincipalId({ azureAccount, subscriptionId, tenantId }: AzureTarget, name: string): { id: string | undefined; loading: boolean } {
  const key = `${azureAccount?.homeAccountId}|${subscriptionId}|${tenantId}|${name}`;
  const [found, setFound] = useState<{ key: string; id: string | null }>();
  useEffect(() => {
    if (!azureAccount || !subscriptionId || !name) return;
    let cancelled = false;
    const settle = (id: string | null) => {
      if (!cancelled) setFound({ key, id });
    };
    getFunctionAppPrincipalId(azureAccount, subscriptionId, name, tenantId).then(settle, () => settle(null));
    return () => {
      cancelled = true;
    };
  }, [azureAccount, subscriptionId, tenantId, name, key]);
  const current = found?.key === key ? found : undefined;
  return { id: current?.id ?? undefined, loading: !!azureAccount && !!subscriptionId && !!name && !current };
}

// The Private hosting environment card: four parts, one task graph, one card for App and the cards that need it.
export function useCoreInfraCard({ azureAccount, subscriptionId, tenantId, corpName, dnsName, spClientId, variableValues, appOrigin, ...github }: UseCoreInfraCardParams): UseCoreInfraCard {
  const [location, setLocation] = useState(DEFAULT_AZURE_LOCATION);
  const regions = useAzureLocations({ azureAccount, subscriptionId, tenantId });
  const target = { azureAccount, subscriptionId, tenantId, location };
  const infra = useTerraformStatePart({ ...target, corpName, spClientId, variableValues });
  const createDomain = useDomainPart({ ...target, corpName, dnsName });
  const frontend = useFrontendPart({ ...target, variableValues, allowedOrigins: [appOrigin] });
  const backend = useBackendPart({
    ...target,
    ...github,
    variableValues,
    allowedOrigins: [appOrigin, ...(dnsName ? [`https://www.${dnsName}`, `https://${dnsName}`] : [])],
  });
  const parts = [infra, createDomain, frontend, backend];
  const creationAccess = useCardResourceAccess({ azureAccount, subscriptionId, tenantId }, coreInfraAccess(
    corpName && dnsName ? { resourceGroup: infra.resourceGroupName, workspace: infra.lawName, storageAccount: infra.storage.name, dnsZone: dnsName } : null,
    {
      resourceGroup: frontend.resourceGroupName, workspace: frontend.lawName, siteStorage: frontend.siteStorage.name, apiStorage: backend.storage.name,
      appInsights: backend.appInsightsName, webPubSub: backend.webPubSub.name, functionApp: backend.functionApp.name, servicePlan: backend.planName,
    }
  ));
  const onTaskError = onForbidden(creationAccess.reportFailure);
  // Shared groups and workspaces are one task each, so they are created once.
  const provisioning = useProvisioning(parts.map((part) => ({ ...part.provisioning, onTaskError })));
  const allSettled = provisioning.started && [...provisioning.plan.tasks.keys()].every((id) => isSettled(provisioning.state[id]?.status));

  const githubActionsPrincipal = useServicePrincipalId(azureAccount, spClientId, tenantId);
  const pipelinePrincipal = useServicePrincipalId(azureAccount, variableValues.WEBPUBSUB_CLIENT_ID ?? "", tenantId);
  const functionAppPrincipal = useFunctionAppPrincipalId({ azureAccount, subscriptionId, tenantId }, backend.functionApp.name);
  const { id: githubActions } = githubActionsPrincipal;
  const { id: pipeline } = pipelinePrincipal;
  const { id: functionAppIdentity } = functionAppPrincipal;
  const principals = githubActions && pipeline && functionAppIdentity ? { githubActions, pipeline, functionApp: functionAppIdentity } : null;
  // An answer (found or not) ends the wait; a client id that isn't set has nothing to wait for.
  const principalsLoading = (!!spClientId && !githubActionsPrincipal.id && !githubActionsPrincipal.error)
    || (!!variableValues.WEBPUBSUB_CLIENT_ID && !pipelinePrincipal.id && !pipelinePrincipal.error)
    || functionAppPrincipal.loading;

  // Bumped by Start over, so Azure is asked again what the last run left behind.
  const [lookupRound, setLookupRound] = useState(0);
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
    functionApp: backend.functionApp.name,
  }, lookupRound);
  const groups = hostingResourceGroups({ hosting: provisioning, infra, createDomain, frontend, backend, dnsName, subscriptionId, tenantId, coreReady, inventory, variableValues });
  const rows = groups.flatMap((group) => group.rows);
  // Complete only once every resource is confirmed: made by this run, or found in Azure.
  const resourcesChecking = rows.some((row) => !!row.checking);
  const resourcesConfirmed = !resourcesChecking && rows.every((row) => row.exists);
  const partsDone = parts.every((part) => part.done);

  // The roles a saved setup granted, checked only once GitHub holds its settings and Azure holds every resource: before that
  // there is nothing to hold a role (e.g. a new company code whose group isn't there yet). A run here counts as complete,
  // since new roles can take minutes to show. No subscription keeps it idle, so a missing object id never falls back to the signed-in user.
  const savedSetupConfirmed = partsDone && resourcesConfirmed && !provisioning.started;
  const grantedAccess = useCardResourceAccess({ azureAccount, subscriptionId: principals && savedSetupConfirmed ? subscriptionId : "", tenantId }, coreInfraGrants(
    { resourceGroup: infra.resourceGroupName, storageAccount: infra.storage.name },
    { resourceGroup: frontend.resourceGroupName, siteStorage: frontend.siteStorage.name, apiStorage: backend.storage.name, appInsights: backend.appInsightsName, webPubSub: backend.webPubSub.name },
    principals ?? { githubActions: "", pipeline: "", functionApp: "" }
  ));

  // Consent is part of each part's access check, so the run starts straight away; after a failure it continues the same run, once settled it verifies all again.
  const run = async () => {
    if (!azureAccount) return;
    await provisioning.run(!provisioning.started || allSettled);
  };
  // The backend saves nothing of its own, so it has nothing to forget. Azure is asked again what the last run left behind.
  const reset = () => {
    provisioning.reset();
    [infra, createDomain, frontend].forEach((part) => part.reset());
    setLookupRound((round) => round + 1);
  };
  const grants = allSettled ? { status: "ready" as const } : grantedAccess; // A run that finished here grants them.
  // A confirmed setup whose apps or Function App identity aren't there: the roles they hold can't be there either.
  const identitiesMissing = savedSetupConfirmed && !principals && !principalsLoading;
  const setupMissing = !allSettled && (grants.status === "warning" || identitiesMissing || (partsDone && !resourcesChecking && !resourcesConfirmed));
  const names = [infra.storage, frontend.siteStorage, backend.storage, backend.webPubSub, backend.functionApp];
  const takenName = names.find((name) => name.taken)?.name;
  const nameProblem = backend.runProblem?.id === "name" ? backend.runProblem.detail ?? null
    : takenName ? `"${takenName}" is taken somewhere in Azure — choose a different one` : null;

  return {
    cardId: "core_infra" as const,
    ...hostingEnvironmentFace({
      parts,
      access: creationAccess,
      // The roles are checked once the identities they are granted to are found.
      grants: savedSetupConfirmed && principalsLoading && !allSettled ? { status: "checking" } : grants,
      names,
      setup: { checking: !allSettled && partsDone && (resourcesChecking || frontend.checking || createDomain.checkingStatus), missing: setupMissing },
      configured: !!AZURE_CLIENT_ID && !!azureAccount && !!subscriptionId,
      corpName,
      hosting: provisioning,
    }),
    cardRequirements: ["azure_login", "repo", "azure_subscription", "azure_app_registration"],
    cardDependencyLabel: "Set up the private hosting environment",
    infra,
    createDomain,
    frontend,
    backend,
    creationAccess,
    grantedAccess,
    location,
    setLocation,
    ...regions,
    provisioning,
    groups,
    setupMissing,
    nameProblem,
    run,
    reset,
  };
}

// The names the hosting card lists; an empty name is not looked up (e.g. the core names before the company code is set).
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
export type InventoryField = keyof InventoryValues;

// What Azure holds now. undefined is unknown (not looked up yet, or the lookup failed); a group of null means not found.
export type HostingInventory = InventoryValues & { pending: ReadonlySet<InventoryField> };

type InventoryLookup = { key: string; run: () => Promise<unknown> };

// One look-up per resource, keyed by the names it reads, so changing one name looks up only what uses it.
function inventoryLookups(account: AzureAccount, subscriptionId: string, tenantId: string | undefined, names: HostingResourceNames, scope: string): Partial<Record<InventoryField, InventoryLookup>> {
  const arm = async () => getToken(account, ARM_SCOPES, tenantId);
  const resourceExists = (resourceGroup: string, type: string, name: string, apiVersion: string) => async () =>
    armExists(await arm(), `${armResourceId(subscriptionId, resourceGroup, type, name)}?api-version=${apiVersion}`);
  const lookups: Partial<Record<InventoryField, InventoryLookup>> = {};
  const add = (field: InventoryField, inputs: string[], run: () => Promise<unknown>) => {
    if (inputs.every(Boolean)) lookups[field] = { key: [scope, field, ...inputs].join("|"), run };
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
  add("siteStorageGroup", [siteStorage], () => findStorageAccountGroup(account, subscriptionId, siteStorage, tenantId));
  add("apiStorageGroup", [apiStorage], () => findStorageAccountGroup(account, subscriptionId, apiStorage, tenantId));
  add("webPubSubGroup", [webPubSub], () => findWebPubSubGroup(account, subscriptionId, webPubSub, tenantId));
  add("functionAppGroup", [functionApp], () => findFunctionAppGroup(account, subscriptionId, functionApp, tenantId));
  return lookups;
}

// Reads the hosting resources back from Azure; each is looked up again only when its own name or `refresh` changes.
export function useHostingInventory(target: { azureAccount: AzureAccount | null; subscriptionId: string; tenantId?: string }, names: HostingResourceNames, refresh: number): HostingInventory {
  const { azureAccount, subscriptionId, tenantId } = target;
  const [found, setFound] = useState<Record<string, { value: unknown }>>({});
  const asked = useRef(new Set<string>());
  const lookups = azureAccount && subscriptionId ? inventoryLookups(azureAccount, subscriptionId, tenantId, names, `${subscriptionId}|${tenantId}|${String(refresh)}`) : {};
  const keys = Object.values(lookups).map((lookup) => lookup.key).join("\n");

  useEffect(() => {
    if (!azureAccount || !subscriptionId) return;
    const current = inventoryLookups(azureAccount, subscriptionId, tenantId, names, `${subscriptionId}|${tenantId}|${String(refresh)}`);
    for (const lookup of Object.values(current)) {
      if (asked.current.has(lookup.key)) continue;
      asked.current.add(lookup.key);
      void lookup.run().then(
        (value) => setFound((previous) => ({ ...previous, [lookup.key]: { value } })),
        () => setFound((previous) => ({ ...previous, [lookup.key]: { value: undefined } }))
      );
    }
    // keys stands for names and refresh: it changes exactly when some look-up does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [azureAccount, subscriptionId, tenantId, keys]);

  const values: InventoryValues = {};
  const pending = new Set<InventoryField>();
  for (const [field, lookup] of Object.entries(lookups) as [InventoryField, InventoryLookup][]) {
    if (lookup.key in found) Object.assign(values, { [field]: found[lookup.key].value });
    else pending.add(field);
  }
  return { ...values, pending };
}
