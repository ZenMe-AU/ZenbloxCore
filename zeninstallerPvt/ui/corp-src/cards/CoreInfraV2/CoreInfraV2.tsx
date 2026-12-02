/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactNode } from "react";
import { Box, Button, ButtonBase, CircularProgress, Collapse, Typography } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import type { AppContext } from "../../appContext";
import AzureAccessCheck from "../../components/AzureAccessCheck";
import BaseCard from "../../components/BaseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel";
import ErrorText from "../../components/ErrorText";
import ProcessRetryNotice from "../../components/ProcessRetryNotice";
import { SelectionRow } from "../../components/ResourceRows";
import { DeploymentDetails, ProvisioningProgress, ResourceGroupList } from "../../components/ResourceProvisioning";
import { warningMessageIconSx } from "../../config/styles";
import { CORE_RESOURCE_GROUP_KEYS, CORP_NAME_KEYS, DEPLOYMENT_TERMINAL_KEYS, DNS_KEYS, PRIVATE_FRONTEND_KEYS, TFSTATE_BACKEND_KEYS } from "../../logic/variables";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import { useCoreInfraV2, type UseCoreInfraV2 } from "./useCoreInfraV2";

type Props = {
  appCtxStore: AppContext;
};

const CORE_ENVIRONMENT_KEYS = [...CORP_NAME_KEYS, ...DNS_KEYS, ...TFSTATE_BACKEND_KEYS, ...CORE_RESOURCE_GROUP_KEYS];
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

// The settings the run reads from GitHub, what a setup found on opening is missing, and the access the run needs.
function PrerequisitesPanel({ privateContext }: UseCoreInfraV2) {
  const { infra, createDomain, creationAccess, grantedAccess, corpName, dnsName, variables, missing } = privateContext;
  const { resultMatches, containerName, result } = infra;
  const [prerequisitesOpen, setPrerequisitesOpen] = useState(false);
  const [settingsToggled, setSettingsToggled] = useState<boolean | null>(null);
  const settingsOpen = settingsToggled ?? !(corpName && dnsName);
  const githubRepository = variables.target;

  const populate = {
    ...(result && resultMatches
      ? { TF_STATE_RESOURCE_GROUP: result.stateResourceGroup, TF_STATE_STORAGE_ACCOUNT: result.storageAccountName, TF_STATE_CONTAINER: containerName }
      : {}),
    ...(createDomain.done ? { CORE_RESOURCE_GROUP: createDomain.resourceGroupName } : {}),
  };
  const accessBlocked = creationAccess.status === "warning" || creationAccess.status === "error";
  // A finished run's roles are missing or what they sit on is gone.
  const grantsMissing = grantedAccess.status === "warning" || grantedAccess.status === "error";

  return (
    <Box component="section" aria-label="Core environment" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {missing.length > 0 && (
        <Box role="status" aria-live="polite" sx={{ backgroundColor: "background.default", border: "1px solid", borderColor: "warning.main", borderRadius: 1, px: 2, py: 1.25 }}>
          <Typography color="warning.dark">
            Missing before setup can run: <b>{missing.join(", ")}</b>
          </Typography>
        </Box>
      )}

      {githubRepository && (
        <CollapsiblePanel label="Prerequisites" id="core-environment-v2-settings" open={settingsOpen} onToggle={() => setSettingsToggled(!settingsOpen)} stage>
          <CloudVariableDetailV2
            key={JSON.stringify([githubRepository.account.id, githubRepository.repository.name, githubRepository.environment.name])}
            keys={CORE_ENVIRONMENT_KEYS}
            hiddenKeys={CORE_ENVIRONMENT_HIDDEN_KEYS}
            variables={variables}
            populate={Object.keys(populate).length ? populate : undefined}
            title="Prerequisites"
            keyHints={{
              NAME: (
                <Typography variant="body2" color="text.secondary">
                  Used to build Azure resource names, for example acme-law and acmepvt.
                </Typography>
              ),
            }}
            // A finished run saves the resource names straight away: stages read them from corp.env, not from here.
            autoSaveCounter={infra.runNonce + createDomain.runNonce}
            onAutoSaveResult={privateContext.reportAutoSave}
          />
        </CollapsiblePanel>
      )}

      {grantsMissing && (
        <>
          <WarningNotice>Some of the setup is missing — re-run to recreate it and grant its roles.</WarningNotice>
          <AzureAccessCheck access={grantedAccess} resourceAccess />
        </>
      )}
      {createDomain.checkStatusError && <ErrorText>Couldn't check existing setup: {createDomain.checkStatusError}</ErrorText>}

      {/* Whether the domain is already set up shows on its rows in the resource list, not here: saving only saves. */}
      {creationAccess.status === "error" && (
        <Box role="alert" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <ErrorOutlineIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "error.main" }} />
          <Typography color="error.main">Insufficient permissions to continue</Typography>
        </Box>
      )}
      {accessBlocked && (
        <CollapsiblePanel label="Prerequisites" id="core-infra-v2-prerequisites" open={prerequisitesOpen} onToggle={() => setPrerequisitesOpen((open) => !open)}>
          <AzureAccessCheck access={creationAccess} resourceAccess errorStyle />
        </CollapsiblePanel>
      )}
    </Box>
  );
}

