/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box, Typography } from "@mui/material";
import { useRef, useState, type ReactElement, type Ref } from "react";
import AzureAccessCheck from "../../components/AzureAccessCheck/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import { PrivAvdDeployContent } from "../../components/PrivAvdDeployCard/PrivAvdDeployCard";
import RefreshButton from "../../components/RefreshButton/RefreshButton";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import ViewLink from "../../components/ViewLink/ViewLink";
import { DEPLOY_WORKFLOW, hiddenVariableKeys, savedVariableKeys } from "../../hooks/util/usePrivAvdDeployV2";
import { useRefreshIndicator } from "../../hooks/util/useRefreshIndicator";
import { getWorkflowRunUrl, getWorkflowUrl } from "../../logic/github";
import { PRIVAVD_PAW_DESCRIPTION, PRIVAVD_PAW_RESOURCES } from "./config";
import { usePawDeployV2, type UsePawDeployV2 } from "./usePawDeployV2";

function Intro() {
  return <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>{PRIVAVD_PAW_DESCRIPTION}</Typography>;
}

// The card's GitHub Actions workflow: its current or last deploy run, else the workflow page before anything has run.
function Action({ privateContext }: Pick<UsePawDeployV2, "privateContext">) {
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

function CardContentMain({ privateContext, refreshResourcesRef }: Pick<UsePawDeployV2, "privateContext"> & { refreshResourcesRef: Ref<() => void> }) {
  const { deployment, variables, selectedEnv, fetchLog, access, deployAllowed, tenantId, getAzureToken } = privateContext;
  const target = variables.target;
  const [resultsOpen, setResultsOpen] = useState(false);
  return (
    <>
      <Intro />
      <PrivAvdDeployContent
        prerequisites={(access.status === "warning" || access.status === "error") && <AzureAccessCheck access={access} resourceAccess />}
        resources={PRIVAVD_PAW_RESOURCES}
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
      {target && (
        <CollapsiblePanel label="Results" id="paw-deploy-v2-results" open={resultsOpen} onToggle={() => setResultsOpen((open) => !open)}>
          <CloudVariableDetailV2
            key={JSON.stringify([target.account.id, target.repository.name, target.environment.name])}
            keys={savedVariableKeys(PRIVAVD_PAW_RESOURCES)}
            hiddenKeys={hiddenVariableKeys(PRIVAVD_PAW_RESOURCES)}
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
  const card = usePawDeployV2(appCtx);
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
