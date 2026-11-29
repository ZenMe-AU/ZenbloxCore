/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useState, type ReactNode } from "react";
import { Box, Button, Typography } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { warningMessageIconSx } from "../../config/styles";
import { coreInfraAppContextId, type UseCoreInfraCard } from "./useCoreInfraCard";
import type { UseTerraformStatePart } from "./useTerraformStatePart";
import AzureAccessCheck from "../../components/AzureAccessCheck";
import CollapsiblePanel from "../../components/CollapsiblePanel";
import Card from "../../components/Card";
import { SelectionRow } from "../../components/ResourceRows";
import { DeploymentDetails, ProvisioningProgress, ResourceGroupList } from "../../components/ResourceProvisioning";
import ProcessRetryNotice from "../../components/ProcessRetryNotice";
import ErrorText from "../../components/ErrorText";
import type { CardResourceAccess } from "../../hooks/util/useAzureCardAccess";
import { getVariableDisplayName, isDomainName, CORP_NAME_KEYS, TFSTATE_BACKEND_KEYS, DNS_KEYS, CORE_RESOURCE_GROUP_KEYS } from "../../logic/variables";
import CloudVariableDetail from "../CloudVariableDetail";
import type { UseGithubVariables } from "../../hooks/useGithubVariables";
import type { Account, CardChrome, AzureAccount, GhEnv } from "../../types";
import type { AppContext } from "../../appContext";
import type { UseDomainPart } from "./useDomainPart";
import type { UseFrontendPart } from "./useFrontendPart";
import type { UseBackendPart } from "./useBackendPart";
import { PrivateConnectionDetails } from "./PrivateFrontendInfraCard";


const CORE_ENVIRONMENT_KEYS = [...CORP_NAME_KEYS, ...DNS_KEYS, ...TFSTATE_BACKEND_KEYS, ...CORE_RESOURCE_GROUP_KEYS];
const CORE_ENVIRONMENT_HIDDEN_KEYS = [...TFSTATE_BACKEND_KEYS, ...CORE_RESOURCE_GROUP_KEYS];

type Parts = {
  infra: UseTerraformStatePart;
  createDomain: UseDomainPart;
  frontend: UseFrontendPart;
  backend: UseBackendPart;
};

type GithubTarget = {
  githubAccount: Account | null;
  repoName: string;
  selectedEnv: GhEnv | null;
  variables: UseGithubVariables;
  githubUrl?: string;
};

type CoreSectionProps = Pick<Parts, "infra" | "createDomain"> & GithubTarget & {
  creationAccess: CardResourceAccess;
  grantedAccess: CardResourceAccess;
  azureAccount: AzureAccount | null;
  corpName: string;
  dnsName: string;
  missing: string[]; // Settings the core group needs before it can run.
};

type Props = GithubTarget & {
  card: CardChrome;
  appCtxStore?: AppContext;
  coreInfra: UseCoreInfraCard;
  azureAccount: AzureAccount | null;
  corpName: string;
  dnsName: string;
  subscriptionId: string;
  tenantId: string;
  spClientId: string;
};

// Shown while the card is locked; the open card describes it in the core environment's intro.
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

// The whole environment: zbcore-<code>-rg (Terraform state and the corp domain) and zeninstaller-private-rg (frontend hosting and backend).
export function CoreEnvironmentSection({
  infra,
  createDomain,
  creationAccess,
  grantedAccess,
  azureAccount,
  corpName,
  dnsName,
  githubAccount,
  repoName,
  selectedEnv,
  variables,
  githubUrl,
  missing,
}: CoreSectionProps) {
  // const { infraRbacStatus, resultMatches, containerName, result } = infra; // Replaced by grantedAccess.
  const { resultMatches, containerName, result } = infra;
  const [prerequisitesOpen, setPrerequisitesOpen] = useState(false);
  const [settingsToggled, setSettingsToggled] = useState<boolean | null>(null);
  const settingsOpen = settingsToggled ?? !(corpName && dnsName);

  const populate = {
    ...(result && resultMatches
      ? { TF_STATE_RESOURCE_GROUP: result.stateResourceGroup, TF_STATE_STORAGE_ACCOUNT: result.storageAccountName, TF_STATE_CONTAINER: containerName }
      : {}),
    ...(createDomain.done ? { CORE_RESOURCE_GROUP: createDomain.resourceGroupName } : {}),
  };

  const accessBlocked = creationAccess.status === "warning" || creationAccess.status === "error";

  // Replaced by grantedAccess; kept commented out for now.
  // // Previously completed for this target, but the live check now shows the resource group is gone or the SP lost access.
  // const rgNotFound = resultMatches && infraRbacStatus === "rg-not-found";
  // const rgRbacMissing = resultMatches && infraRbacStatus === "missing-role";
  // A finished run's roles are missing or what they sit on is gone.
  const grantsMissing = grantedAccess.status === "warning" || grantedAccess.status === "error";

  return (
    <Box component="section" aria-label="Core environment" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>

      {/* Gating hints */}
      {!azureAccount && (
        <Box role="status" aria-live="polite" sx={{ backgroundColor: "background.default", border: "1px solid", borderColor: "warning.main", borderRadius: 1, px: 2, py: 1.25 }}>
          <Typography color="warning.dark">Sign in with Azure first — this card reuses that session.</Typography>
        </Box>
      )}
      {azureAccount && missing.length > 0 && (
        <Box role="status" aria-live="polite" sx={{ backgroundColor: "background.default", border: "1px solid", borderColor: "warning.main", borderRadius: 1, px: 2, py: 1.25 }}>
          <Typography color="warning.dark">
            Missing before setup can run: <b>{missing.join(", ")}</b>
          </Typography>
        </Box>
      )}

      <CollapsiblePanel label="Prerequisites" id="core-environment-settings" open={settingsOpen} onToggle={() => setSettingsToggled(!settingsOpen)} stage>
        <CloudVariableDetail
          account={githubAccount}
          repo={repoName}
          envName={selectedEnv?.name ?? null}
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
          githubUrl={githubUrl}
          // A finished run saves the resource names straight away: stages read them from corp.env, not from here.
          autoSaveCounter={infra.runNonce + createDomain.runNonce}
        />
      </CollapsiblePanel>

      {/* {rgNotFound && <WarningNotice>The resource group doesn't exist in the selected subscription anymore — re-run to recreate it.</WarningNotice>} */}
      {/* {rgRbacMissing && <WarningNotice>GitHub Actions has no access on the resource group — re-run to grant it.</WarningNotice>} */}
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
        <CollapsiblePanel label="Prerequisites" id="core-infra-prerequisites" open={prerequisitesOpen} onToggle={() => setPrerequisitesOpen((open) => !open)}>
          <AzureAccessCheck access={creationAccess} resourceAccess errorStyle />
        </CollapsiblePanel>
      )}
    </Box>
  );
}