// The private group's GitHub variables, at the bottom of the card. A finished run fills them in, saves them and opens the panel.
function ResultsPanel({ privateContext }: UseCoreInfraV2) {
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

function CardContentMain({ baseCardContext, privateContext }: UseCoreInfraV2) {
  const { infra, createDomain, frontend, backend, provisioning: hosting, groups, location, locations, locationsLoading, locationsError, nameProblem, runAllowed, buttonMessage, buttonBusy, editingLocation, setEditingLocation, editingName, setEditingName } = privateContext;
  const { started } = hosting;
  const created = infra.resultMatches && createDomain.done && [frontend, backend].every((part) => part.result && part.resultMatches);
  const rowOfTask = (taskId: string) => groups.flatMap((group) => group.rows).find((row) => row.taskIds.includes(taskId))?.key;

  return (
    <>
      <Intro />
      <PrerequisitesPanel baseCardContext={baseCardContext} privateContext={privateContext} />

      {/* The button and the one setting it needs come first; the resources and steps below are for reference. */}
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
          {/* One region for both groups: every part creates its resources there. Fixed once a run has created something. */}
          {started || privateContext.locationLocked ? (
            <Typography color="text.muted">Location: {locations.find((region) => region.name === location)?.displayName ?? location}</Typography>
          ) : (
            <SelectionRow
              id="core-infra-v2-location"
              label="Location"
              name="Azure region"
              value={location}
              onChange={privateContext.setLocation}
              options={locations.map((region) => ({ value: region.name, label: region.displayName }))}
              error={locationsError ? "Couldn't load Azure region list — type the region name manually." : null}
              loading={locationsLoading}
              placeholder="e.g. australiaeast"
              editing={editingLocation}
              setEditing={setEditingLocation}
            />
          )}
          {started && !hosting.running && (
            <Button size="small" onClick={privateContext.reset} sx={{ color: "text.muted", "&:hover": { color: "primary.main" } }}>
              ↩ Start over
            </Button>
          )}
        </Box>
        {nameProblem && <WarningNotice>{nameProblem}</WarningNotice>}
        <ProvisioningProgress provisioning={hosting} rowOfTask={rowOfTask} />
      </Box>

      <ResourceGroupList
        title={created ? "Resources" : "Resources to be created"}
        groups={groups}
        provisioning={hosting}
        editing={editingName}
        onEditingChange={setEditingName}
      />

      {started && <DeploymentDetails provisioning={hosting} footer={<ProcessRetryNotice started={started} />} />}

      <ResultsPanel baseCardContext={baseCardContext} privateContext={privateContext} />
    </>
  );
}

function CardEntrypoint({ appCtxStore }: Props) {
  const { baseCardContext, privateContext } = useCoreInfraV2(appCtxStore);
  return (
    <BaseCard baseCardContext={baseCardContext} appContext={privateContext.appContext} blockedIntro={<Intro />}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
