/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box, Typography } from "@mui/material";
import { useState, type ReactElement } from "react";
import type { AppContext } from "../../appContext";
import AzureAccessCheck from "../../components/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/BaseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel";
import { PrivAvdDeployContent } from "../../components/PrivAvdDeployCard";
import ViewLink from "../../components/ViewLink";
import { DEPLOY_WORKFLOW } from "../../hooks/util/usePrivAvdDeployV2";
import { getWorkflowRunUrl, getWorkflowUrl } from "../../logic/github";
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
  const { deployment, variables, selectedEnv, fetchLog, access, deployAllowed } = privateContext;
  const target = variables.target;
  const [prerequisitesOpen, setPrerequisitesOpen] = useState(false);
  return (
    <>
      <Intro />
      <PrivAvdDeployContent
        resources={PRIVAVD_GALLERY_RESOURCES}
        privAvd={deployment}
        account={target?.account ?? null}
        repoName={target?.repository.name ?? ""}
        selectedEnv={selectedEnv}
        variables={variables}
        fetchLog={fetchLog}
        deployBlocked={!deployAllowed}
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
      {(access.status === "warning" || access.status === "error") && (
        <CollapsiblePanel label="Prerequisites" id="avd-gallery-v2-prerequisites" open={prerequisitesOpen} onToggle={() => setPrerequisitesOpen((open) => !open)}>
          <AzureAccessCheck access={access} resourceAccess />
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
