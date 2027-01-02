/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useId, useState } from "react";
import { Alert, Box, Button, ButtonBase, CircularProgress, Collapse, IconButton, InputAdornment, TextField, Tooltip, Typography } from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import BlockIcon from "@mui/icons-material/Block";
import ClearIcon from "@mui/icons-material/Clear";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import UndoIcon from "@mui/icons-material/Undo";
import type {
  Account,
  GhEnv,
  ActionPrereqDefinition,
  ActionPrereqCardVar,
  GaCardDefinition,
} from "./types";
import { createVariable, updateVariable } from "./api";
import type { GithubSession } from "./api";
import WarningNotice from "../WarningNotice/WarningNotice";
// import { getApiStorageAccountName, getWebPubSubName } from "../../logic/naming"; // Deprecated: the terminal backend now only needs a sign-in to its tenant; kept for reference.
import { useRemoteTerminal, type UseRemoteTerminal } from "../RemoteTerminal/useRemoteTerminal";
import { useAzureTokenV2 } from "../../hooks/useAzureTokenV2";
import { useGaArtifacts } from "./useGaArtifacts";
import { isPlanBehind } from "../../logic/stage";
import { getVariableDisplayName } from "../../logic/variables";
import ViewLink from "../ViewLink/ViewLink";
import { getWorkflowRunUrl, getWorkflowUrl } from "../../logic/github";
import BaseCard from "../baseCard";
import FieldLabel from "../FieldLabel/FieldLabel";
import InfoTip from "../InfoTip/InfoTip";
import PermissionNotice from "./PermissionNotice";
import ErrorText from "../ErrorText/ErrorText";
import GaPlanDetail from "./GaPlanDetail";
import RemoteTerminal from "../RemoteTerminal/RemoteTerminal";
import AzureAccessCheck from "../AzureAccessCheck/AzureAccessCheck";
import CollapsiblePanel from "../CollapsiblePanel/CollapsiblePanel";
import FailureLog from "./FailureLog";
import type { AppContext } from "../../appContext";
import { useBaseGithubActionsMachine, type UseBaseGithubActions } from "./useBaseGithubActionsMachine";
import type { GaOperation } from "./useDeploymentPlan";

export type { CardEntrypointProps } from "../baseCard";

export interface BaseGithubActionsEntrypointProps {
  appCtx: AppContext;
  cardDef: GaCardDefinition;
}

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
            ? aws ? "Azure and AWS sign-in completed. The workflow will continue on its own." : "Azure sign-in completed. The workflow will continue on its own."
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

function checkPrerequisite(prereq: ActionPrereqDefinition, variableValues: Record<string, string>): boolean {
  switch (prereq.type) {
    case "var":
      return !!variableValues[prereq.key]?.trim();
    case "varGroup":
    case "cardVar":
      return prereq.keys.every((k) => !!variableValues[k]?.trim());
  }
}

function prereqLabel(prereq: ActionPrereqDefinition, variableValues: Record<string, string>): string {
  switch (prereq.type) {
    case "var": {
      const label = getVariableDisplayName(prereq.key);
      const val = variableValues[prereq.key]?.trim();
      return val ? `${label}: ${val}` : `${label} not set`;
    }
    case "varGroup":
      return prereq.label;
    case "cardVar": {
      const setCount = prereq.keys.filter((k) => !!variableValues[k]?.trim()).length;
      return setCount === prereq.keys.length ? `${prereq.label} configured` : `${prereq.label} (${setCount}/${prereq.keys.length} set)`;
    }
  }
}

function PrerequisiteStatusIcon({ met, changed }: { met: boolean; changed: boolean }) {
  if (met && changed) {
    return (
      <InfoTip label="Changed since last plan" description="This value differs from the last plan. Use Update plan before deploying.">
        <WarningAmberIcon aria-hidden="true" sx={{ typography: "caption", color: "warning.main", flexShrink: 0 }} />
      </InfoTip>
    );
  }
  return met ? (
    <CheckCircleIcon aria-hidden="true" sx={{ typography: "caption", color: "success.main", flexShrink: 0 }} />
  ) : (
    <RadioButtonUncheckedIcon aria-hidden="true" sx={{ typography: "caption", color: "text.disabled", flexShrink: 0 }} />
  );
}

