/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Component, useMemo, useState, type ReactNode } from "react";
import { Box, Button, ButtonBase, CircularProgress, Collapse, Typography } from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import AzureAccessCheck from "./AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText/ErrorText";
import ProcessRetryNotice from "../../components/ProcessRetryNotice/ProcessRetryNotice";
import RefreshButton from "../../components/RefreshButton/RefreshButton";
import { useRefreshIndicator } from "../../hooks/util/useRefreshIndicator";
import { getAppInsights } from "../../monitor/applicationInsights";
import { DeploymentDetails, ProvisioningProgress, ResourceGroupList, VerificationNotice } from "./ResourceProvisioning";
import { warningMessageIconSx } from "../../config/styles";
import { CORE_RESOURCE_GROUP_KEYS, CORP_NAME_KEYS, DEPLOYMENT_TERMINAL_KEYS, DNS_KEYS, PRIVATE_FRONTEND_KEYS, TFSTATE_BACKEND_KEYS } from "../../logic/variables";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import { LOCATION_KEY } from "./config";
import { useCoreInfraV2 } from "./useCoreInfraV2";
import type { UseCoreInfraV2 } from "./types";
import { classifyAccessFailure } from "./accessErrors";
import { cardId } from "./stateMachine";


const CORE_ENVIRONMENT_KEYS = [...CORP_NAME_KEYS, ...DNS_KEYS, LOCATION_KEY, ...TFSTATE_BACKEND_KEYS, ...CORE_RESOURCE_GROUP_KEYS];
const CORE_ENVIRONMENT_HIDDEN_KEYS = [...TFSTATE_BACKEND_KEYS, ...CORE_RESOURCE_GROUP_KEYS];
const PRIVATE_KEYS = [...PRIVATE_FRONTEND_KEYS, ...DEPLOYMENT_TERMINAL_KEYS];

function Intro() {
  return (
    <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>
      Sets up the core environment for private hosting: Terraform state, your domain, and the private ZenInstaller site with its deployment terminal, all
      created with one button.
    </Typography>
  );
}

function WarningNotice({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{ backgroundColor: "background.default", border: "1px solid", borderColor: "warning.main", borderRadius: 1, px: 2, py: 1.25, display: "flex", gap: 1 }}
      role="status"
      aria-live="polite"
    >
      <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main" }} />
      <Typography color="warning.dark">{children}</Typography>
    </Box>
  );
}

class CoreInfraErrorBoundary extends Component<{ section: string; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    const correlationId = crypto.randomUUID().replaceAll("-", "");
    const failure = classifyAccessFailure(error, "check");
    console.error(`[${cardId}] Section render failed`, { correlationId, section: this.props.section, ...failure });
    try {
      getAppInsights()?.trackException({
        exception: new Error("Core Infra render failed"),
        properties: { cardId, section: this.props.section, correlationId, errorKind: failure.kind },
      });
    } catch (telemetryError) {
      console.error(`[${cardId}] Render-failure telemetry failed`, {
        correlationId,
        errorType: telemetryError instanceof Error ? telemetryError.name : typeof telemetryError,
      });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <Box role="alert" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <ErrorText>Couldn't display {this.props.section}.</ErrorText>
        <Button size="small" onClick={() => this.setState({ hasError: false })}>Try again</Button>
      </Box>
    );
  }
}

