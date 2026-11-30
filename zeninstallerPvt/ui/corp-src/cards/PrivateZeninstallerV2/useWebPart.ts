/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useReducer } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getStaticWebsiteUrl } from "../../api/azureArm";
import { readDeployedSite, type DeployedSite } from "../../api/azureBlob";
import { getDeployCardPresentation } from "../../logic/buildStatus";
import { WEB_BUILD_WORKFLOW } from "./config";
import { deployWeb, runDeploy, syncConfiguration, useLiveReadFailure, webSteps, type Part, type PartTarget } from "./deploy";
import { canPartTransition, cardId, initialPartState, partReducer, type PartError } from "./stateMachine";
import { useLatestBuild, type Build } from "./useLatestBuild";

// What the workflow baked in, so drift since then is visible without rebuilding to find out.
type WebBuild = Build & { vars?: Record<string, string> };
export type WebPart = Part<WebBuild, DeployedSite> & {
  siteUrl: string | null;
  missingGithubClientId: boolean; // The built site bakes this in, so a build without it ships a broken sign-in.
  staleVariables: string[]; // Variables whose value no longer matches what the latest build used.
};

// The frontend: the workflow builds the site, the card writes its files into the $web container itself.
export function useWebPart({ azureAccount, subscriptionId, tenantId, api, repository, access }: PartTarget, storageAccountName: string, variableValues: Record<string, string>): WebPart {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(partReducer, initialPartState);
  const builds = useLatestBuild<WebBuild>({ api, repository, dir: "frontend", workflow: WEB_BUILD_WORKFLOW, partName: "frontend", dispatch });
  const deployedKey = [cardId, "deployed-site", azureAccount?.homeAccountId, subscriptionId, tenantId, storageAccountName];
  const deployedQuery = useQuery({
    queryKey: deployedKey,
    enabled: !!azureAccount && !!subscriptionId && !!storageAccountName,
    staleTime: Infinity,
    retry: false,
    // Before the hosting card runs there is no account to ask, which is not an error here.
    queryFn: async () => {
      const siteUrl = await getStaticWebsiteUrl(azureAccount!, subscriptionId, storageAccountName, tenantId);
      return { siteUrl, deployed: siteUrl ? await readDeployedSite(azureAccount!, storageAccountName, tenantId) : null };
    },
  });
  const liveError = useLiveReadFailure(deployedQuery.error, access);
  const { latest } = builds;
  const deployed = deployedQuery.data?.deployed ?? null;
  const missingGithubClientId = !(variableValues.VITE_GITHUB_CLIENT_ID ?? "").trim();
  const staleVariables = Object.entries(latest?.vars ?? {}).filter(([key, builtWith]) => (variableValues[key] ?? "") !== builtWith).map(([key]) => key);

  const ready = !!azureAccount && !!api && !!repository;
  const done = !!deployed && !!latest && deployed.version === latest.version;
  const updateAvailable = !!latest && !done;
  const loadingDeployed = deployedQuery.isLoading;
  syncConfiguration(state, dispatch, missingGithubClientId);
  const building = state.lifecycle === "building";
  const deploying = state.lifecycle === "deploying";
  const canBuild = ready && !builds.loading && canPartTransition(state, "build-started");
  const canDeploy = ready && updateAvailable && !builds.loading && !loadingDeployed && canPartTransition(state, "deploy-started") && access.status === "ready";
  const deploy = async () => {
    if (!canDeploy || !latest || !azureAccount || !api || !repository) return;
    const { artifactId } = latest;
    await runDeploy(dispatch, access, webSteps(storageAccountName), async (updateStep) => {
      if (artifactId == null) throw new Error("The latest build did not publish a site artifact.");
      await deployWeb({ azureAccount, subscriptionId, tenantId, api, repository, storageAccountName, build: { ...latest, artifactId }, checkAccess: access.check, reportAccessFailure: access.reportFailure, updateStep });
    });
    void queryClient.invalidateQueries({ queryKey: deployedKey });
  };

  const error: PartError | null = state.deployError ? { message: state.deployError, summary: "Deployment error" }
    : state.buildError ?? (building ? null : builds.error) ?? liveError;
  const presentation = getDeployCardPresentation({
    ready, errorSummary: error?.summary, inputWarning: missingGithubClientId ? "VITE_GITHUB_CLIENT_ID not set" : undefined, access,
    busySummary: building ? "Building frontend" : deploying ? "Deploying frontend" : builds.loading || loadingDeployed ? "Checking build and deployment" : undefined,
    done, doneSummary: `Deployed ${latest?.sha.slice(0, 7)}`, updateAvailable, buildSummary: "Build the frontend",
  });
  return {
    ...presentation, done, building, deploying, needsConfiguration: state.lifecycle === "configure",
    latest, deployed, loadingLatest: builds.loading, loadingDeployed, updateAvailable,
    build: async () => { if (canBuild) await builds.build(); }, canBuild, deploy, canDeploy, steps: state.steps,
    error: error?.message ?? null, failedBuildRunId: building ? null : builds.failedRunId,
    siteUrl: deployedQuery.data?.siteUrl ?? null, missingGithubClientId, staleVariables,
  };
}
