/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect } from "react";
import JSZip from "jszip";
import { deployZipToFunctionApp, findFunctionAppGroup, updateFunctionAppSettings } from "./azureArm";
import { ensureStaticSiteDataReadAccess, ensureStaticSiteWriteRole, recordDeployedSite, uploadStaticSite } from "./azureBlob";
import type { ApiProvider } from "./github";
import { BACKEND_VERSION_KEYS } from "../../config/azureConfig";
import type { CardResourceAccessV2 } from "./useAzureCardAccessV2";
import { getAzureAccessFailureKind } from "../../logic/azureAccessFailure";
import type { AzureAccount, SetupStep } from "../../types";
import { canPartTransition, type PartError, type PartEvent, type PartState } from "./stateMachine";
import type { Build, GithubTarget } from "./useLatestBuild";
import { DeploymentError, reportError } from "./errors";

export type PartTarget = {
  azureAccount: AzureAccount | null;
  subscriptionId: string;
  resourceGroup: string;
  tenantId: string | undefined;
  api: ApiProvider | null;
  repository: GithubTarget | null;
  access: CardResourceAccessV2;
};

// Runs a part's deploy and keeps its checklist; a call Azure denied is also reported to the access check.
export async function runDeploy(dispatch: (event: PartEvent) => void, access: CardResourceAccessV2, steps: SetupStep[], correlationId: string, deploy: (updateStep: (stepId: string, status: SetupStep["status"], detail?: string, progress?: number) => void) => Promise<void>) {
  dispatch({ type: "deploy-started", steps, correlationId });
  try {
    await deploy((stepId, status, detail, progress) => dispatch({ type: "step-updated", correlationId, stepId, status, detail, progress }));
    dispatch({ type: "deploy-finished", correlationId });
  } catch (error) {
    reportError("deploy", error, correlationId);
    if (getAzureAccessFailureKind(error) !== "request") access.reportFailure(error, () => "Could not verify deployment access. Recheck resource access.");
    dispatch({ type: "deploy-finished", correlationId, error: error instanceof DeploymentError ? error.message : "Deployment failed. Check the browser console for details." });
  }
}

// Build settings do not invalidate a previously published package.
export function syncConfiguration(state: PartState, dispatch: (event: PartEvent) => void, missingSetting: boolean) {
  if (missingSetting && canPartTransition(state, "configuration-missing")) dispatch({ type: "configuration-missing" });
  if (!missingSetting && canPartTransition(state, "configuration-set")) dispatch({ type: "configuration-set" });
}

// A read of what is live that Azure denied goes to the access check; any other failure is the part's.
export function useLiveReadFailure(error: Error | null, access: CardResourceAccessV2): PartError | null {
  const { reportFailure } = access;
  const accessDenied = !!error && getAzureAccessFailureKind(error) !== "request";
  useEffect(() => {
    if (error) {
      if (accessDenied) reportFailure(error, () => "Could not verify deployment access. Recheck resource access.");
    }
  }, [accessDenied, error, reportFailure]);
  return error && !accessDenied ? { message: error instanceof DeploymentError ? error.message : "Could not read what is live. Check the browser console for details.", summary: "Deployment error" } : null;
}

type UpdateStep = (stepId: string, status: SetupStep["status"], detail?: string, progress?: number) => void;

type DeployInput = {
  azureAccount: AzureAccount;
  subscriptionId: string;
  resourceGroup: string;
  tenantId: string | undefined;
  api: ApiProvider;
  repository: GithubTarget;
  build: Build & { artifactId: number };
  checkAccess: () => Promise<void>; // Rechecks the Azure access the card asked for.
  updateStep: UpdateStep;
};

const megabytes = (bytes: number) => (bytes / 1_000_000).toFixed(1);

// Downloads the build's artifact, reporting how much has come in; without a Content-Length the row gets text but no bar.
function downloadArtifact({ api, repository, build, updateStep }: DeployInput): Promise<Blob> {
  return api.fetchArtifactZip(repository.account, repository.repository.name, build.artifactId, (received, total) =>
    updateStep("download", "running", total ? `${megabytes(received)} / ${megabytes(total)} MB` : `${megabytes(received)} MB`, total ? received / total : undefined)
  );
}