// The settings the run reads from GitHub, what a setup found on opening is missing, and the access the run needs.
function PrerequisitesPanel(privateContext: UseCoreInfraV2) {
  const { infra, createDomain, frontend, creationAccess, grantedAccess, corpName, dnsName, variables, missing, locations, locationsLoading, locationsError, location, suggestedLocation, otherRegions } = privateContext;
  const { resultMatches, containerName, result } = infra;
  const [settingsToggled, setSettingsToggled] = useState<boolean | null>(null);
  const githubRepository = variables.target;

  // New options would reset the typed text.
  const locationOptions = useMemo(() => locations.map((region) => ({ value: region.name, label: region.displayName })), [locations]);

  const regionLabel = (name: string) => locations.find((region) => region.name === name)?.displayName ?? name;

  const populate = {
    ...(suggestedLocation ? { [LOCATION_KEY]: suggestedLocation } : {}),
    ...(result && resultMatches
      ? { TF_STATE_RESOURCE_GROUP: result.stateResourceGroup, TF_STATE_STORAGE_ACCOUNT: result.storageAccountName, TF_STATE_CONTAINER: containerName }
      : {}),
    ...(createDomain.done ? { CORE_RESOURCE_GROUP: createDomain.resourceGroupName } : {}),
  };
  const accessBlocked = creationAccess.status === "warning" || creationAccess.status === "error";
  // A finished run's roles are missing or what they sit on is gone.
  const grantsMissing = grantedAccess.status === "warning" || grantedAccess.status === "error";
  const settingsOpen = settingsToggled ?? (!(corpName && dnsName) || !!suggestedLocation || accessBlocked || grantsMissing);

  return (
    <Box component="section" aria-label="Core environment">
      <CollapsiblePanel label="Prerequisites" id="core-environment-v2-settings" open={settingsOpen} onToggle={() => setSettingsToggled(!settingsOpen)} stage>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {missing.length > 0 && (
        <Box role="status" aria-live="polite" sx={{ backgroundColor: "background.default", border: "1px solid", borderColor: "warning.main", borderRadius: 1, px: 2, py: 1.25 }}>
          <Typography color="warning.dark">
            Missing before setup can run: <b>{missing.join(", ")}</b>
          </Typography>
        </Box>
      )}

      {githubRepository && (
          <CloudVariableDetailV2
            key={JSON.stringify([githubRepository.account.id, githubRepository.repository.name, githubRepository.environment.name])}
            keys={CORE_ENVIRONMENT_KEYS}
            keyFormats={{ DNS: (domain) => domain.toLowerCase() }}
            hiddenKeys={CORE_ENVIRONMENT_HIDDEN_KEYS}
            variables={variables}
            populate={Object.keys(populate).length ? populate : undefined}
            title="Prerequisites"
            showRefresh={false}
            keyOptions={{ [LOCATION_KEY]: { options: locationOptions, loading: locationsLoading } }}
            keyHints={{
              NAME: (
                <Typography variant="body2" color="text.secondary">
                  Used to build Azure resource names, for example acme-law and acmepvt.
                </Typography>
              ),
              ...(locationsError ? {
                [LOCATION_KEY]: (
                  <Typography variant="body2" color="text.secondary">
                    Couldn't load Azure region list — type the region name manually.
                  </Typography>
                ),
              } : {}),
            }}
            // A finished run saves the resource names straight away: stages read them from corp.env, not from here.
            autoSaveCounter={infra.runNonce + createDomain.runNonce}
            onAutoSaveResult={privateContext.reportAutoSave}
          />
      )}

      {otherRegions.length > 0 && (
        <WarningNotice>
          Existing resource groups are in {otherRegions.map(regionLabel).join(", ")}, but Location is {regionLabel(location)}. New resources would be created in {regionLabel(location)}, splitting the setup across regions.
        </WarningNotice>
      )}

      {grantsMissing && (
        <>
          <WarningNotice>{grantedAccess.status === "error"
            ? "Couldn't verify access for the saved setup. Recheck before making changes."
            : "The saved setup's access needs attention. Review the requirements below before re-running."}</WarningNotice>
          <AzureAccessCheck access={grantedAccess} tenantId={privateContext.tenantId} />
        </>
      )}
      {createDomain.checkStatusError && (
        <Box>
          <ErrorText>Couldn't check the existing domain setup. Recheck, or sign in again if the problem continues.</ErrorText>
          <Button onClick={() => void privateContext.refresh()} size="small">Retry checks</Button>
        </Box>
      )}
      {frontend.resourceCheckError && (
        <Box>
          <ErrorText>Couldn't check the resource group or site storage. Retry before treating either as missing.</ErrorText>
          <Button onClick={frontend.retryResourceCheck} size="small">Retry</Button>
        </Box>
      )}
      {frontend.siteUrlError && (
        <Box>
          <ErrorText>Couldn't read the private site URL. Frontend deployment requires it.</ErrorText>
          <Button onClick={frontend.retrySiteUrl} size="small">Retry</Button>
        </Box>
      )}
      {frontend.siteStorageCheckError && (
        <Box>
          <ErrorText>Couldn't verify the site storage configuration. Check your Azure access and retry.</ErrorText>
          <Button onClick={frontend.retrySiteStorageCheck} size="small">Retry</Button>
        </Box>
      )}
      {frontend.installerCheckError && (
        <Box>
          <ErrorText>Couldn't verify the sign-in app registration. Check your Azure access and retry.</ErrorText>
          <Button onClick={frontend.retryInstallerCheck} size="small">Retry</Button>
        </Box>
      )}

      {/* Whether the domain is already set up shows on its rows in the resource list, not here: saving only saves. */}
      {accessBlocked && <AzureAccessCheck access={creationAccess} tenantId={privateContext.tenantId} />}
      </Box>
      </CollapsiblePanel>
    </Box>
  );
}

