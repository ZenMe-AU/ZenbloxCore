/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useReducer } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchDeployedBackend } from "./azureArm";
import { getDeployCardPresentation } from "./buildStatus";
import { BACKEND_BUILD_WORKFLOW } from "./config";
import { backendSteps, deployBackend, functionAppGroup, runDeploy, syncConfiguration, useLiveReadFailure, type PartTarget } from "./deploy";
import { canPartTransition, cardId, initialPartState, partReducer, type PartError } from "./stateMachine";
import { useLatestBuild } from "./useLatestBuild";
import { DeploymentError, reportError } from "./errors";
import type { BackendBuild, BackendPart } from "./types";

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
    queryFn: async () => {
      const correlationId = crypto.randomUUID().replaceAll("-", "");
      try { return await fetchDeployedBackend(azureAccount!, subscriptionId, await functionAppGroup(azureAccount!, subscriptionId, appName, tenantId, resourceGroup), appName, tenantId); }
      catch (error) { reportError("read backend deployment", error, correlationId, true); throw error; }
    },
  });
  const liveError = useLiveReadFailure(deployedQuery.error, access);
  const { latest } = builds;
  const deployed = deployedQuery.data ?? null;

  const ready = !!azureAccount && !!api && !!repository;
  const done = !deployedQuery.isError && !!deployed && !!latest && deployed.version === latest.version;
  const updateAvailable = !!latest && !done;
  const loadingDeployed = deployedQuery.isLoading;
  syncConfiguration(state, dispatch, false); // No build settings to wait for.
  const { building, deploying } = state;
  const canBuild = ready && !builds.loading && canPartTransition(state, "build-started");
  const canDeploy = ready && latest?.artifactId != null && canPartTransition(state, "deploy-started") && access.status === "ready";
  const deploy = async (correlationId: string) => {
    if (!canDeploy || !latest || !azureAccount || !api || !repository) return;
    const { artifactId } = latest;
    await runDeploy(dispatch, access, backendSteps(appName), correlationId, async (updateStep) => {
      if (artifactId == null) throw new DeploymentError("The latest build did not publish a package artifact. Build again before deploying.");
      await deployBackend({ azureAccount, subscriptionId, tenantId, resourceGroup, api, repository, appName, build: { ...latest, artifactId }, checkAccess: access.check, updateStep });
    });
    void queryClient.invalidateQueries({ queryKey: deployedKey });
  };

  // An old failure is hidden while a new build runs; the build's own outcome replaces it.
  const buildError = state.buildError ?? (building ? null : builds.error) ??
    (latest && latest.artifactId == null ? { message: "The latest build did not publish a package artifact. Build again before deploying.", summary: "Build package unavailable" } : null);
  const deployError: PartError | null = state.deployError ? { message: state.deployError, summary: "Deployment error" } : null;
  const error = deployError ?? buildError ?? liveError;
  const presentation = getDeployCardPresentation({
    ready, errorSummary: error?.summary, access,
    busySummary: deploying ? "Deploying backend" : building ? "Building backend" : builds.loading || loadingDeployed ? "Checking build and deployment" : undefined,
    done, doneSummary: `Deployed ${latest?.sha.slice(0, 7)}`, updateAvailable, buildSummary: "Build the backend", versionUnavailable: deployedQuery.isError,
  });
  if (done && !error && !building && !deploying && !builds.loading && !loadingDeployed) {
    presentation.status = "complete";
    presentation.summary = `Deployed ${latest?.sha.slice(0, 7)}`;
    presentation.showCurrent = true;
  }
  return {
    ...presentation, done, building, deploying, needsConfiguration: !state.configured,
    latest, deployed, loadingLatest: builds.loading, loadingDeployed, deployedUnavailable: deployedQuery.isError, updateAvailable,
    build: async (correlationId) => { if (canBuild) await builds.build(correlationId); }, canBuild, deploy, canDeploy, steps: state.steps,
    error: error?.message ?? null, buildError, deployError, readError: liveError, failedBuildRunId: building ? null : builds.failedRunId,
  };
}