// Check the Function App still belongs to the hosting card's resource group.
export async function functionAppGroup(azureAccount: AzureAccount, subscriptionId: string, appName: string, tenantId: string | undefined, resourceGroup: string): Promise<string> {
  const found = await findFunctionAppGroup(azureAccount, subscriptionId, appName, tenantId);
  if (found && found.toLowerCase() !== resourceGroup.toLowerCase()) {
    throw new DeploymentError(`"${appName}" is taken somewhere in Azure — choose a different one`);
  }
  return found ?? resourceGroup;
}

export const backendSteps = (appName: string): SetupStep[] => [
  { id: "access", label: "Check Azure resource access", status: "pending" },
  { id: "download", label: "Download the built package", status: "pending" },
  { id: "upload", label: `Upload it to ${appName}`, status: "pending" },
  { id: "deploy", label: "Wait for the Function App to unpack it", status: "pending" },
];

// Pushes the backend package to the Function App through Kudu, then records the version on the app so any machine sees what is live.
export async function deployBackend(input: DeployInput & { appName: string }): Promise<void> {
  const { azureAccount, subscriptionId, tenantId, appName, build, checkAccess, updateStep } = input;
  updateStep("access", "running");
  await checkAccess();
  updateStep("access", "done");
  updateStep("download", "running");
  const zip = await downloadArtifact(input);
  updateStep("download", "done", `${megabytes(zip.size)} MB`);

  const resourceGroup = await functionAppGroup(azureAccount, subscriptionId, appName, tenantId, input.resourceGroup);
  await deployZipToFunctionApp(azureAccount, subscriptionId, resourceGroup, appName, zip, tenantId ?? "", (phase) => {
    if (phase === "uploading") updateStep("upload", "running");
    else {
      updateStep("upload", "done");
      updateStep("deploy", "running");
    }
  });
  updateStep("deploy", "done");
  await updateFunctionAppSettings(azureAccount, subscriptionId, resourceGroup, appName, {
    [BACKEND_VERSION_KEYS.version]: build.version,
    [BACKEND_VERSION_KEYS.sha]: build.sha,
    [BACKEND_VERSION_KEYS.builtAt]: String(build.builtAt),
  }, tenantId);
}

export const webSteps = (storageAccountName: string): SetupStep[] => [
  { id: "access", label: "Check Azure resource access", status: "pending" },
  { id: "role", label: `Grant yourself Storage Blob Data Contributor on ${storageAccountName}`, status: "pending" },
  { id: "download", label: "Download the built site", status: "pending" },
  { id: "unpack", label: "Unpack it", status: "pending" },
  { id: "upload", label: `Upload it to ${storageAccountName}`, status: "pending" },
];

// Writes the site's files into the $web container, then records the version on the container so any machine sees what is live.
export async function deployWeb(input: DeployInput & { storageAccountName: string; reportAccessFailure: (error: unknown) => void }): Promise<void> {
  const { azureAccount, subscriptionId, tenantId, storageAccountName, build, checkAccess, reportAccessFailure, updateStep } = input;
  updateStep("access", "running");
  await checkAccess();
  updateStep("access", "done");
  updateStep("role", "running");
  try {
    const role = await ensureStaticSiteWriteRole(azureAccount, subscriptionId, storageAccountName, tenantId);
    if (role === "created") updateStep("role", "running", "Azure can take a few minutes to apply it");
    await ensureStaticSiteDataReadAccess(azureAccount, storageAccountName, tenantId);
    updateStep("role", "done", role === "exists" ? "Already assigned" : undefined);
  } catch (error) {
    reportAccessFailure(error);
    throw error;
  }
  updateStep("download", "running");
  const zip = await downloadArtifact(input);
  updateStep("download", "done", `${megabytes(zip.size)} MB`);

  updateStep("unpack", "running");
  const archive = await JSZip.loadAsync(zip);
  const files = await Promise.all(
    Object.values(archive.files)
      .filter((file) => !file.dir)
      .map(async (file) => ({ path: file.name, body: await file.async("blob") }))
  );
  if (files.length === 0) throw new DeploymentError("The artifact contained no files. Build again before deploying.");
  updateStep("unpack", "done", `${files.length} files`);

  updateStep("upload", "running");
  await uploadStaticSite(azureAccount, storageAccountName, files, tenantId, (uploaded, total) =>
    updateStep("upload", "running", `${uploaded} / ${total} files`, uploaded / total)
  );
  updateStep("upload", "done", `${files.length} files`);
  await recordDeployedSite(azureAccount, storageAccountName, { version: build.version, sha: build.sha, builtAt: build.builtAt }, tenantId);
}
