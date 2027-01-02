/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Alert, Box, Button, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import BlockIcon from "@mui/icons-material/Block";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { useEffect, useId, useMemo, useState, type ReactElement } from "react";
import AzureAccessCheck from "../../components/AzureAccessCheck/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText/ErrorText";
import FailureLog from "../../components/baseGithubActions/FailureLog";
import RemoteTerminal from "../../components/RemoteTerminal/RemoteTerminal";
import type { UseRemoteTerminal } from "../../components/RemoteTerminal/useRemoteTerminal";
import { ResourceGroupList, type ResourceGroupData } from "../../components/ResourceProvisioning/ResourceProvisioning";
import RefreshButton from "../../components/RefreshButton/RefreshButton";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import ViewLink from "../../components/ViewLink/ViewLink";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import { useRefreshIndicator } from "../../hooks/util/useRefreshIndicator";
import { getAzureResourceUrl } from "../../logic/consoleUrls";
import { getWorkflowRunUrl, getWorkflowUrl } from "../../logic/github";
import { PRIVAVD_GALLERY_RESOURCES, type PrivAvdResource } from "./config";
import { createdResources, DEPLOY_WORKFLOW, hiddenVariableKeys, privAvdArmPath, privAvdValue, savedVariableKeys, settingResources, unsavedSettingLabels, useAvdGalleryV2, type UseAvdGalleryV2 } from "./useAvdGalleryV2";

function Intro() {
  return (
    <Typography variant="body1" color="text.secondary">
      Create the Azure Gallery using Terraform on GitHub Actions.
      This is where virtual machine images for the privileged access workstation are stored.
      Runs with your own Azure permissions. Once the runner connects, open the sign-in link in the terminal below and enter its code.
    </Typography>
  );
}

