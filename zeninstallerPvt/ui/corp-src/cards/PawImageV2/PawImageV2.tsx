/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Alert, Box, Button, Typography } from "@mui/material";
import { useMemo, useRef, type ReactElement, type Ref } from "react";
import AzureAccessCheck from "../../components/AzureAccessCheck/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import ExternalLink from "../../components/ExternalLink/ExternalLink";
import { PrivAvdDeployContent } from "../../components/PrivAvdDeployCard/PrivAvdDeployCard";
import RefreshButton from "../../components/RefreshButton/RefreshButton";
import ViewLink from "../../components/ViewLink/ViewLink";
import { getAzureResourceUrl } from "../../logic/consoleUrls";
import { DEPLOY_WORKFLOW } from "../../hooks/util/usePrivAvdDeployV2";
import { useRefreshIndicator } from "../../hooks/util/useRefreshIndicator";
import { getWorkflowRunUrl, getWorkflowUrl } from "../../logic/github";
import { PRIVAVD_IMAGE_DESCRIPTION, PRIVAVD_IMAGE_RESOURCES, galleryImageVersion /* , packageStorageAccount */ } from "./config";
import { usePawImageV2, type UsePawImageV2 } from "./usePawImageV2";

function Intro() {
  return <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>{PRIVAVD_IMAGE_DESCRIPTION}</Typography>;
}

// The card's GitHub Actions workflow: its current or last deploy run, else the workflow page before anything has run.
function Action({ privateContext }: Pick<UsePawImageV2, "privateContext">) {
  const target = privateContext.variables.target;
  const { deploying, runningRunId, report } = privateContext.deployment;
  const runId = deploying ? runningRunId : report?.deployRunId;
  if (!target) return null;
  const repoFullName = `${target.account.login}/${target.repository.name}`;
  return (
    <ViewLink
      href={runId ? getWorkflowRunUrl(repoFullName, runId) : getWorkflowUrl(repoFullName, DEPLOY_WORKFLOW)}
      label={!runId ? "Open deploy workflow in GitHub" : deploying ? "Open current deploy workflow run" : "Open latest deploy workflow run"}
    />
  );
}

function CardContentMain({ privateContext, refreshResourcesRef }: Pick<UsePawImageV2, "privateContext"> & { refreshResourcesRef: Ref<() => void> }) {
  const { deployment, variables, selectedEnv, fetchLog, access, deployAllowed, tenantId, getAzureToken, vmSizes, vmSizesLoading, vmSizesError, vmSizePickerUrl, latestImageVersion, /* packageAccountName, */ galleryLocationCheck } = privateContext;
  const vmSizeOptions = useMemo(
    () => vmSizes.map((size) => ({ value: size.name, label: `${size.name.replace(/^Standard_/, "")} · ${size.vCpus} vCPU, ${size.memoryGb} GiB` })),
    [vmSizes],
  );
  const configured = PRIVAVD_IMAGE_RESOURCES.map((resource) => resource.key === "TF_VAR_BUILD_VM_SIZE"
    ? {
      ...resource,
      options: vmSizeOptions,
      optionsLoading: vmSizesLoading,
      optionsError: vmSizesError ? "Couldn't load the VM size list — type the size name manually." : null,
      hint: vmSizePickerUrl && <ExternalLink href={vmSizePickerUrl} label="Available SKUs can be found here">Available SKUs can be found here</ExternalLink>,
    }
    : resource);
  const resources = [...configured, galleryImageVersion(latestImageVersion) /* , ...(packageAccountName ? [packageStorageAccount(packageAccountName)] : []) */];
  const target = variables.target;
  const resourceGroupUrl = galleryLocationCheck.resourceGroupId
    ? getAzureResourceUrl(tenantId, galleryLocationCheck.resourceGroupId)
    : null;
  return (
    <>
      <Intro />
      {galleryLocationCheck.status === "mismatch" && resourceGroupUrl && (
        <Alert severity="warning">
          <Typography variant="body2">
            Deploy and Re-deploy are disabled because the existing PAW gallery resource group
            is in {galleryLocationCheck.actualLocation}, but the current configuration uses
            {` ${galleryLocationCheck.configuredLocation}`}.
            Delete the {galleryLocationCheck.resourceGroupName} resource group, wait for deletion to finish, then return here and redeploy the Paw Image Gallery card.
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: 1 }}>
            <ExternalLink href={resourceGroupUrl} label={`Open ${galleryLocationCheck.resourceGroupName} resource group in the Azure portal`}>
              Open {galleryLocationCheck.resourceGroupName} resource group
            </ExternalLink>
          </Box>
        </Alert>
      )}
      {galleryLocationCheck.status === "error" && (
        <Alert severity="error">
          <Typography variant="body2">
            Could not check the PAW gallery location: {galleryLocationCheck.error}
            Deploy is disabled until this check succeeds.
          </Typography>
          <Button size="small" onClick={() => void galleryLocationCheck.refresh()}>Retry check</Button>
        </Alert>
      )}
      <PrivAvdDeployContent
        collapsePrerequisitesByDefault={galleryLocationCheck.status === "mismatch" || galleryLocationCheck.status === "error"}
        prerequisites={(access.status === "warning" || access.status === "error") && <AzureAccessCheck access={access} resourceAccess />}
        resources={resources}
        privAvd={deployment}
        account={target?.account ?? null}
        repoName={target?.repository.name ?? ""}
        selectedEnv={selectedEnv}
        variables={variables}
        fetchLog={fetchLog}
        deployBlocked={!deployAllowed}
        tenantId={tenantId}
        getAzureToken={getAzureToken}
        refreshResourcesRef={refreshResourcesRef}
        saveVariable={async (key, value, savedValue) => {
          const api = variables.api;
          if (!api || !target) throw new Error("Connect to GitHub and select an environment before saving variables");
          await (savedValue ? api.updateVariable : api.createVariable)(
            target.account, target.repository.name, key, value, target.environment.name,
          );
        }}
      />
    </>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const card = usePawImageV2(appCtx);
  const { deployment, selectedEnv, variables } = card.privateContext;
  const refreshResourcesRef = useRef<(() => void) | null>(null);
  const { refreshResult, markClicked } = useRefreshIndicator(variables.refreshing, variables.error);
  return (
    <BaseCard baseCardContext={card.baseCardContext} appContext={card.privateContext.appContext} privateContext={card.privateContext} blockedIntro={<Intro />}
      ribbonButtonsPanel={<>
        <RefreshButton
          busy={variables.refreshing}
          result={refreshResult}
          disabled={!selectedEnv || variables.loading || variables.refreshing}
          onClick={() => {
            markClicked();
            void variables.onRefresh();
            refreshResourcesRef.current?.();
            void deployment.refresh();
            deployment.terminal.clear();
          }}
        />
        <Action privateContext={card.privateContext} />
      </>}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <CardContentMain privateContext={card.privateContext} refreshResourcesRef={refreshResourcesRef} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
