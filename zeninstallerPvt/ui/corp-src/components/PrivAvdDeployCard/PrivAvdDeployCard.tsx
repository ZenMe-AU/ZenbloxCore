/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useId, useImperativeHandle, useState, type ReactNode, type Ref } from "react";
import { Alert, Box, Button, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import BlockIcon from "@mui/icons-material/Block";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { getAzureResourceUrl } from "../../logic/consoleUrls";
import { getWorkflowRunUrl } from "../../logic/github";
import CollapsiblePanel from "../CollapsiblePanel/CollapsiblePanel";
import ExternalLink from "../ExternalLink/ExternalLink";
import ErrorText from "../ErrorText/ErrorText";
import ViewLink from "../ViewLink/ViewLink";
import RefreshButton from "../RefreshButton/RefreshButton";
import { useRefreshIndicator } from "../../hooks/util/useRefreshIndicator";
import { EditableNameRow, SelectionRow, type SelectionOption } from "../ResourceRows/ResourceRows";
import { ResourceGroupList, type ResourceGroupData } from "../ResourceProvisioning/ResourceProvisioning";
import FailureLog from "../baseGithubActions/FailureLog";
import RemoteTerminal from "../RemoteTerminal/RemoteTerminal";
import type { UseRemoteTerminal } from "../RemoteTerminal/useRemoteTerminal";
import type { UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import CloudVariableDetailV2 from "../../cards/CloudVariableDetailV2";
import { createdResources, privAvdArmPath, privAvdValue, settingResources, unsavedSettingKeys, usePrivAvdFound, type PrivAvdDeploy, type PrivAvdTarget } from "../../hooks/util/usePrivAvdDeployV2";
import type { AzureTokenGetter } from "../../auth/msal";
import type { CardChrome } from "../../types";

// Where the workflow puts a resource in Azure: its group, and its ARM type (e.g. "Microsoft.Compute/galleries") and name unless it is the group itself.
export type PrivAvdArmTarget = { resourceGroup: string; type?: string; name?: string; apiVersion: string };

export type PrivAvdResource = {
  readonly key: string;
  readonly label: string;
  readonly defaultValue: string;
  readonly editable?: boolean;
  readonly hint?: ReactNode;
  readonly options?: readonly SelectionOption[]; // Dropdown choices; empty falls back to typing.
  readonly optionsLoading?: boolean;
  readonly optionsError?: string | null; // Why the list couldn't load.
  readonly setting?: boolean; // Workflow input saved in Prerequisites, not created.
  readonly lead?: boolean; // Shown above Deploy (e.g. region).
  readonly group?: boolean; // The resource group; heads the table.
  readonly hidden?: boolean; // Not shown; always saved as defaultValue.
  // Derived from other variables; not saved.
  readonly display?: (value: (key: string) => string) => string;
  // Azure lookup target, linked once it exists.
  readonly arm?: (value: (key: string) => string) => PrivAvdArmTarget;
};

// What App hands each PrivAVD card; the card itself adds its own constants.
export type PrivAvdDeployCardProps = PrivAvdTarget & {
  card: CardChrome;
  privAvd: PrivAvdDeploy;
  variables: UseGithubVariablesV2;
};

type SaveVariable = (key: string, value: string, savedValue: string | undefined) => Promise<void>;

type PrivAvdDeployContentProps = Omit<PrivAvdDeployCardProps, "card"> & {
  resources: readonly PrivAvdResource[];
  fetchLog: (account: NonNullable<PrivAvdTarget["account"]>, repoName: string, logId: number) => Promise<string | null>;
  saveVariable: SaveVariable;
  deployBlocked: boolean; // The card holds Deploy back, e.g. until its own checks pass.
  tenantId: string | undefined; // Portal links open in this tenant.
  getAzureToken: AzureTokenGetter; // Looks the resources up in Azure.
  prerequisites?: ReactNode; // What else must hold before Deploy, e.g. the card's Azure access check; shown with the settings.
  collapsePrerequisitesByDefault?: boolean;
  deployNotice?: ReactNode; // Shown right above Deploy.
  refreshResourcesRef?: Ref<() => void>;
};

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

function ResourceRow({
  resource,
  value,
  href,
  onChange,
  editing,
  setEditing,
}: {
  resource: PrivAvdResource;
  value: string;
  href: string | null;
  onChange: (value: string) => void;
  editing: boolean;
  setEditing: (editing: boolean) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  if (resource.options) {
    return (
      <SelectionRow
        id={`privavd-${resource.key}`}
        label={resource.label}
        name={resource.label}
        value={value}
        onChange={onChange}
        options={resource.options}
        error={resource.optionsError}
        loading={!!resource.optionsLoading}
        placeholder={typeof resource.hint === "string" ? resource.hint : ""}
        editing={editing}
        setEditing={setEditing}
      />
    );
  }
  if (!resource.editable) {
    return (
      <Typography color="text.muted">
        {resource.label}:{" "}
        <Box component="span" sx={{ color: "text.primary" }}>
          {href ? <ExternalLink href={href} label={`Open ${resource.label} in the Azure portal`}>{value}</ExternalLink> : value}
        </Box>
      </Typography>
    );
  }
  return (
    <EditableNameRow
      label={resource.label}
      value={value}
      onChange={(v) => {
        setError(null);
        onChange(v);
      }}
      error={error}
      checking={false}
      check={async () => {
        if (value.trim()) return true;
        setError("Required");
        return false;
      }}
      editing={editing}
      setEditing={setEditing}
      width={260}
      hint={typeof resource.hint === "string" ? resource.hint : undefined}
    />
  );
}

export function PrivAvdDeployContent({
  resources,
  privAvd,
  account,
  repoName,
  selectedEnv,
  variables,
  fetchLog,
  saveVariable,
  deployBlocked,
  tenantId,
  getAzureToken,
  prerequisites,
  collapsePrerequisitesByDefault = false,
  deployNotice,
  refreshResourcesRef,
}: PrivAvdDeployContentProps) {
  const { report } = privAvd;
  const loginComplete = privAvd.terminal.status === "closed" && privAvd.terminal.outcome === "completed"
    && privAvd.terminal.loggedIn.includes("azure") && !privAvd.terminal.error;
  const { refreshResult, markClicked } = useRefreshIndicator(variables.refreshing, variables.error);
  const [deployLog, setDeployLog] = useState<{ id: number; text: string | null } | null>(null);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [editingKeys, setEditingKeys] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [prerequisitesToggled, setPrerequisitesToggled] = useState<boolean | null>(null); // null until the user opens or closes it.
  // The defaults filled into the Prerequisites table, worked out once per GitHub environment.
  const [settingDefaults, setSettingDefaults] = useState<{ scope: string; values: Record<string, string> } | null>(null);
  const prerequisitesId = useId();

  useEffect(() => {
    const id = report?.deployLogId;
    if (report?.deployStatus !== "failed" || !id || !account) return;
    fetchLog(account, repoName, id)
      .then((text) => setDeployLog({ id, text }))
      .catch(console.error);
  }, [report?.deployLogId, report?.deployStatus, account, repoName, fetchLog]);

  const value = privAvdValue(resources, variables.values, overrides);
  const valueOf = (resource: PrivAvdResource): string => value(resource.key);
  // The workflow doesn't report each resource, so they are looked up in Azure and linked once found.
  const subscriptionId = variables.values.AZURE_SUBSCRIPTION_ID ?? "";
  const armPath = (resource: PrivAvdResource): string | null => privAvdArmPath(resource, value, subscriptionId);
  const paths = variables.loading ? [] : resources.map(armPath).filter((path): path is string => !!path);
  const found = usePrivAvdFound(paths, getAzureToken, report?.deployedAt);
  useImperativeHandle(refreshResourcesRef, () => () => {
    void found.refetch();
  }, [found.refetch]);
  const exists = (resource: PrivAvdResource) => {
    const path = armPath(resource);
    return !!path && !!found.data?.includes(path);
  };
  const href = (resource: PrivAvdResource) => (exists(resource) ? getAzureResourceUrl(tenantId, armPath(resource)!.split("?")[0]) : null);

  // The workflow reads these from the GitHub environment, so anything new or edited is saved before it is dispatched.
  const deploy = async () => {
    if (!account || !selectedEnv) return;
    setSaveError(null);
    try {
      for (const resource of resources) {
        if (resource.display || resource.setting) continue; // Settings are saved from the Prerequisites table.
        const value = valueOf(resource);
        const saved = variables.values[resource.key];
        if (value === saved) continue;
        await saveVariable(resource.key, value, saved);
        variables.onConfirmed(resource.key, value);
      }
    } catch (e) {
      console.error("Failed to save the PrivAVD variables:", e);
      setSaveError("Couldn't save the variables to GitHub");
      return;
    }
    await privAvd.deploy();
  };

  const repoFullName = account && repoName ? `${account.login}/${repoName}` : null;
  const row = (resource: PrivAvdResource) => (
    <ResourceRow
      key={resource.key}
      resource={resource}
      value={resource.display ? valueOf(resource) : overrides[resource.key] ?? (variables.values[resource.key] || resource.defaultValue)}
      href={href(resource)}
      onChange={(value) => setOverrides((prev) => ({ ...prev, [resource.key]: value }))}
      editing={editingKeys.includes(resource.key)}
      setEditing={(on) => setEditingKeys((keys) => (on ? [...keys, resource.key] : keys.filter((k) => k !== resource.key)))}
    />
  );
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
  const settingsUnsaved = !variables.loading && unsavedSettingKeys(resources, variables.values).length > 0;
  const prerequisitesOpen = prerequisitesToggled ?? (settingsUnsaved && !collapsePrerequisitesByDefault);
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
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {resources.some((resource) => resource.lead) && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>{resources.filter((resource) => resource.lead).map(row)}</Box>
      )}

      {/* The values the workflow runs with, saved to GitHub here, and anything else Deploy waits on. */}
      {(settings.length > 0 || prerequisites) && (
        <CollapsiblePanel label="Prerequisites" id={prerequisitesId} open={prerequisitesOpen} onToggle={() => setPrerequisitesToggled(!prerequisitesOpen)}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {settings.length > 0 && variables.target && (
              <CloudVariableDetailV2
                key={variablesScope}
                keys={settings.map((resource) => resource.key)}
                variables={variables}
                populate={populateDefaults}
                title="Prerequisites"
                showRefresh={!refreshResourcesRef}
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

      {deployNotice}

      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Button
          variant="contained"
          onClick={() => void deploy()}
          disabled={privAvd.deploying || variables.loading || editingKeys.length > 0 || !selectedEnv || deployBlocked || settingsUnsaved}
          sx={{ py: 0.85, px: 2.5 }}
        >
          {privAvd.deploying ? "Deploying..." : privAvd.done ? "Re-deploy" : "Deploy"}
        </Button>
        {!refreshResourcesRef && <Box sx={{ ml: "auto" }}>
          <RefreshButton
            busy={variables.refreshing}
            result={refreshResult}
            disabled={!selectedEnv || variables.loading || variables.refreshing}
            onClick={() => {
              markClicked();
              void variables.onRefresh();
              void found.refetch();
              void privAvd.refresh(); // The deploy result too, e.g. a run started in GitHub Actions.
              privAvd.terminal.clear(); // An ended session's terminal goes; a running one stays.
            }}
          />
        </Box>}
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
      {(saveError ?? privAvd.error) && <ErrorText>{saveError ?? privAvd.error}</ErrorText>}
      <TerminalFeedback session={privAvd.terminal} loginComplete={loginComplete} workflowRunning={privAvd.deploying} />
      {/* Right under Deploy: the sign-in code the run waits on shows here. */}
      {privAvd.terminal.canStop && <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Button className="remote-terminal-end" variant="outlined" aria-label="End terminal session" onClick={privAvd.terminal.stop} size="small">End session</Button>
      </Box>}
      {!loginComplete && <RemoteTerminal session={privAvd.terminal} />}

      {groups.length > 0 && (
        <ResourceGroupList title={privAvd.done && created.every(exists) ? "Resources" : "Resources to be created"} groups={groups} editing={null} onEditingChange={() => { }} />
      )}

      {report?.deployStatus && (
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
                href={privAvd.failedStepUrl ?? getWorkflowRunUrl(repoFullName, report.deployRunId)}
                label={privAvd.failedStepUrl ? "View failed step on GitHub Actions" : "View run on GitHub Actions"}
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
    </Box>
  );
}