export default function CoreInfraCard({ card, appCtxStore, coreInfra, ...rest }: Props) {
  const { infra, createDomain, frontend, backend, provisioning: hosting } = coreInfra;
  const sectionProps = { ...rest, infra, createDomain, creationAccess: coreInfra.creationAccess, grantedAccess: coreInfra.grantedAccess };
  const { azureAccount, corpName, dnsName, subscriptionId, spClientId, githubAccount, repoName, selectedEnv, variables, githubUrl } = rest;
  const { location, locations, locationsLoading, locationsError } = coreInfra;
  const [editingLocation, setEditingLocation] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);

  const missing: string[] = [];
  if (!corpName) missing.push(getVariableDisplayName("NAME"));
  if (!dnsName) missing.push(getVariableDisplayName("DNS"));
  else if (!isDomainName(dnsName)) missing.push(`a valid ${getVariableDisplayName("DNS")}`);
  if (!subscriptionId) missing.push("AZURE_SUBSCRIPTION_ID");
  if (!spClientId) missing.push("AZURE_CLIENT_ID");
  if (backend.runProblem?.id === "github") missing.push("GitHub repository and environment");
  const { running, started } = hosting;
  const created = infra.resultMatches && createDomain.done && [frontend, backend].every((part) => part.result && part.resultMatches);
  const { groups, nameProblem } = coreInfra;
  const nameChecking = [infra.storage, frontend.siteStorage, backend.storage, backend.webPubSub, backend.functionApp].some((name) => name.checking);
  const canRun = !!azureAccount && missing.length === 0 && !nameProblem && !nameChecking && !!location.trim() && !editingLocation && !editingName
    && coreInfra.creationAccess.status === "ready";

  const rowOfTask = (taskId: string) => groups.flatMap((group) => group.rows).find((row) => row.taskIds.includes(taskId))?.key;

  useEffect(() => {
    if (!appCtxStore) return;
    const currentBaseCardStatus = card.locked
      ? "blocked"
      : coreInfra.status === "loading"
        ? "loading"
        : coreInfra.status === "error"
          ? "error"
          : coreInfra.done
            ? "complete"
            : "ready";
    appCtxStore.update(coreInfraAppContextId, {
      title: "Private hosting environment",
      currentBaseCardStatus,
      currentStatus: coreInfra.status,
    });
  }, [appCtxStore, card.locked, coreInfra.done, coreInfra.status]);

  return (
    <Card title="Private hosting environment" lockedIntro={<Intro />} {...card}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <Intro />
        <CoreEnvironmentSection {...sectionProps} missing={missing} />

        {/* The button and the one setting it needs come first; the resources and steps below are for reference. */}
        <Box component="section" aria-label="Create" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Button variant="contained" onClick={() => void coreInfra.run()} disabled={running || !canRun}>
              {coreInfra.done || coreInfra.setupMissing ? "Re-run" : "Create private hosting environment"}
            </Button>
            {/* One region for both groups: every part creates its resources there. Fixed once a run has created something. */}
            {started ? (
              <Typography color="text.muted">Location: {locations.find((region) => region.name === location)?.displayName ?? location}</Typography>
            ) : (
              <SelectionRow
                id="core-infra-location"
                label="Location"
                name="Azure region"
                value={location}
                onChange={coreInfra.setLocation}
                options={locations.map((region) => ({ value: region.name, label: region.displayName }))}
                error={locationsError ? "Couldn't load Azure region list — type the region name manually." : null}
                loading={locationsLoading}
                placeholder="e.g. australiaeast"
                editing={editingLocation}
                setEditing={setEditingLocation}
              />
            )}
            {started && !running && (
              <Button
                size="small"
                onClick={coreInfra.reset}
                sx={{ color: "text.muted", "&:hover": { color: "primary.main" } }}
              >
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
          // An open name is a draft: nothing runs until it is confirmed or undone.
          editing={editingName}
          onEditingChange={setEditingName}
        />

        {started && <DeploymentDetails provisioning={hosting} footer={<ProcessRetryNotice started={started} />} />}

        <PrivateConnectionDetails
          frontend={frontend}
          backend={backend}
          githubAccount={githubAccount}
          repoName={repoName}
          selectedEnv={selectedEnv}
          variables={variables}
          githubUrl={githubUrl}
        />
      </Box>
    </Card>
  );
}