function CardVarEditor({
  prereq,
  savedValues,
  deployedValues,
  account,
  repo,
  selectedEnv,
  onVariableConfirmed,
  idPrefix,
  githubSession,
}: {
  prereq: ActionPrereqCardVar;
  savedValues: Record<string, string>;
  deployedValues?: Record<string, string>;
  account: Account | null;
  repo: string;
  selectedEnv: GhEnv | null;
  onVariableConfirmed: (key: string, value: string) => void;
  idPrefix: string;
  githubSession?: GithubSession | null;
}) {
  const descriptionPrefix = useId();
  const [localValues, setLocalValues] = useState<Record<string, string>>(savedValues);
  const [upsertStatuses, setUpsertStatuses] = useState<{ key: string; status: "success" | "error"; error?: string }[]>([]);
  const [updating, setUpdating] = useState(false);
  const [prevSaved, setPrevSaved] = useState(savedValues);
  if (prevSaved !== savedValues) {
    setPrevSaved(savedValues);
    setLocalValues(savedValues);
    setUpsertStatuses([]);
  }

  const dirtyKeys = prereq.keys.filter((k) => (localValues[k] ?? "") !== (savedValues[k] ?? ""));
  const setDraftValue = (key: string, value: string) => {
    setLocalValues((prev) => ({ ...prev, [key]: value }));
    setUpsertStatuses((prev) => prev.filter((s) => s.key !== key));
  };
  const restoreSavedValue = (key: string) => {
    setLocalValues((prev) => ({ ...prev, [key]: savedValues[key] ?? "" }));
    setUpsertStatuses((prev) => prev.filter((s) => s.key !== key));
  };
  const saveDirtyVariables = async () => {
    if (!account || !repo || !selectedEnv || dirtyKeys.length === 0) return;
    setUpdating(true);
    const statuses: { key: string; status: "success" | "error"; error?: string }[] = [];
    for (const key of dirtyKeys) {
      const value = localValues[key] ?? "";
      const isNew = !savedValues[key];
      try {
        await (isNew ? createVariable : updateVariable)(account, repo, key, value, selectedEnv.name, githubSession);
        statuses.push({ key, status: "success" });
        onVariableConfirmed(key, value);
      } catch {
        console.error(`[BaseGithubActions ${idPrefix}] Failed to ${isNew ? "create" : "update"} variable "${key}"`, { error: { name: "UnexpectedError" } });
        statuses.push({ key, status: "error", error: "Update failed" });
      }
    }
    setUpsertStatuses(statuses);
    setUpdating(false);
  };

  return (
    <>
      {prereq.keys.map((key) => {
        const savedValue = savedValues[key] ?? "";
        const localValue = localValues[key] ?? "";
        const isDirty = localValue !== savedValue;
        const upsertStatus = upsertStatuses.find((status) => status.key === key);
        const isError = upsertStatus?.status === "error";
        const isDeployedDiff = deployedValues !== undefined && savedValue !== (deployedValues[key] ?? "");
        const description = prereq.descriptions?.[key];

        return (
          <Box key={key} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
            <PrerequisiteStatusIcon met={!!savedValue.trim()} changed={isDeployedDiff && !isDirty && !isError} />
            <FieldLabel htmlFor={`${idPrefix}-variable-${key}`} sx={{ mb: 0, minWidth: { xs: "8.5rem", sm: "11rem" }, flexShrink: 0 }}>
              {key}:
            </FieldLabel>
            <TextField
              id={`${idPrefix}-variable-${key}`}
              className="corpEditor"
              data-sensitive="true"
              error={isError}
              inputProps={{ "aria-describedby": description ? `${descriptionPrefix}-${key}` : undefined }}
              placeholder="not set"
              value={localValue}
              onChange={(event) => setDraftValue(key, event.target.value)}
              sx={{ flex: 1, minWidth: 0 }}
              InputProps={{
                endAdornment: (localValue || isDirty) ? (
                  <InputAdornment position="end" sx={{ gap: 0 }}>
                    {localValue && (
                      <IconButton aria-label={`Clear ${key}`} size="small" onClick={() => setDraftValue(key, "")} sx={{ p: 0.25, minWidth: 24, minHeight: 24 }}>
                        <ClearIcon sx={{ typography: "caption" }} />
                      </IconButton>
                    )}
                    {isDirty && (
                      <Tooltip title="Revert to saved value">
                        <IconButton aria-label={`Revert ${key} to saved value`} size="small" onClick={() => restoreSavedValue(key)} sx={{ p: 0.25, minWidth: 24, minHeight: 24 }}>
                          <UndoIcon sx={{ typography: "caption" }} />
                        </IconButton>
                      </Tooltip>
                    )}
                  </InputAdornment>
                ) : undefined,
              }}
            />
            {description && (
              <>
                <Box component="span" id={`${descriptionPrefix}-${key}`} className="visually-hidden">{description}</Box>
                <InfoTip label={`${key} information`} description={description}>
                  <InfoOutlinedIcon aria-hidden="true" sx={{ typography: "caption", color: "text.secondary" }} />
                </InfoTip>
              </>
            )}
            {isDeployedDiff && !isDirty && !isError && (
              <InfoTip label={`${key} differs from the last plan`} description={`Plan configured: ${deployedValues[key] || "(empty)"}`} sensitive>
                <WarningAmberIcon aria-hidden="true" sx={{ typography: "caption", color: "warning.main" }} />
              </InfoTip>
            )}
            {isError && <Typography color="error.main" role="alert">{upsertStatus.error ?? "Update failed"}</Typography>}
            {upsertStatus?.status === "success" && <Typography role="status" aria-live="polite" color="success.dark">just updated</Typography>}
          </Box>
        );
      })}
      <Box sx={{ mt: 1 }}>
        <Button
          onClick={saveDirtyVariables}
          disabled={updating || dirtyKeys.length === 0 || !selectedEnv}
          variant="contained"
          size="small"
        >
          {updating ? "Updating..." : dirtyKeys.length > 0 ? `Update ${dirtyKeys.length} variable${dirtyKeys.length !== 1 ? "s" : ""}` : "Update variables"}
        </Button>
      </Box>
    </>
  );
}

