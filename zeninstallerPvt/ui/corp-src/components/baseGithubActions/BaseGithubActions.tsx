/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useId, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Collapse, IconButton, InputAdornment, ListItemIcon, ListItemText, Menu, MenuItem, TextField, Tooltip, Typography } from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import BlockIcon from "@mui/icons-material/Block";
import ClearIcon from "@mui/icons-material/Clear";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import UndoIcon from "@mui/icons-material/Undo";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import type {
  Account,
  AzureAccount,
  CardChrome,
  CardId,
  CardStatus,
  GhEnv,
  PlanSummary,
  Prerequisite,
  PrerequisiteStageVar,
  Stage,
  StageDefinition,
} from "./types";
import { createVariable, updateVariable } from "./api";
import type { GithubSession } from "./api";
import { useAzurePermissions } from "../../hooks/util/useAzurePermissions";
import type { CardResourceAccess } from "../../hooks/util/useAzureCardAccess";
import type { UnregisteredProviders } from "../../hooks/util/useProviderRegistration";
import WarningNotice from "../WarningNotice";
import Caption from "../Caption";
// import { getApiStorageAccountName, getWebPubSubName } from "../../logic/naming"; // Deprecated: the terminal backend now only needs a sign-in to its tenant; kept for reference.
import { useRemoteTerminal } from "../RemoteTerminal/useRemoteTerminal";
import { useGaArtifacts } from "./useGaArtifacts";
import { assessPrerequisites, isPlanBehind, type PrerequisiteAssessment } from "../../logic/stage";
import { getVariableDisplayName } from "../../logic/variables";
import ViewLink from "../ViewLink";
import { getWorkflowRunUrl } from "../../logic/github";
import BaseCard from "../baseCard";
import type { BaseCardContext, Lifecycle } from "../basecardlifecycle";
import FieldLabel from "../FieldLabel";
import InfoTip from "../InfoTip";
import PermissionNotice from "./PermissionNotice";
import ErrorText from "../ErrorText";
import GaPlanDetail from "./GaPlanDetail";
import RemoteTerminal from "../RemoteTerminal/RemoteTerminal";
import AzureAccessCheck from "../AzureAccessCheck";
import CollapsiblePanel from "../CollapsiblePanel";
import type { StageOperation } from "./useDeploymentPlan";
import FailureLog from "./FailureLog";
import type { AppContext } from "../../appContext";
import { useBaseGithubActionsAccess } from "./useBaseGithubActionsAccess";

export interface BaseGithubActionsEntrypointProps {
  appCtx: AppContext;
  card: CardChrome;
  stageDef: StageDefinition;
  stage: Stage;
  prerequisiteAssessment?: PrerequisiteAssessment;
  latestSha?: string;
  deployDisabled: boolean;
  deployedEnv: Record<string, string> | null;
  variableValues: Record<string, string>;
  cardStatus: Record<CardId, CardStatus>;
  account: Account | null;
  repoName: string;
  selectedEnv: GhEnv | null;
  onVariableConfirmed: (key: string, value: string) => void;
  trackDeploy?: (start: (isCurrent: () => boolean) => Promise<boolean>) => Promise<void>;
  onPlanSummary: (s: PlanSummary) => void;
  onRunStatusUpdate: () => Promise<void>;
  statusUpdateRunning: boolean;
  statusUpdateCountdown: number;
  statusUpdateDisabled: boolean;
  runError: string | null;
  azureAccount: AzureAccount | null;
  operation: StageOperation;
  githubSession?: GithubSession | null;
  githubSessionKey?: string | null;
}

const cardId = "base_github_actions";

function formatError(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) {
    console.error(`[${cardId}] Error:`, error);
    return "An error occurred. Check the console for details.";
  }
  console.error(`[${cardId}] Unknown error:`, error);
  return "An unexpected error occurred.";
}

