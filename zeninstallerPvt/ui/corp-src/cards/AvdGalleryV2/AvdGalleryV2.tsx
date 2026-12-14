/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Alert, Box, Button, Typography } from "@mui/material";
import { useMemo, useState, type ReactElement } from "react";
import type { AppContext } from "../../appContext";
import AzureAccessCheck from "../../components/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ExternalLink from "../../components/ExternalLink";
import { PrivAvdDeployContent } from "../../components/PrivAvdDeployCard";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import ViewLink from "../../components/ViewLink";
import { DEPLOY_WORKFLOW, hiddenVariableKeys, savedVariableKeys } from "../../hooks/util/usePrivAvdDeployV2";
import { getWorkflowRunUrl, getWorkflowUrl } from "../../logic/github";
import { getAzureResourceUrl } from "../../logic/consoleUrls";
import { PRIVAVD_GALLERY_DESCRIPTION, PRIVAVD_GALLERY_RESOURCES } from "./config";
import type { UseAvdGalleryV2 } from "./useAvdGalleryV2";
import { useAvdGalleryV2 } from "./useAvdGalleryV2";

function Intro() {
  return (
    <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>
      {PRIVAVD_GALLERY_DESCRIPTION}
    </Typography>
  );
}

// The card's GitHub Actions workflow: its last deploy run, else the workflow page before anything has run.
function Action({ privateContext }: Pick<UseAvdGalleryV2, "privateContext">) {
  const target = privateContext.variables.target;
  const runId = privateContext.deployment.report?.deployRunId;
  if (!target) return null;
  const repoFullName = `${target.account.login}/${target.repository.name}`;
  return (
    <ViewLink
      href={runId ? getWorkflowRunUrl(repoFullName, runId) : getWorkflowUrl(repoFullName, DEPLOY_WORKFLOW)}
      label={runId ? "Open latest deploy workflow run" : "Open deploy workflow in GitHub"}
    />
  );
}

function CardContentMain({ baseCardContext, privateContext }: UseAvdGalleryV2) {
  void baseCardContext;
  const { deployment, variables, selectedEnv, fetchLog, access, deployAllowed, tenantId, getAzureToken, locations, locationsLoading, locationsError, galleryCompliance } = privateContext;
  // The location is picked from the subscription's regions, like Private hosting environment 2's.
  // Kept as one list between renders: the searchable box resets what is typed whenever its options change.
  const locationOptions = useMemo(() => locations.map((region) => ({ value: region.name, label: region.displayName })), [locations]);
  const resources = PRIVAVD_GALLERY_RESOURCES.map((resource) => resource.key === "TF_VAR_PAW_LOCATION"
    ? {
        ...resource,
        options: locationOptions,
        optionsLoading: locationsLoading,
        optionsError: locationsError ? "Couldn't load the Azure region list — type the region name manually." : null,
      }
    : resource);
  const target = variables.target;
  const [resultsOpen, setResultsOpen] = useState(false);
  const resourceGroupUrl = galleryCompliance.resourceGroupId
    ? getAzureResourceUrl(tenantId, galleryCompliance.resourceGroupId)
    : null;
  return (
    <>
      <Intro />
      <PrivAvdDeployContent
        prerequisites={
          <>
            {(access.status === "warning" || access.status === "error") && <AzureAccessCheck access={access} resourceAccess />}
            {galleryCompliance.status === "noncompliant" && resourceGroupUrl && (
              <Alert severity="warning">
                <Typography variant="body2">
                  Deploy and Re-deploy are disabled because the existing PAW gallery resource group does not match
                  the current Terraform configuration ({galleryCompliance.differences.join(", ")}). Open the
                  resource group, delete it, return here, and select Recheck. Once it is confirmed absent, you can deploy again.
                </Typography>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: 1 }}>
                  <ExternalLink href={resourceGroupUrl} label="Open PAW gallery resource group in the Azure portal">
                    Open PAW gallery resource group
                  </ExternalLink>
                  <Button size="small" onClick={() => void galleryCompliance.refresh()}>Recheck</Button>
                </Box>
              </Alert>
            )}
            {galleryCompliance.status === "error" && (
              <Alert severity="error">
                <Typography variant="body2">
                  Could not check the existing PAW gallery against Terraform: {galleryCompliance.error}
                </Typography>
                <Button size="small" onClick={() => void galleryCompliance.refresh()}>Retry check</Button>
              </Alert>
            )}
          </>
        }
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
        saveVariable={async (key, value, savedValue) => {
          const api = variables.api;
          if (!api || !target) throw new Error("Connect to GitHub and select an environment before saving variables");
          await (savedValue ? api.updateVariable : api.createVariable)(
            target.account,
            target.repository.name,
            key,
            value,
            target.environment.name,
          );
        }}
      />
      {target && (
        <CollapsiblePanel label="Results" id="avd-gallery-v2-results" open={resultsOpen} onToggle={() => setResultsOpen((open) => !open)}>
          <CloudVariableDetailV2
            key={JSON.stringify([target.account.id, target.repository.name, target.environment.name])}
            keys={savedVariableKeys(PRIVAVD_GALLERY_RESOURCES)}
            hiddenKeys={hiddenVariableKeys(PRIVAVD_GALLERY_RESOURCES)}
            variables={variables}
            title="Results saved to GitHub"
          />
        </CollapsiblePanel>
      )}
    </>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const card = useAvdGalleryV2(appCtx);
  return (
    <BaseCard baseCardContext={card.baseCardContext} appContext={card.privateContext.appContext} blockedIntro={<Intro />}
      action={<Action privateContext={card.privateContext} />}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <CardContentMain baseCardContext={card.baseCardContext} privateContext={card.privateContext} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