// The private group's GitHub variables, at the bottom of the card. A finished run fills them in, saves them and opens the panel.
function ResultsPanel(privateContext: UseCoreInfraV2) {
  const { frontend, backend, variables } = privateContext;
  const runNonce = frontend.runNonce + backend.runNonce;
  // The user's last toggle holds until the next run finishes, which opens the panel again.
  const [toggled, setToggled] = useState({ runNonce, open: false });
  const varExpanded = toggled.runNonce === runNonce ? toggled.open : true;
  const githubRepository = variables.target;
  if (!githubRepository) return null;

  const populate = {
    ...(frontend.result && frontend.resultMatches
      ? { VITE_AZURE_CLIENT_ID: frontend.result.installerClientId, SITE_STORAGE_ACCOUNT: frontend.result.siteStorageAccount }
      : {}),
    ...(backend.result && backend.resultMatches
      ? {
          WEBPUBSUB_ENDPOINT: backend.result.webPubSubHost,
          WEBPUBSUB_CLIENT_ID: backend.result.pipelineClientId,
          WEBPUBSUB_TENANT_ID: backend.result.pipelineTenantId,
          VITE_API_URL: backend.result.apiUrl,
          VITE_APPINSIGHTS_CONNECTION_STRING: backend.result.appInsightsConnectionString,
          API_STORAGE_ACCOUNT: backend.result.storageAccountName,
        }
      : {}),
  };

  return (
    <Box>
      <ButtonBase
        disableRipple
        onClick={() => setToggled({ runNonce, open: !varExpanded })}
        aria-expanded={varExpanded}
        aria-controls="private-hosting-v2-connection-details"
        sx={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          userSelect: "none",
          py: 0.25,
          "&:hover .connection-toggle-label, &:focus-visible .connection-toggle-label": { color: "primary.main" },
          "&:hover .connection-toggle-line, &:focus-visible .connection-toggle-line": { backgroundColor: "primary.main" },
          "&:hover .connection-toggle-icon, &:focus-visible .connection-toggle-icon": { color: "primary.main" },
        }}
      >
        <Box className="connection-toggle-line" sx={{ flex: 1, height: "1px", backgroundColor: "divider", transition: "background-color 0.2s" }} />
        <Typography className="connection-toggle-label" sx={{ typography: "body1", color: "text.muted", whiteSpace: "nowrap", transition: "color 0.2s" }}>
          {varExpanded ? "hide results" : "view results"}
        </Typography>
        <KeyboardArrowDownIcon
          className="connection-toggle-icon"
          sx={{
            typography: "body2",
            color: "text.muted",
            transform: varExpanded ? "rotate(180deg)" : "none",
            transition: "color 0.2s, transform 0.2s",
          }}
          aria-hidden="true"
        />
        <Box className="connection-toggle-line" sx={{ flex: 1, height: "1px", backgroundColor: "divider", transition: "background-color 0.2s" }} />
      </ButtonBase>

      {/* unmountOnExit=false keeps draft edits alive while collapsed */}
      <Collapse id="private-hosting-v2-connection-details" role="region" aria-label="Results saved to GitHub" in={varExpanded} timeout={300} unmountOnExit={false}>
        <CloudVariableDetailV2
          key={JSON.stringify([githubRepository.account.id, githubRepository.repository.name, githubRepository.environment.name])}
          keys={PRIVATE_KEYS}
          hiddenKeys={["SITE_STORAGE_ACCOUNT", "API_STORAGE_ACCOUNT"]}
          variables={variables}
          populate={Object.keys(populate).length ? populate : undefined}
          title="Results saved to GitHub"
          autoSaveCounter={runNonce}
          onAutoSaveResult={privateContext.reportAutoSave}
        />
      </Collapse>
    </Box>
  );
}