function checkPrerequisite(prereq: Prerequisite, cardStatus: Record<CardId, CardStatus>, variableValues: Record<string, string>): boolean {
  switch (prereq.type) {
    case "card":
      return cardStatus[prereq.cardId] === "complete";
    case "var":
      return !!variableValues[prereq.key]?.trim();
    case "varGroup":
    case "stageVar":
      return prereq.keys.every((k) => !!variableValues[k]?.trim());
  }
}

function prereqLabel(prereq: Prerequisite, variableValues: Record<string, string>): string {
  switch (prereq.type) {
    case "card":
      return prereq.cardId;
    case "var": {
      const label = getVariableDisplayName(prereq.key);
      const val = variableValues[prereq.key]?.trim();
      return val ? `${label}: ${val}` : `${label} not set`;
    }
    case "varGroup":
      return prereq.label;
    case "stageVar": {
      const setCount = prereq.keys.filter((k) => !!variableValues[k]?.trim()).length;
      return setCount === prereq.keys.length ? `${prereq.label} configured` : `${prereq.label} (${setCount}/${prereq.keys.length} set)`;
    }
  }
}

function PrerequisiteStatusIcon({ met, changed }: { met: boolean; changed: boolean }) {
  if (met && changed) {
    return (
      <InfoTip label="Changed since last plan" description="This value differs from the last plan. Refresh the plan before deploying.">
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

function StageVarEditor({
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
  prereq: PrerequisiteStageVar;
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
      } catch (e) {
        console.error(`[${cardId}] Failed to ${isNew ? "create" : "update"} variable "${key}":`, e);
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
  label = "Get Updated Plan",
}: {
  onRun: () => Promise<void>;
  running: boolean;
  countdown: number;
  disabled: boolean;
  label?: string;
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

type Props = BaseGithubActionsEntrypointProps;

function Action({ repoFullName, runId }: { repoFullName: string | null; runId?: string }) {
  if (!repoFullName || !runId) return null;
  return <ViewLink href={getWorkflowRunUrl(repoFullName, runId)} label="Open plan run in GitHub" />;
}

function toBaseCardLifecycle(card: CardChrome, accessError: boolean): Lifecycle {
  if (card.locked) return "blocked";
  if (accessError || card.status === "error" || card.status === "unavailable") return "error";
  if (card.status === "loading") return "loading";
  if (card.status === "complete") return "complete";
  if (card.status === "warning") return "action";
  return "ready";
}

function BaseGithubActionsContent({
  card,
  stageDef,
  stage,
  prerequisiteAssessment,
  latestSha,
  deployDisabled,
  deployedEnv,
  variableValues,
  cardStatus,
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
  runError,
  azureAccount,
  operation,
  githubSession,
  githubSessionKey,
  managementAccess,
  planAccess,
  planAppError,
  providers,
}: Props & { managementAccess?: CardResourceAccess; planAccess?: CardResourceAccess; planAppError?: string; providers?: UnregisteredProviders }) {
  const [prerequisitesOpen, setPrerequisitesOpen] = useState(false);
  const [planOutputOpen, setPlanOutputOpen] = useState(false);
  const [prevPrerequisiteState, setPrevPrerequisiteState] = useState<{ blocked: boolean; changed: number } | null>(null);
  const [showCardInfo, setShowCardInfo] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ mouseX: number; mouseY: number } | null>(null);
  const {
    readPlan,
    readPlanPending,
    readPlanError,
    readPlanLog,
    readPlanLogPending,
    readDeployLog,
    readDeployLogPending,
  } = useGaArtifacts({ account, repoName, stage, readingDuringStatusUpdate: statusUpdateRunning, githubSession, githubSessionKey });
  useEffect(() => {
    if (readPlan) onPlanSummary(readPlan.summary);
  }, [onPlanSummary, readPlan]);

  // Auto-expand prerequisites panel when there are outstanding actions (blocked or changed),
  // reset when status changes per card design rules.
  // Keep prerequisites calculated here for proper scoping.
  const prerequisites = prerequisiteAssessment ?? assessPrerequisites(stageDef.prerequisites, variableValues, cardStatus, deployedEnv);
  const currentState = { blocked: prerequisites.blocked, changed: prerequisites.changed.length };
  useEffect(() => {
    if (!prevPrerequisiteState || prevPrerequisiteState.blocked !== currentState.blocked || prevPrerequisiteState.changed !== currentState.changed) {
      // Prerequisites status changed: reset panel to its default state
      const hasOutstandingActions = currentState.blocked || currentState.changed > 0;
      setPrerequisitesOpen(hasOutstandingActions);
      setPrevPrerequisiteState(currentState);
    }
  }, [currentState.blocked, currentState.changed, prevPrerequisiteState]);

  // One instance per card. The permissions come straight from this stage's definition, so there
  // is no shared pending flag to leak and no union of every stage's permissions to over-grant.
  const planPermissions = useAzurePermissions({
    azureAccount,
    spClientId: variableValues.AZURE_PLAN_CLIENT_ID ?? "",
    tenantId: variableValues.AZURE_TENANT_ID || undefined,
    permissions: stageDef.planPermissions,
  });
  const remoteTerminal = useRemoteTerminal({
    account,
    repoName,
    workflowId: stageDef.deployWorkflowId,
    dir: stageDef.dir,
    planRunId: stage.runId,
    selectedEnv,
    githubSession,
  });
  // Deploying is both halves: the terminal dispatches the run and carries the sign-in, then
  // trackDeploy starts polling for the report it will eventually record.
  const onDeploy =
    trackDeploy &&
    (() => trackDeploy(async (isCurrent) => {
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
      return remoteTerminal.start(isCurrent);
    }));

  // Keep plan and deployment controls gated by the same live prerequisite state as the summary.
  const prerequisitesMet = !prerequisites.blocked;
  const canRefreshPrerequisites = prerequisites.changed.length > 0 && prerequisites.missing.length === 0 && prerequisites.incomplete.length === 0;
  const hasDetails = stage.status === "success" && !!stage.planJsonId && stage.planJsonUrl !== "";
  const repoFullName = account && repoName ? `${account.login}/${repoName}` : null;

  const renderOperationIntro = () => (
    <Box>
      <Typography variant="body1" color="text.secondary">
        {stageDef.description ?? "This card allows you to manage the deployment of this stage: " + stageDef.label}
      </Typography>
      <RemoteTerminal session={remoteTerminal} />
    </Box>
  );
  const accessError = managementAccess?.status === "error";
  const accessNotice = managementAccess && (managementAccess.status === "checking" || managementAccess.status === "warning" || accessError)
    ? <AzureAccessCheck access={managementAccess} resourceAccess errorStyle />
    : undefined;

  const renderPrerequisitesSection = () => (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {stageDef.prerequisites.length > 0 && (
        <CollapsiblePanel label="Prerequisites" id={`${card.cardId}-prerequisites`} open={prerequisitesOpen} onToggle={() => setPrerequisitesOpen((open) => !open)} stage>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            {stageDef.prerequisites.map((prerequisite, index) => {
              if (prerequisite.type === "varGroup") {
                return prerequisite.keys.map((key) => {
                  const value = variableValues[key]?.trim() ?? "";
                  const changed = deployedEnv != null && (variableValues[key] ?? "") !== (deployedEnv[key] ?? "");
                  return (
                    <Box key={`${stageDef.dir}-${key}`} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
                      <PrerequisiteStatusIcon met={!!value} changed={changed} />
                      <Typography data-sensitive="true" color={value ? "text.secondary" : "text.muted"} sx={{ wordBreak: "break-all" }}>
                        {key}: {value || "not set"}
                      </Typography>
                    </Box>
                  );
                });
              }
              if (prerequisite.type === "stageVar") {
                return (
                  <StageVarEditor
                    key={`${stageDef.dir}-${index}`}
                    prereq={prerequisite}
                    savedValues={variableValues}
                    deployedValues={deployedEnv ?? undefined}
                    account={account}
                    repo={repoName}
                    selectedEnv={selectedEnv}
                    onVariableConfirmed={onVariableConfirmed}
                    idPrefix={card.cardId}
                    githubSession={githubSession}
                  />
                );
              }
              const met = checkPrerequisite(prerequisite, cardStatus, variableValues);
              const changed = prerequisite.type === "var" && deployedEnv != null && (variableValues[prerequisite.key] ?? "") !== (deployedEnv[prerequisite.key] ?? "");
              return (
                <Box key={`${stageDef.dir}-${index}`} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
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
      {canRefreshPrerequisites && (
        <Box role="group" aria-label="Refresh changed prerequisites" sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          <RunStatusUpdateButton
            onRun={onRunStatusUpdate}
            running={statusUpdateRunning}
            countdown={statusUpdateCountdown}
            disabled={statusUpdateDisabled}
            label="Refresh plan"
          />
          {runError && <ErrorText>{runError}</ErrorText>}
        </Box>
      )}
    </Box>
  );

  const planRefreshBlocked = statusUpdateDisabled
    || !!planPermissions.missing?.length
    || planAccess?.status === "error"
    || !!planAppError
    || (!!providers && providers.status !== "ready" && providers.status !== "idle");

  const renderPlanControls = () => (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
      <RunStatusUpdateButton
        onRun={onRunStatusUpdate}
        running={statusUpdateRunning}
        countdown={statusUpdateCountdown}
        disabled={planRefreshBlocked}
      />
      {runError && <ErrorText>{runError}</ErrorText>}
      {planAppError && <ErrorText>{planAppError}</ErrorText>}
      {planAccess && <AzureAccessCheck access={planAccess} resourceAccess errorStyle />}
      {providers && (providers.status === "unregistered" || providers.status === "error") && !managementAccess?.unregisteredProviders.length && (
        <WarningNotice message={providers.error ?? "These Azure resource providers aren't registered yet. Terraform registers them when every plan starts, and the plan app can't, so planning is blocked until they are registered."}>
          {!!providers.unregistered.length && <Caption>{providers.unregistered.join(", ")}</Caption>}
          <Button
            size="small"
            variant="outlined"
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
    if (stage.status !== "failed" || !stage.planLogId) return null;
    return (
      <Box>
        <ButtonBase
          disableRipple
          onClick={() => setPlanOutputOpen((open) => !open)}
          aria-expanded={planOutputOpen}
          aria-controls={`${card.cardId}-plan-output`}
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
          <Box id={`${card.cardId}-plan-output`} role="region" aria-label="Plan output">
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
            stagesStale={deployDisabled || (managementAccess != null && managementAccess.status !== "ready")}
            behind={isPlanBehind(stage, latestSha)}
            planSha={stage.planSha}
            latestSha={latestSha}
          />
        )}
        {!hasDetails && stage.status !== "pending" && (
          <Typography color={stage.status === "failed" ? "error.main" : "text.disabled"} role="status">
            No plan is available for this stage. Check the GitHub Actions run for errors, then create a new plan.
          </Typography>
        )}
        {renderPlanOutput()}
      </Box>
    );
  };

  const renderLastDeployment = () => {
    if (!stage.deployedAt && !stage.deployStatus) return null;
    const statusIcon = stage.deployStatus === "success"
      ? <CheckCircleIcon aria-hidden="true" sx={{ typography: "caption", color: "success.main", flexShrink: 0 }} />
      : stage.deployStatus === "cancelled"
        ? <BlockIcon aria-hidden="true" sx={{ typography: "caption", color: "text.muted", flexShrink: 0 }} />
        : stage.deployStatus === "failed"
          ? <WarningAmberIcon aria-hidden="true" sx={{ typography: "caption", color: "error.main", flexShrink: 0 }} />
          : null;
    return (
      <Box>
        <Typography variant="sectionLabel" sx={{ mb: 0.75 }}>Last Deploy</Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {statusIcon}
          {stage.deployedAt && <Typography color="text.secondary">{relativeTime(stage.deployedAt)}</Typography>}
          {repoFullName && stage.deployRunId && (
            <ViewLink href={getWorkflowRunUrl(repoFullName, stage.deployRunId)} label="Open deployment run in GitHub" />
          )}
        </Box>
        <Box sx={{ pl: "21px" }}>
          {stage.deployStatus === "cancelled" && <Typography color="text.muted">Cancelled</Typography>}
          {stage.deployStatus === "failed" && <FailureLog fetched={!readDeployLogPending} text={readDeployLog} />}
        </Box>
      </Box>
    );
  };

  const renderCardInfo = () => showCardInfo ? (
    <>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.25 }}>
        Card ID: {card.cardId}
      </Typography>
      <Box sx={{ p: 2, border: "1px solid", borderColor: "divider", borderRadius: 1, bgcolor: "background.paper" }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          State diagram placeholder
        </Typography>
        <Typography variant="caption" color="text.disabled">
          Deployment state machine visualization coming soon
        </Typography>
      </Box>
    </>
  ) : null;

  const lifecycle = toBaseCardLifecycle(card, accessError);
  const baseCardContext: BaseCardContext = {
    cardId: card.cardId as BaseCardContext["cardId"],
    title: stageDef.label,
    lifecycle,
    prerequisiteIds: card.requirements.map(({ target }) => target) as BaseCardContext["prerequisiteIds"],
    unmetCardPrerequisites: lifecycle === "blocked"
      ? card.requirements.map(({ target }) => target) as BaseCardContext["unmetCardPrerequisites"]
      : [],
    summary: !card.locked && !card.unavailable && accessError ? "Insufficient permissions to deploy" : card.summary,
  };

  return (
    <>
      <Box
        onContextMenu={card.expanded ? (event) => {
          event.preventDefault();
          setContextMenu({ mouseX: event.clientX + 2, mouseY: event.clientY - 6 });
        } : undefined}
      >
        <BaseCard
          baseCardContext={baseCardContext}
          expanded={card.expanded}
          onToggle={card.onToggle}
          action={!card.locked && !card.unavailable
            ? <Action repoFullName={repoFullName} runId={stage.runId} />
            : undefined}
          blockedIntro={renderOperationIntro()}
          blockedContent={(
            <>
              <Typography sx={{ typography: "body1", color: "text.secondary" }}>
                Complete these setup steps first.
              </Typography>
              {card.requirements.map((requirement) => (
                <Typography
                  key={requirement.target}
                  className="req-label"
                  component="button"
                  type="button"
                  onClick={() => card.onRequirementClick(requirement.target)}
                  sx={{
                    alignSelf: "flex-start",
                    fontWeight: 500,
                    color: "primary.main",
                    border: 0,
                    p: 0,
                    background: "none",
                    cursor: "pointer",
                  }}
                >
                  {requirement.label}
                </Typography>
              ))}
            </>
          )}
        >
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {renderCardInfo()}
            {renderOperationIntro()}
            {renderPrerequisitesSection()}
            {renderPlanSection()}
            {renderLastDeployment()}
          </Box>
        </BaseCard>
      </Box>
      <Menu
        open={contextMenu !== null}
        onClose={() => setContextMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={contextMenu ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined}
      >
        <MenuItem
          role="menuitemcheckbox"
          aria-checked={showCardInfo}
          onClick={() => {
            setShowCardInfo((visible) => !visible);
            setContextMenu(null);
          }}
        >
          <ListItemIcon>
            {showCardInfo ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
          </ListItemIcon>
          <ListItemText>{showCardInfo ? "Hide card info" : "Show card info"}</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}

function ArmBaseGithubActions(props: Props) {
  const { stageDef, variableValues, azureAccount } = props;
  const accessContext = useBaseGithubActionsAccess({
    stageDef,
    variableValues,
    azureAccount,
  });
  return <BaseGithubActionsContent {...props} {...accessContext} />;
}

// Every deploy runs in the remote terminal, so every stage checks access.
export default function BaseGithubActions(props: Props) {
  return <ArmBaseGithubActions {...props} />;
}