// The card's GitHub Actions workflow: its current or last deploy run, else the workflow page before anything has run.
function Action({ privateContext }: Pick<UseAvdGalleryV2, "privateContext">) {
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

// Keyed by the step ids in deployPrivAvd.yml.
const deployFailedStepText: Partial<Record<string, string>> = {
  deps: "Could not set up the terminal",
  runner_az_login: "The runner could not sign in to Azure",
  mint: "Could not connect the terminal",
  user_login: "Azure sign-in failed",
  script: "Deploy script failed",
  setup: "Could not prepare the deploy",
};

function TerminalFeedback({ session, loginComplete, workflowRunning }: { session: UseRemoteTerminal; loginComplete: boolean; workflowRunning: boolean }) {
  const { status, stage, runnerJoined, loggedIn, error } = session;
  const activeStage = status === "connected" && runnerJoined ? stage : null;
  const azure = loggedIn.includes("azure");
  const aws = loggedIn.includes("aws");
  const showStatus = status !== "idle" && status !== "closed" && status !== "error"
    && !(activeStage === "error" && error);
  return (
    <>
      {showStatus && <Typography variant="body2" role="status" aria-live="polite">
        {status === "registering" && "Registering the session..."}
        {status === "dispatching" && "Starting the GitHub workflow..."}
        {status === "negotiating" && "Getting a relay token..."}
        {status === "connecting" && "Connecting to the relay..."}
        {status === "reconnecting" && "Lost the relay — reconnecting..."}
        {status === "connected" && !runnerJoined && "Connected — waiting for the runner"}
        {status === "connected" && runnerJoined && (!activeStage || activeStage === "done") && "Connected"}
        {activeStage === "connecting" && "Connecting..."}
        {activeStage === "azure-login" && "Azure Login"}
        {activeStage === "aws-login" && "AWS Login"}
        {activeStage === "terraform-init" && "Terraform Init"}
        {activeStage === "terraform-plan" && "Terraform Plan"}
        {activeStage === "error" && !error && "Error"}
        {activeStage && !["connecting", "azure-login", "aws-login", "terraform-init", "terraform-plan", "done", "error"].includes(activeStage) && "Connected"}
      </Typography>}
      {(azure || aws) && (
        <Alert severity="success" icon={false} role="status" aria-live="polite">
          {loginComplete && workflowRunning
            ? "Azure sign-in completed. The workflow will continue on its own."
            : azure && aws ? "Azure and AWS sign-in completed." : azure ? "Azure sign-in completed." : "AWS sign-in completed."}
        </Alert>
      )}
      {error && (
        <Alert severity="error" icon={false} role="alert" aria-live="assertive">
          {error.kind === "api-url-unavailable" && "Core Infra API URL is unavailable. Recheck Private Zeninstaller Environment before deploying."}
          {error.kind === "connection-lost" && "Lost the terminal connection. Deploy again to start a new session."}
          {error.kind === "invalid-relay-url" && "The terminal relay returned an invalid connection URL."}
          {error.kind === "join-failed" && "Could not join the terminal session"}
          {error.kind === "connection-error" && "Terminal connection error"}
          {error.kind === "start-failed" && "Failed to start the remote login session"}
          {error.kind === "session-failed" && "Error"}
          {error.kind === "login-failed" && (
            <>{error.cloud === "azure" ? "Azure login failed" : "AWS login failed"} <Typography component="code" variant="technicalBody">(exit {error.exitCode})</Typography></>
          )}
          {error.kind === "terraform-failed" && (
            <>Terraform failed <Typography component="code" variant="technicalBody">(exit {error.exitCode})</Typography></>
          )}
        </Alert>
      )}
    </>
  );
}

function CardContentMain({ baseCardContext, privateContext }: UseAvdGalleryV2) {
  void baseCardContext;
  const { deployment, foundResources, variables, selectedEnv, fetchLog, access, deployAllowed, tenantId, locations, locationsLoading, locationsError, suggestedLocation, locationMismatch } = privateContext;
  // The location is picked from the subscription's regions, like Private hosting environment 2's.
  // Kept as one list between renders: the searchable box resets what is typed whenever its options change.
  const locationOptions = useMemo(() => locations.map((region) => ({ value: region.name, label: region.displayName })), [locations]);
  const resources: readonly PrivAvdResource[] = PRIVAVD_GALLERY_RESOURCES.map((resource) => resource.key === "TF_VAR_PAW_LOCATION"
    ? {
      ...resource,
      defaultValue: suggestedLocation,
      options: locationOptions,
      optionsLoading: locationsLoading,
      optionsError: locationsError ? "Couldn't load the Azure region list — type the region name manually." : null,
    }
    : resource);
  const regionLabel = (name: string) => locations.find((region) => region.name === name)?.displayName ?? name;
  const target = variables.target;
  const account = target?.account ?? null;
  const repoName = target?.repository.name ?? "";
  const prerequisites = (access.status === "warning" || access.status === "error") && <AzureAccessCheck access={access} resourceAccess />;
  const { report } = deployment;
  const loginComplete = deployment.terminal.status === "closed" && deployment.terminal.outcome === "completed"
    && deployment.terminal.loggedIn.includes("azure") && !deployment.terminal.error;
  const [deployLog, setDeployLog] = useState<{ id: number; text: string | null } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [startingDeploy, setStartingDeploy] = useState(false);
  const [prerequisitesToggled, setPrerequisitesToggled] = useState<boolean | null>(null); // null until the user opens or closes it.
  // The defaults filled into the Prerequisites table, worked out once per GitHub environment.
  const [settingDefaults, setSettingDefaults] = useState<{ scope: string; values: Record<string, string> } | null>(null);
  const [resultsOpen, setResultsOpen] = useState(false);
  const prerequisitesId = useId();

  useEffect(() => {
    const id = report?.deployLogId;
    if (report?.deployStatus !== "failed" || !id || !account) return;
    fetchLog(account, repoName, id)
      .then((text) => setDeployLog({ id, text }))
      .catch(console.error);
  }, [report?.deployLogId, report?.deployStatus, account, repoName, fetchLog]);

  const value = privAvdValue(resources, variables.values);
  const valueOf = (resource: PrivAvdResource): string => value(resource.key);
  const subscriptionId = variables.values.AZURE_SUBSCRIPTION_ID ?? "";
  const armPath = (resource: PrivAvdResource): string | null => privAvdArmPath(resource, value, subscriptionId);
  const exists = (resource: PrivAvdResource) => {
    const path = armPath(resource);
    return !!path && foundResources.includes(path);
  };
  const href = (resource: PrivAvdResource) => (exists(resource) ? getAzureResourceUrl(tenantId, armPath(resource)!.split("?")[0]) : null);

  // The workflow reads these from the GitHub environment, so anything new or edited is saved before it is dispatched.
  const deploy = async () => {
    if (!target || !selectedEnv) return;
    setSaveError(null);
    setStartingDeploy(true);
    try {
      for (const resource of resources) {
        if (resource.display || resource.setting) continue; // Settings are saved from the Prerequisites table.
        const value = valueOf(resource);
        const saved = variables.values[resource.key];
        if (value === saved) continue;
        if (!variables.api) throw new Error("Connect to GitHub and select an environment before saving variables");
        await (saved ? variables.api.updateVariable : variables.api.createVariable)(
          target.account, target.repository.name, resource.key, value, target.environment.name,
        );
        variables.onConfirmed(resource.key, value);
      }
    } catch (e) {
      console.error("Failed to save the PrivAVD variables:", e);
      setSaveError("Couldn't save the variables to GitHub");
      return;
    } finally {
      setStartingDeploy(false);
    }
    await deployment.deploy();
  };

  const deploying = startingDeploy || deployment.deploying;
  const repoFullName = account && repoName ? `${account.login}/${repoName}` : null;
  const created = createdResources(resources);
  const groupResource = created.find((resource) => resource.group);
  const groups: ResourceGroupData[] = groupResource
    ? [{
      id: groupResource.key,
      name: valueOf(groupResource),
      href: href(groupResource),
      rows: created.filter((resource) => !resource.group).map((resource) => ({
        key: resource.key,
        type: resource.label,
        name: valueOf(resource),
        href: href(resource),
        taskIds: [],
        exists: exists(resource),
      })),
    }]
    : [];
  // The values the workflow creates them with.
  const settings = settingResources(resources);
  // Open while a setting isn't in GitHub yet, and Deploy waits for it; the user's own toggle wins.
  const settingsUnsaved = !variables.loading && unsavedSettingLabels(resources, variables.values).length > 0;
  const prerequisitesOpen = prerequisitesToggled ?? settingsUnsaved;
  // Fill defaults only on first load
  const variablesScope = variables.target
    ? JSON.stringify([variables.target.account.id, variables.target.repository.name, variables.target.environment.name])
    : null;
  if (variablesScope && !variables.loading && settingDefaults?.scope !== variablesScope) {
    setSettingDefaults({
      scope: variablesScope,
      values: Object.fromEntries(
        settings.filter((resource) => !variables.values[resource.key] && resource.defaultValue).map((resource) => [resource.key, resource.defaultValue]),
      ),
    });
  }
  const populateDefaults = settingDefaults?.scope === variablesScope && Object.keys(settingDefaults.values).length ? settingDefaults.values : undefined;
  return (
    <>
      <Intro />
      {/* The values the workflow runs with, saved to GitHub here, and anything else Deploy waits on. */}
      {(settings.length > 0 || prerequisites) && (
        <CollapsiblePanel label="Prerequisites" id={prerequisitesId} open={prerequisitesOpen} onToggle={() => setPrerequisitesToggled(!prerequisitesOpen)}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {settings.length > 0 && variables.target && (
              <CloudVariableDetailV2
                key={variablesScope}
                keys={settings.map((resource) => resource.key)}
                keyLabels={Object.fromEntries(settings.map((resource) => [resource.key, resource.label]))}
                variables={variables}
                populate={populateDefaults}
                title="Prerequisites"
                showRefresh={false}
                keyOptions={Object.fromEntries(
                  settings.filter((resource) => resource.options).map((resource) => [resource.key, { options: resource.options!, loading: resource.optionsLoading }]),
                )}
                keyHints={Object.fromEntries(
                  settings
                    .filter((resource) => resource.optionsError || resource.hint)
                    .map((resource) => [resource.key, (
                      <Typography variant="body2" color="text.secondary">
                        {resource.optionsError}{resource.optionsError && resource.hint && " "}{resource.hint}
                      </Typography>
                    )]),
                )}
              />
            )}
            {prerequisites}
          </Box>
        </CollapsiblePanel>
      )}

      {locationMismatch && (
        <WarningNotice message={`The existing resource group ${locationMismatch.galleryGroup} is in ${regionLabel(locationMismatch.existing)}, but Location is ${regionLabel(locationMismatch.configured)}. Deploying would try to delete the gallery and recreate it in ${regionLabel(locationMismatch.configured)}. To keep it, change Location to ${regionLabel(locationMismatch.existing)}.`} />
      )}

      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Button
          variant="contained"
          onClick={() => void deploy()}
          disabled={deploying || variables.loading || !selectedEnv || !deployAllowed || settingsUnsaved}
          sx={{ py: 0.85, px: 2.5 }}
        >
          {deploying ? "Deploying..." : deployment.done ? "Re-deploy" : "Deploy"}
        </Button>
      </Box>
      {(settingsUnsaved || !loginComplete) && <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
        <Box sx={{ typography: "body1", height: "1lh", display: "flex", alignItems: "center", flexShrink: 0 }}>
          {settingsUnsaved ? (
            <WarningAmberIcon aria-hidden="true" sx={{ typography: "body2", color: "warning.main", display: "block" }} />
          ) : (
            <InfoOutlinedIcon aria-hidden="true" sx={{ typography: "body2", color: "info.main", display: "block" }} />
          )}
        </Box>
        <Typography color={settingsUnsaved ? "warning.dark" : "text.secondary"}>
          {settingsUnsaved
            ? "Save the Prerequisites to GitHub before deploying."
            : "Runs with your own Azure permissions. Once the runner connects, open the sign-in link in the terminal below and enter its code."}
        </Typography>
      </Box>}
      {(saveError ?? deployment.error) && <ErrorText>{saveError ?? deployment.error}</ErrorText>}
      <TerminalFeedback session={deployment.terminal} loginComplete={loginComplete} workflowRunning={deployment.deploying} />
      {deployment.terminal.canStop && (
        <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
          <Button className="remote-terminal-end" variant="outlined" aria-label="End terminal session" onClick={deployment.terminal.stop} size="small">End session</Button>
        </Box>
      )}
      {/* Right under Deploy: the sign-in code the run waits on shows here. */}
      {!loginComplete && <RemoteTerminal session={deployment.terminal} />}

      {groups.length > 0 && (
        <ResourceGroupList title={deployment.done && created.every(exists) ? "Resources" : "Resources to be created"} groups={groups} editing={null} onEditingChange={() => { }} />
      )}

      {!deploying && report?.deployStatus && (
        <Box>
          <Typography variant="sectionLabel" sx={{ mb: 0.75 }}>
            Last Deploy
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {report.deployStatus === "success" ? (
              <CheckCircleIcon aria-hidden="true" sx={{ typography: "caption", color: "success.main", flexShrink: 0 }} />
            ) : report.deployStatus === "cancelled" ? (
              <BlockIcon aria-hidden="true" sx={{ typography: "caption", color: "text.muted", flexShrink: 0 }} />
            ) : (
              <WarningAmberIcon aria-hidden="true" sx={{ typography: "caption", color: "error.main", flexShrink: 0 }} />
            )}
            <Typography>{{ success: "Deploy succeeded", failed: deployFailedStepText[report.deployFailedStep ?? ""] ?? "Deploy failed", cancelled: "Deploy cancelled" }[report.deployStatus]}</Typography>
            {report.deployedAt && <Typography color="text.secondary">{new Date(report.deployedAt * 1000).toLocaleString()}</Typography>}
            {repoFullName && report.deployRunId && (
              <ViewLink
                href={deployment.failedStepUrl ?? getWorkflowRunUrl(repoFullName, report.deployRunId)}
                label={deployment.failedStepUrl ? "View failed step on GitHub Actions" : "View run on GitHub Actions"}
              />
            )}
          </Box>
          {report.deployStatus === "failed" && (
            <Box sx={{ pl: "21px" }}>
              <FailureLog fetched={!!report.deployLogId && deployLog?.id === report.deployLogId} text={deployLog?.text ?? null} />
            </Box>
          )}
        </Box>
      )}
      {deployment.currentStep && <Typography variant="body2" role="status">Current step: {deployment.currentStep}</Typography>}
      {target && (
        <CollapsiblePanel label="Results" id="avd-gallery-v2-results" open={resultsOpen} onToggle={() => setResultsOpen((open) => !open)}>
          <CloudVariableDetailV2
            key={JSON.stringify([target.account.id, target.repository.name, target.environment.name])}
            keys={savedVariableKeys(PRIVAVD_GALLERY_RESOURCES)}
            hiddenKeys={hiddenVariableKeys(PRIVAVD_GALLERY_RESOURCES)}
            variables={variables}
            title="Results saved to GitHub"
            showRefresh={false}
          />
        </CollapsiblePanel>
      )}
    </>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const card = useAvdGalleryV2(appCtx);
  const { deployment, selectedEnv, variables } = card.privateContext;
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
            card.privateContext.refreshResources();
            card.privateContext.refreshGroupLocation();
            void deployment.refresh();
            deployment.terminal.clear();
          }}
        />
        <Action privateContext={card.privateContext} />
      </>}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <CardContentMain baseCardContext={card.baseCardContext} privateContext={card.privateContext} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