function CardContentMain(privateContext: UseCoreInfraV2) {
  const { infra, createDomain, frontend, backend, provisioning: hosting, groups, location, locations, nameProblem, runAllowed, buttonMessage, buttonBusy, editingName, setEditingName } = privateContext;
  const { started } = hosting;
  const created = infra.resultMatches && createDomain.done && [frontend, backend].every((part) => part.result && part.resultMatches);
  const rowOfTask = (taskId: string) => groups.flatMap((group) => group.rows).find((row) => row.taskIds.includes(taskId))?.key;

  return (
    <>
      <CoreInfraErrorBoundary section="introduction"><Intro /></CoreInfraErrorBoundary>
      <CoreInfraErrorBoundary section="prerequisites">
        <PrerequisitesPanel {...privateContext} />
      </CoreInfraErrorBoundary>

      {/* The rest below is for reference. */}
      <CoreInfraErrorBoundary section="provisioning actions">
        <Box component="section" aria-label="Create" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Button
              variant="contained"
              onClick={() => void privateContext.run()}
              disabled={!runAllowed}
              startIcon={buttonBusy ? <CircularProgress size={16} color="inherit" aria-hidden="true" /> : undefined}
            >
              {buttonMessage ? `${buttonMessage}${buttonBusy ? "…" : ""}` : privateContext.runLabel}
            </Button>
            {/* Fixed once a run has started. */}
            {started && <Typography color="text.muted">Location: {locations.find((region) => region.name === location)?.displayName ?? location}</Typography>}
            {started && !hosting.running && !hosting.rechecking && (
              <Button size="small" onClick={privateContext.reset} sx={{ color: "text.muted", "&:hover": { color: "primary.main" } }}>
                ↩ Start over
              </Button>
            )}
          </Box>
          {nameProblem && <WarningNotice>{nameProblem}</WarningNotice>}
          {privateContext.inventoryError && (
            <Box role="alert">
              <ErrorText>Couldn't verify some Azure resources. Retry Refresh before deciding to re-run.</ErrorText>
              <Button onClick={() => void privateContext.refresh()} size="small">Retry checks</Button>
            </Box>
          )}
          {privateContext.identityCheckError && (
            <Box role="alert">
              <ErrorText>Couldn't verify the saved setup identities. Retry Refresh before deciding to re-run.</ErrorText>
              <Button onClick={() => void privateContext.refresh()} size="small">Retry checks</Button>
            </Box>
          )}
          {privateContext.refreshError && <ErrorText>Couldn't refresh the prerequisites or setup checks. Retry Refresh.</ErrorText>}
          <ProvisioningProgress provisioning={hosting} rowOfTask={rowOfTask} />
          <VerificationNotice provisioning={hosting} />
        </Box>
      </CoreInfraErrorBoundary>

      <CoreInfraErrorBoundary section="resource list">
        <ResourceGroupList
          title={created ? "Resources" : "Resources to be created"}
          groups={groups}
          provisioning={hosting}
          editing={editingName}
          onEditingChange={setEditingName}
        />
      </CoreInfraErrorBoundary>

      <CoreInfraErrorBoundary section="deployment details">
        <DeploymentDetails provisioning={hosting} footer={<ProcessRetryNotice started={started} />} />
      </CoreInfraErrorBoundary>

      <CoreInfraErrorBoundary section="results">
        <ResultsPanel {...privateContext} />
      </CoreInfraErrorBoundary>
    </>
  );
}

function CoreInfraCard({ appCtx }: CardEntrypointProps) {
  const privateContext = useCoreInfraV2(appCtx);
  const { baseCardContext } = privateContext;
  const { refreshResult, markClicked } = useRefreshIndicator(privateContext.refreshing, !!privateContext.refreshError || privateContext.variables.error);
  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={privateContext.appContext}
      privateContext={privateContext}
      blockedIntro={<CoreInfraErrorBoundary section="introduction"><Intro /></CoreInfraErrorBoundary>}
      ribbonButtonsPanel={
        <RefreshButton
          busy={privateContext.refreshing}
          result={refreshResult}
          ariaLabel="Refresh prerequisites and verification"
          disabled={!privateContext.variables.target || privateContext.refreshing || privateContext.provisioning.running}
          onClick={() => { markClicked(); void privateContext.refresh(); }}
        />
      }
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <CardContentMain {...privateContext} />
      </Box>
    </BaseCard>
  );
}

function CardEntrypoint(props: CardEntrypointProps) {
  return <CoreInfraErrorBoundary section="card"><CoreInfraCard {...props} /></CoreInfraErrorBoundary>;
}

export default CardEntrypoint;
