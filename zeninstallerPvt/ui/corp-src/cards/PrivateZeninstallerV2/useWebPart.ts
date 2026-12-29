/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useReducer } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readDeployedSite } from "./azureBlob";
import { getDeployCardPresentation } from "./buildStatus";
import { WEB_BUILD_WORKFLOW } from "./config";
import { deployWeb, runDeploy, syncConfiguration, useLiveReadFailure, webSteps, type PartTarget } from "./deploy";
import { canPartTransition, cardId, initialPartState, partReducer, type PartError } from "./stateMachine";
import { useLatestBuild } from "./useLatestBuild";
import { accessErrorMessage, DeploymentError, reportError } from "./errors";
import type { WebBuild, WebPart } from "./types";

// The frontend: the workflow builds the site, the card writes its files into the $web container itself.
export function useWebPart({ azureAccount, subscriptionId, tenantId, api, repository, access, resourceGroup }: PartTarget, storageAccountName: string, variableValues: Record<string, string>, siteBaseUrl: string | undefined): WebPart {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(partReducer, initialPartState);
  const builds = useLatestBuild<WebBuild>({ api, repository, dir: "frontend", workflow: WEB_BUILD_WORKFLOW, partName: "frontend", dispatch });
  const deployedKey = [cardId, "deployed-site", azureAccount?.homeAccountId, subscriptionId, tenantId, storageAccountName];
  const deployedQuery = useQuery({
    queryKey: deployedKey,
    enabled: !!azureAccount && !!subscriptionId && !!storageAccountName,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const correlationId = crypto.randomUUID().replaceAll("-", "");
      try { return await readDeployedSite(azureAccount!, subscriptionId, storageAccountName, tenantId); }
      catch (error) { reportError("read frontend deployment", error, correlationId, true); throw error; }
    },
  });
  const liveError = useLiveReadFailure(deployedQuery.error, access);
  const { latest } = builds;
  const deployed = deployedQuery.data ?? null;
  const missingGithubClientId = !(variableValues.VITE_GITHUB_CLIENT_ID ?? "").trim();
  const staleVariables = Object.entries(latest?.vars ?? {}).filter(([key, builtWith]) => (variableValues[key] ?? "") !== builtWith).map(([key]) => key);

  const ready = !!azureAccount && !!api && !!repository;
  const done = !deployedQuery.isError && !!deployed && !!latest && deployed.version === latest.version;
  const updateAvailable = !!latest && !done;
  const loadingDeployed = deployedQuery.isLoading;
  syncConfiguration(state, dispatch, missingGithubClientId);
  const { building, deploying } = state;
  const canBuild = ready && !builds.loading && canPartTransition(state, "build-started");
  const canDeploy = ready && !!siteBaseUrl && latest?.artifactId != null && canPartTransition(state, "deploy-started") && access.status === "ready";
  const deploy = async (correlationId: string) => {
    if (!canDeploy || !latest || !azureAccount || !api || !repository) return;
    const { artifactId } = latest;
    await runDeploy(dispatch, access, webSteps(storageAccountName), correlationId, async (updateStep) => {
      if (artifactId == null) throw new DeploymentError("The latest build did not publish a site artifact. Build again before deploying.");
      await deployWeb({ azureAccount, subscriptionId, tenantId, resourceGroup, api, repository, storageAccountName, build: { ...latest, artifactId }, checkAccess: access.check, reportAccessFailure: (error) => access.reportFailure(error, accessErrorMessage), updateStep });
    });
    void queryClient.invalidateQueries({ queryKey: deployedKey });
  };

  const buildError = state.buildError ?? (building ? null : builds.error) ??
    (latest && latest.artifactId == null ? { message: "The latest build did not publish a site artifact. Build again before deploying.", summary: "Build package unavailable" } : null);
  const deployError: PartError | null = state.deployError ? { message: state.deployError, summary: "Deployment error" } : null;
  const error = deployError ?? buildError ?? liveError;
  const presentation = getDeployCardPresentation({
    ready, errorSummary: error?.summary, inputWarning: missingGithubClientId ? "VITE_GITHUB_CLIENT_ID not set"
      : latest && !siteBaseUrl ? "Private site URL unavailable" : undefined, access,
    busySummary: deploying ? "Deploying frontend" : building ? "Building frontend" : builds.loading || loadingDeployed ? "Checking build and deployment" : undefined,
    done, doneSummary: `Deployed ${latest?.sha.slice(0, 7)}`, updateAvailable, buildSummary: "Build the frontend",
  });
  if (done && !error && !missingGithubClientId && !building && !deploying && !builds.loading && !loadingDeployed) {
    presentation.status = "complete";
    presentation.summary = `Deployed ${latest?.sha.slice(0, 7)}`;
    presentation.showCurrent = true;
  }
  return {
    ...presentation, done, building, deploying, needsConfiguration: !state.configured,
    latest, deployed, loadingLatest: builds.loading, loadingDeployed, updateAvailable,
    build: async (correlationId) => { if (canBuild) await builds.build(correlationId); }, canBuild, deploy, canDeploy, steps: state.steps,
    error: error?.message ?? null, buildError, deployError, readError: liveError, failedBuildRunId: building ? null : builds.failedRunId,
    missingGithubClientId, staleVariables,
  };
}
