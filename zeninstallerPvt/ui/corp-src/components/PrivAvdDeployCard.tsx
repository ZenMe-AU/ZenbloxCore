/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useId, useState, type ReactNode } from "react";
import { Box, Button, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import BlockIcon from "@mui/icons-material/Block";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { armResourceId, resourceGroupScope } from "../api/azureArm";
import { getAzureResourceUrl } from "../logic/consoleUrls";
import { getWorkflowRunUrl } from "../logic/github";
import CollapsiblePanel from "./CollapsiblePanel";
import ExternalLink from "./ExternalLink";
import ErrorText from "./ErrorText";
import ViewLink from "./ViewLink";
import RefreshButton from "./RefreshButton";
import { useRefreshIndicator } from "../hooks/util/useRefreshIndicator";
import { EditableNameRow, SelectionRow, type SelectionOption } from "./ResourceRows";
import { ResourceGroupList, type ResourceGroupData } from "./ResourceProvisioning";
import FailureLog from "./baseGithubActions/FailureLog";
import RemoteTerminal from "./RemoteTerminal/RemoteTerminal";
import type { UseGithubVariablesV2 } from "../hooks/useGithubVariablesV2";
import CloudVariableDetailV2 from "../cards/CloudVariableDetailV2";
import { settingResources, unsavedSettingKeys, usePrivAvdFound, type PrivAvdDeploy, type PrivAvdTarget } from "../hooks/util/usePrivAvdDeployV2";
import type { AzureTokenGetter } from "../auth/msal";
import type { CardChrome } from "../types";

// Where the workflow puts a resource in Azure: its group, and its ARM type (e.g. "Microsoft.Compute/galleries") and name unless it is the group itself.
export type PrivAvdArmTarget = { resourceGroup: string; type?: string; name?: string; apiVersion: string };

export type PrivAvdResource = {
  readonly key: string;
  readonly label: string;
  readonly defaultValue: string;
  readonly editable?: boolean;
  readonly hint?: ReactNode;
  readonly options?: readonly SelectionOption[]; // Picked from this list instead of typed; empty falls back to typing it.
  readonly optionsLoading?: boolean;
  readonly optionsError?: string | null; // Why the list couldn't load.
  readonly setting?: boolean; // A value the workflow uses (e.g. a version), saved from the Prerequisites table before Deploy, not something it creates.
  readonly lead?: boolean; // Shown above Deploy, e.g. the region every resource goes to.
  readonly group?: boolean; // The resource group the card's other resources go in; it heads the table.
  readonly hidden?: boolean; // Always saved as defaultValue for the workflow but not shown, e.g. an image definition's publisher.
  // Shows a name the workflow derives from other variables (e.g. a group named after the host pool); not saved itself.
  readonly display?: (value: (key: string) => string) => string;
  // The resource in Azure, from the resources' current values; the card looks it up and links it once it is there.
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
};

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
}: PrivAvdDeployContentProps) {
  const { report } = privAvd;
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

  const valueOf = (resource: PrivAvdResource): string =>
    resource.display ? resource.display(value)
    : resource.hidden ? resource.defaultValue // Not shown, so a saved value can't be checked; always the default.
    : (overrides[resource.key] ?? (variables.values[resource.key] || resource.defaultValue)).trim();
  const value = (key: string) => {
    const resource = resources.find((candidate) => candidate.key === key);
    return resource ? valueOf(resource) : (variables.values[key] ?? "").trim();
  };
  // The workflow doesn't report each resource, so they are looked up in Azure and linked once found.
  const subscriptionId = variables.values.AZURE_SUBSCRIPTION_ID ?? "";
  const armPath = (resource: PrivAvdResource): string | null => {
    const target = resource.arm?.(value);
    if (!target || !subscriptionId) return null;
    const id = target.type && target.name
      ? armResourceId(subscriptionId, target.resourceGroup, target.type, target.name)
      : resourceGroupScope(subscriptionId, target.resourceGroup);
    return `${id}?api-version=${target.apiVersion}`;
  };
  const paths = variables.loading ? [] : resources.map(armPath).filter((path): path is string => !!path);
  const found = usePrivAvdFound(paths, getAzureToken, report?.deployedAt);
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
  // What the workflow creates, as Private hosting environment 2 lists it: one group and what goes in it.
  const created = resources.filter((resource) => !resource.lead && !resource.setting && !resource.hidden);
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
  const prerequisitesOpen = prerequisitesToggled ?? settingsUnsaved;
  // A setting GitHub doesn't hold when the card first loads starts at its default, still to be saved. Only then:
  // a setting cleared and saved later stays empty. Worked out again for another repository or environment.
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

      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Button
          variant="contained"
          onClick={() => void deploy()}
          disabled={privAvd.deploying || variables.loading || editingKeys.length > 0 || !selectedEnv || deployBlocked || settingsUnsaved}
          sx={{ py: 0.85, px: 2.5 }}
        >
          {privAvd.deploying ? "Deploying..." : privAvd.done ? "Re-deploy" : "Deploy"}
        </Button>
        {/* Variables are not refetched on window focus; the user reloads them from GitHub here. Kept at the row's right end. */}
        <Box sx={{ ml: "auto" }}>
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
        </Box>
      </Box>
      {/* Under the button, right above the terminal it points to. The icon sits on the first line's centre.
          Why Deploy is held back is a warning; otherwise it is a note on how the run signs in. */}
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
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
      </Box>
      {(saveError ?? privAvd.error) && <ErrorText>{saveError ?? privAvd.error}</ErrorText>}
      {/* Right under Deploy: the sign-in code the run waits on shows here. */}
      <RemoteTerminal session={privAvd.terminal} />

      {groups.length > 0 && (
        // "Resources" once the card's deploy is done and all of it is in Azure, as Private hosting environment 2 does;
        // until then it is what Deploy creates, even where some of it is already there.
        <ResourceGroupList title={privAvd.done && created.every(exists) ? "Resources" : "Resources to be created"} groups={groups} editing={null} onEditingChange={() => {}} />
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
            {report.deployedAt && <Typography color="text.secondary">{new Date(report.deployedAt * 1000).toLocaleString()}</Typography>}
            {repoFullName && report.deployRunId && <ViewLink href={getWorkflowRunUrl(repoFullName, report.deployRunId)} />}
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