function relativeTime(unixSeconds: number): string {
  const diff = Date.now() - unixSeconds * 1000;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function RunStatusUpdateButton({
  onRun,
  running,
  countdown,
  disabled,
  label,
}: {
  onRun: () => Promise<void>;
  running: boolean;
  countdown: number;
  disabled: boolean;
  label: string;
}) {
  return (
    <Button
      onClick={() => void onRun()}
      disabled={disabled}
      variant="outlined"
      size="small"
      aria-busy={running}
      startIcon={running ? undefined : <PlayArrowIcon sx={{ typography: "body2" }} />}
      sx={{
        alignSelf: "flex-start",
        borderColor: "primary.light",
        color: "primary.dark",
        py: 0.55,
        px: 1.5,
        "&:hover": { borderColor: "primary.main", backgroundColor: "action.hover" },
        "&.Mui-disabled": { borderColor: "divider", color: "text.disabled" },
      }}
    >
      {running ? (
        <>
          <CircularProgress aria-label="Updating plan status" size={12} sx={{ mr: 1 }} />
          Running... {countdown >= 60 ? `${Math.ceil(countdown / 60)}m` : `${countdown}s`}
        </>
      ) : (
        label
      )}
    </Button>
  );
}

// The current or last run, else the workflow page before anything has run.
function WorkflowLink({ kind, repoFullName, workflowId, operation, lastRunId }: {
  kind: "plan" | "deploy";
  repoFullName: string;
  workflowId: string;
  operation: GaOperation;
  lastRunId?: string;
}) {
  const tracked = operation.state !== "idle" && operation.kind === kind ? operation : null;
  const running = tracked?.state === "active";
  const runId = running ? tracked.runId : tracked?.runId ?? lastRunId;
  return (
    <ViewLink
      href={runId ? getWorkflowRunUrl(repoFullName, runId) : getWorkflowUrl(repoFullName, workflowId)}
      label={!runId ? `Open ${kind} workflow in GitHub` : `Open ${running ? "current" : "latest"} ${kind} workflow run`}
    />
  );
}


function BaseGithubActionsContent({ baseCardContext, privateContext }: UseBaseGithubActions) {
  const {
    appContext,
    cardDef,
    report,
    latestSha,
    actionPrereqAssessment,
    planPermissions,
    deployDisabled,
    deployedEnv,
    variableValues,
    account,
    repoName,
    selectedEnv,
    onVariableConfirmed,
    trackDeploy,
    onPlanSummary,
    onRunStatusUpdate,
    statusUpdateRunning,
    statusUpdateCountdown,
    statusUpdateDisabled,
    operation,
    runError,
    branchError,
    retryBranches,
    reportsError,
    retryReports,
    planEnvironmentStatus,
    retryPlanEnvironment,
    githubSession,
    githubSessionKey,
    managementAccess,
    planAccess,
    planAppError,
    providers,
  } = privateContext;
  const { cardId } = baseCardContext;
  const [planOutputOpen, setPlanOutputOpen] = useState(false);

  const accessError = managementAccess?.status === "error";
  const runningDeployId = operation.state === "active" && operation.kind === "deploy" ? operation.runId : undefined;

  const {
    readPlan,
    readPlanPending,
    readPlanError,
    readPlanLog,
    readPlanLogPending,
    readDeployLog,
    readDeployLogPending,
    currentStep,
  } = useGaArtifacts({ account, repoName, report, readingDuringStatusUpdate: statusUpdateRunning, runningDeployId, githubSession, githubSessionKey });
  useEffect(() => {
    if (readPlan) onPlanSummary(readPlan.summary);
  }, [onPlanSummary, readPlan]);

  // Prerequisites status changed: reset the panel to its default state.
  const prerequisiteState = `${actionPrereqAssessment.missing.length}:${actionPrereqAssessment.changed.length}`;
  const [prerequisitesPanel, setPrerequisitesPanel] = useState<{ state: string; open: boolean } | null>(null);
  if (prerequisitesPanel?.state !== prerequisiteState) {
    setPrerequisitesPanel({ state: prerequisiteState, open: prerequisiteState !== "0:0" });
  }
  const prerequisitesOpen = prerequisitesPanel?.open ?? false;

  const { getAzureToken } = useAzureTokenV2(appContext, "azure_login_v2", !baseCardContext.unmetCardPrerequisites?.length);
  const coreInfra = appContext.cards.core_infra_v2;
  const remoteTerminal = useRemoteTerminal({
    apiUrl: coreInfra?.initialised ? coreInfra.apiUrl : undefined,
    account,
    repoName,
    workflowId: cardDef.deployWorkflowId,
    dir: cardDef.dir,
    planRunId: report.runId,
    selectedEnv,
    activeRunId: runningDeployId,
    githubSession,
    getAzureToken,
  });
  // Deploying is both halves: the terminal dispatches the run and carries the sign-in, then
  // trackDeploy starts polling for the report it will eventually record.
  const onDeploy =
    trackDeploy &&
    (() => trackDeploy(async (isCurrent, onDispatched) => {
      if (managementAccess) {
        if (managementAccess.status !== "ready") return false;
        try {
          await managementAccess.check();
        } catch {
          // The access hook displays the verification failure and offers a recheck.
          return false;
        }
      }
      if (!isCurrent()) return false;
      return remoteTerminal.start(isCurrent, onDispatched);
    }));

  // Keep actions gated by card-level prerequisites even when force-unlocked.
  const prerequisitesMet = !baseCardContext.unmetCardPrerequisites?.length;
  const hasDetails = report.status === "success" && !!report.planJsonId && report.planJsonUrl !== "";
  const repoFullName = account && repoName ? `${account.login}/${repoName}` : null;
  const loginComplete = remoteTerminal.status === "closed" && remoteTerminal.outcome === "completed"
    && remoteTerminal.loggedIn.includes("azure") && !remoteTerminal.error;

  const renderOperationIntro = () => (
    <Box>
      <Typography variant="body1" color="text.secondary">
        {cardDef.description ?? "This card allows you to manage the deployment: " + cardDef.label}
      </Typography>
      {currentStep && <Typography variant="body2" role="status">Current step: {currentStep}</Typography>}
      <TerminalFeedback session={remoteTerminal} loginComplete={loginComplete} workflowRunning={operation.state === "active" && operation.kind === "deploy"} />
      {remoteTerminal.canStop && <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Button className="remote-terminal-end" variant="outlined" aria-label="End terminal session" onClick={remoteTerminal.stop} size="small">End session</Button>
      </Box>}
      {!loginComplete && <RemoteTerminal session={remoteTerminal} />}
    </Box>
  );
  const accessNotice = managementAccess && (managementAccess.status === "checking" || managementAccess.status === "warning" || accessError)
    ? <AzureAccessCheck access={managementAccess} resourceAccess errorStyle />
    : undefined;
  const managementProviders = managementAccess?.status === "warning" && managementAccess.registerProviders
    ? managementAccess.unregisteredProviders.map((name) => name.toLowerCase()) : [];
  const planProviders = providers?.unregistered.filter((name) => !managementProviders.includes(name.toLowerCase())) ?? [];

  const renderPrerequisitesSection = () => {
    const cardPrereqIds = cardDef.cardPrereqIds;
    const actionPrereqDefs = cardDef.actionPrereqDefs;

    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {/* Card-level prerequisites: show blocking status */}
        {cardPrereqIds.length > 0 && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Typography variant="caption" sx={{ fontWeight: "medium", color: "text.secondary" }}>
              Requires
            </Typography>
            {cardPrereqIds.map((prerequisiteId) => {
              const prerequisite = appContext.cards[prerequisiteId];
              const met = !!prerequisite?.initialised && prerequisite.currentBaseCardStatus === "complete";
              return (
                <Box key={`${cardDef.dir}-${prerequisiteId}`} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
                  <PrerequisiteStatusIcon met={met} changed={false} />
                  <Typography color={met ? "text.secondary" : "text.muted"} sx={{ flex: 1 }}>
                    {prerequisite?.initialised ? prerequisite.title : prerequisiteId}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        )}

        {/* Action prerequisites: variables and permissions, collapsible */}
        {actionPrereqDefs.length > 0 && (
          <CollapsiblePanel label="Prerequisites" id={`${cardId}-action-prerequisites`} open={prerequisitesOpen} onToggle={() => setPrerequisitesPanel((panel) => panel && { ...panel, open: !panel.open })} stage>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
              {actionPrereqDefs.map((prerequisite, index) => {
                if (prerequisite.type === "varGroup") {
                  return prerequisite.keys.map((key) => {
                    const value = variableValues[key]?.trim() ?? "";
                    const changed = deployedEnv != null && (variableValues[key] ?? "") !== (deployedEnv[key] ?? "");
                    return (
                      <Box key={`${cardDef.dir}-${key}`} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
                        <PrerequisiteStatusIcon met={!!value} changed={changed} />
                        <Typography data-sensitive="true" color={value ? "text.secondary" : "text.muted"} sx={{ wordBreak: "break-all" }}>
                          {key}: {value || "not set"}
                        </Typography>
                      </Box>
                    );
                  });
                }
                if (prerequisite.type === "cardVar") {
                  return (
                    <CardVarEditor
                      key={`${cardDef.dir}-${index}`}
                      prereq={prerequisite}
                      savedValues={variableValues}
                      deployedValues={deployedEnv ?? undefined}
                      account={account}
                      repo={repoName}
                      selectedEnv={selectedEnv}
                      onVariableConfirmed={onVariableConfirmed}
                      idPrefix={cardId}
                      githubSession={githubSession}
                    />
                  );
                }
                const met = checkPrerequisite(prerequisite, variableValues);
                const changed = prerequisite.type === "var" && deployedEnv != null && (variableValues[prerequisite.key] ?? "") !== (deployedEnv[prerequisite.key] ?? "");
                return (
                  <Box key={`${cardDef.dir}-${index}`} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
                    <PrerequisiteStatusIcon met={met} changed={changed} />
                    <Typography color={met ? "text.secondary" : "text.muted"} sx={{ flex: 1 }}>
                      {prereqLabel(prerequisite, variableValues)}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </CollapsiblePanel>
        )}
      </Box>
    );
  };

  const renderPlanControls = () => (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
      <Typography color="text.secondary">Run GitHub Actions to generate a plan. This does not deploy changes.</Typography>
      <RunStatusUpdateButton
        onRun={onRunStatusUpdate}
        running={statusUpdateRunning}
        countdown={statusUpdateCountdown}
        disabled={statusUpdateDisabled}
        label={report.runId ? "Update plan" : "Create plan"}
      />
      {runError && <ErrorText>{runError}</ErrorText>}
      {branchError && (
        <>
          <ErrorText>Unable to load repository branches</ErrorText>
          <Button size="small" variant="outlined" onClick={retryBranches}>Retry loading repository branches</Button>
        </>
      )}
      {reportsError && (
        <>
          <ErrorText>Unable to load GitHub Actions reports. Recheck the reports before continuing.</ErrorText>
          <Button size="small" variant="outlined" onClick={retryReports}>Recheck reports</Button>
        </>
      )}
      {planAppError && <ErrorText>{planAppError}</ErrorText>}
      {planAccess && <AzureAccessCheck access={planAccess} resourceAccess errorStyle />}
      {planAccess?.status === "idle" && !planAppError && <Typography role="status">Checking plan app access...</Typography>}
      {providers?.status === "checking" && <Typography role="status">Checking Azure resource providers...</Typography>}
      {providers && (providers.status === "error" || (providers.status === "unregistered" && planProviders.length > 0)) && (
        <WarningNotice
          tone={!providers.error && providers.unregistered.length ? "info" : "warning"}
          message={providers.error ?? `Register these Azure resource providers before planning: ${planProviders.join(", ")}.`}
        >
          <Button
            size="small"
            variant={providers.unregistered.length ? "contained" : "outlined"}
            onClick={() => void (providers.unregistered.length ? providers.register() : providers.retry())}
            disabled={providers.registering}
            aria-busy={providers.registering}
            sx={{ alignSelf: "flex-start", minWidth: 0, px: 1 }}
          >
            {providers.registering ? "Registering..." : providers.unregistered.length ? "Register providers" : "Recheck providers"}
          </Button>
        </WarningNotice>
      )}
      {!planPermissions.ready && (
        <PermissionNotice
          missing={planPermissions.missing}
          error={planPermissions.error}
          granting={planPermissions.granting}
          onGrant={planPermissions.grant}
        />
      )}
    </Box>
  );

  const renderPlanOutput = () => {
    if (report.status !== "failed" || !report.planLogId) return null;
    return (
      <Box>
        <ButtonBase
          disableRipple
          onClick={() => setPlanOutputOpen((open) => !open)}
          aria-expanded={planOutputOpen}
          aria-controls={`${cardId}-plan-output`}
          sx={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            userSelect: "none",
            py: 0.25,
            "&:hover .plan-output-toggle-label, &:focus-visible .plan-output-toggle-label": { color: "primary.main" },
            "&:hover .plan-output-toggle-line, &:focus-visible .plan-output-toggle-line": { backgroundColor: "primary.main" },
            "&:hover .plan-output-toggle-icon, &:focus-visible .plan-output-toggle-icon": { color: "primary.main" },
          }}
        >
          <Box className="plan-output-toggle-line" sx={{ flex: 1, height: "1px", backgroundColor: "divider", transition: "background-color 0.2s" }} />
          <Typography className="plan-output-toggle-label" sx={{ typography: "body1", color: "text.muted", whiteSpace: "nowrap", transition: "color 0.2s" }}>
            {planOutputOpen ? "hide result" : "view result"}
          </Typography>
          <KeyboardArrowDownIcon
            className="plan-output-toggle-icon"
            sx={{ typography: "body2", color: "text.muted", transform: planOutputOpen ? "rotate(180deg)" : "none", transition: "color 0.2s, transform 0.2s" }}
            aria-hidden="true"
          />
          <Box className="plan-output-toggle-line" sx={{ flex: 1, height: "1px", backgroundColor: "divider", transition: "background-color 0.2s" }} />
        </ButtonBase>
        <Collapse in={planOutputOpen} timeout={300}>
          <Box id={`${cardId}-plan-output`} role="region" aria-label="Plan output">
            <FailureLog fetched={!readPlanLogPending} text={readPlanLog} />
          </Box>
        </Collapse>
      </Box>
    );
  };

  const renderPlanSection = () => {
    if (!prerequisitesMet) return null;
    return (
      <Box role="region" aria-label="Plan" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {renderPlanControls()}
        {report.status === "success" && planEnvironmentStatus !== "ready" && (
          <Box role="status">
            {planEnvironmentStatus === "pending"
              ? "Checking the plan inputs..."
              : planEnvironmentStatus === "error"
                ? "Couldn't read the saved plan inputs. Recheck them before deploying."
                : "Saved plan inputs are unavailable. Update the plan before deploying."}
            {planEnvironmentStatus === "error" && (
              <Button size="small" variant="outlined" onClick={retryPlanEnvironment}>Recheck plan inputs</Button>
            )}
          </Box>
        )}
        {(hasDetails || accessNotice) && (
          <GaPlanDetail
            items={readPlan?.items ?? []}
            summary={readPlan?.summary ?? { create: 0, update: 0, delete: 0, replace: 0 }}
            loading={hasDetails && readPlanPending}
            error={readPlanError}
            planAvailable={hasDetails}
            accessNotice={accessNotice}
            accessError={accessError}
            onDeploy={onDeploy}
            deployDisabled={deployDisabled || (managementAccess != null && managementAccess.status !== "ready")}
            behind={isPlanBehind(report, latestSha)}
            planSha={report.planSha}
            latestSha={latestSha}
          />
        )}
        {!hasDetails && !reportsError && (
          <Typography color={report.status === "failed" ? "error.main" : "text.disabled"} role="status">
            {report.status === "failed"
              ? "The plan failed. Check the GitHub Actions run for errors, then create a new plan."
              : report.status === "pending"
                ? "No plan is available yet. Create a plan to review changes."
                : "Plan details are unavailable. Create a new plan to review changes."}
          </Typography>
        )}
        {renderPlanOutput()}
      </Box>
    );
  };

  const renderLastDeployment = () => {
    if (!report.deployedAt && !report.deployStatus) return null;
    const statusIcon = report.deployStatus === "success"
      ? <CheckCircleIcon aria-hidden="true" sx={{ typography: "caption", color: "success.main", flexShrink: 0 }} />
      : report.deployStatus === "cancelled"
        ? <BlockIcon aria-hidden="true" sx={{ typography: "caption", color: "text.muted", flexShrink: 0 }} />
        : report.deployStatus === "failed"
          ? <WarningAmberIcon aria-hidden="true" sx={{ typography: "caption", color: "error.main", flexShrink: 0 }} />
          : null;
    return (
      <Box>
        <Typography variant="sectionLabel" sx={{ mb: 0.75 }}>Last Deploy</Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {statusIcon}
          {report.deployedAt && <Typography color="text.secondary">{relativeTime(report.deployedAt)}</Typography>}
          {repoFullName && report.deployRunId && (
            <ViewLink href={getWorkflowRunUrl(repoFullName, report.deployRunId)} label="Open deployment run in GitHub" />
          )}
        </Box>
        <Box sx={{ pl: "21px" }}>
          {report.deployStatus === "cancelled" && <Typography color="text.muted">Cancelled</Typography>}
          {report.deployStatus === "failed" && <FailureLog fetched={!readDeployLogPending} text={readDeployLog} />}
        </Box>
      </Box>
    );
  };

  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={appContext} privateContext={privateContext}
      ribbonButtonsPanel={repoFullName && <>
        <WorkflowLink kind="plan" repoFullName={repoFullName} workflowId={cardDef.workflowId} operation={operation} lastRunId={report.runId} />
        <WorkflowLink kind="deploy" repoFullName={repoFullName} workflowId={cardDef.deployWorkflowId} operation={operation} lastRunId={report.deployRunId} />
      </>}
      blockedIntro={renderOperationIntro()}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {renderOperationIntro()}
        {renderPrerequisitesSection()}
        {renderPlanSection()}
        {renderLastDeployment()}
      </Box>
    </BaseCard>
  );
}

// Every deploy runs in the remote terminal, so every card checks access.
export default function BaseGithubActions({ appCtx, cardDef }: BaseGithubActionsEntrypointProps) {
  const card = useBaseGithubActionsMachine(appCtx, cardDef);
  return <BaseGithubActionsContent baseCardContext={card.baseCardContext} privateContext={card.privateContext} />;
}
