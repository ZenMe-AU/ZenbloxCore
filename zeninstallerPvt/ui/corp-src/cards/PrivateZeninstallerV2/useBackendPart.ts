/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useReducer } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchDeployedBackend, type DeployedBackend } from "../../api/azureArm";
import { getDeployCardPresentation } from "../../logic/buildStatus";
import { BACKEND_BUILD_WORKFLOW } from "./config";
import { backendSteps, deployBackend, functionAppGroup, runDeploy, syncConfiguration, useLiveReadFailure, type Part, type PartTarget } from "./deploy";
import { canPartTransition, cardId, initialPartState, partReducer, type PartError } from "./stateMachine";
import { useLatestBuild, type Build } from "./useLatestBuild";

type BackendBuild = Build & { artifactUrl?: string };
export type BackendPart = Part<BackendBuild, DeployedBackend> & { deployedUnavailable: boolean };

// Publishes the corp backend to the terminal relay's Function App: the workflow builds a package, the card pushes it to Kudu itself.
export function useBackendPart({ azureAccount, subscriptionId, tenantId, api, repository, access, resourceGroup }: PartTarget, appName: string): BackendPart {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(partReducer, initialPartState);
  const builds = useLatestBuild<BackendBuild>({ api, repository, dir: "backend", workflow: BACKEND_BUILD_WORKFLOW, partName: "backend", dispatch });
  const deployedKey = [cardId, "deployed-backend", azureAccount?.homeAccountId, subscriptionId, tenantId, appName, resourceGroup];
  const deployedQuery = useQuery({
    queryKey: deployedKey,
    enabled: !!azureAccount && !!subscriptionId && !!appName && !!resourceGroup,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => fetchDeployedBackend(azureAccount!, subscriptionId, await functionAppGroup(azureAccount!, subscriptionId, appName, tenantId, resourceGroup), appName, tenantId),
  });
  const liveError = useLiveReadFailure(deployedQuery.error, access);
  const { latest } = builds;
  const deployed = deployedQuery.data ?? null;

  const ready = !!azureAccount && !!api && !!repository;
  const done = !!deployed && !!latest && deployed.version === latest.version;
  const updateAvailable = !!latest && !done;
  const loadingDeployed = deployedQuery.isLoading;
  syncConfiguration(state, dispatch, false); // No build settings to wait for.
  const building = state.lifecycle === "building";
  const deploying = state.lifecycle === "deploying";
  const canBuild = ready && !builds.loading && canPartTransition(state, "build-started");
  const canDeploy = ready && updateAvailable && !builds.loading && !loadingDeployed && canPartTransition(state, "deploy-started") && access.status === "ready";
  const deploy = async () => {
    if (!canDeploy || !latest || !azureAccount || !api || !repository) return;
    const { artifactId } = latest;
    await runDeploy(dispatch, access, backendSteps(appName), async (updateStep) => {
      if (artifactId == null) throw new Error("The latest build did not publish a package artifact.");
      await deployBackend({ azureAccount, subscriptionId, tenantId, resourceGroup, api, repository, appName, build: { ...latest, artifactId }, checkAccess: access.check, updateStep });
    });
    void queryClient.invalidateQueries({ queryKey: deployedKey });
  };

  // An old failure is hidden while a new build runs; the build's own outcome replaces it.
  const error: PartError | null = state.deployError ? { message: state.deployError, summary: "Deployment error" }
    : state.buildError ?? (building ? null : builds.error) ?? liveError;
  const presentation = getDeployCardPresentation({
    ready, errorSummary: error?.summary, access,
    busySummary: building ? "Building backend" : deploying ? "Deploying backend" : builds.loading || loadingDeployed ? "Checking build and deployment" : undefined,
    done, doneSummary: `Deployed ${latest?.sha.slice(0, 7)}`, updateAvailable, buildSummary: "Build the backend", versionUnavailable: deployedQuery.isError,
  });
  return {
    ...presentation, done, building, deploying, needsConfiguration: state.lifecycle === "configure",
    latest, deployed, loadingLatest: builds.loading, loadingDeployed, deployedUnavailable: deployedQuery.isError, updateAvailable,
    build: async () => { if (canBuild) await builds.build(); }, canBuild, deploy, canDeploy, steps: state.steps,
    error: error?.message ?? null, failedBuildRunId: building ? null : builds.failedRunId,
  };
}
