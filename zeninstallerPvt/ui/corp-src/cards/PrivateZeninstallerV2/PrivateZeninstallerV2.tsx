/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Component, useState, type ReactElement, type ReactNode } from "react";
import { Box, Button, CircularProgress, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import AzureAccessCheck from "../../components/AzureAccessCheck/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import { CopyButton } from "../../components/CopyRow/CopyRow";
import ErrorText from "../../components/ErrorText/ErrorText";
import ExternalLink from "../../components/ExternalLink/ExternalLink";
import ProcessRetryNotice from "../../components/ProcessRetryNotice/ProcessRetryNotice";
import RefreshButton from "../../components/RefreshButton/RefreshButton";
import ViewLink from "../../components/ViewLink/ViewLink";
import type { SetupStep } from "../../types";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import StepRow from "../StepRow/StepRow";
import { BACKEND_BUILD_WORKFLOW, FRONTEND_VARIABLE_KEYS, GITHUB_OAUTH_NEW_APP, WEB_BUILD_WORKFLOW } from "./config";
import { getWorkflowRunUrl, getWorkflowUrl } from "./github";
import { cardId } from "./stateMachine";
import type { BackendPart, WebPart, UsePrivateZeninstallerV2 } from "./types";
import { usePrivateZeninstallerV2 } from "./usePrivateZeninstallerV2";
import { box } from "../CreateAdminUsersV2/styles";

type CardProps = Pick<UsePrivateZeninstallerV2, "privateContext">;
type Part = BackendPart | WebPart;

class CardBoundary extends Component<{ label: string; children: ReactNode; tableCell?: boolean }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() {
    console.error(`[${cardId}] Section render failed`, {
      section: this.props.label, correlationId: crypto.randomUUID().replaceAll("-", ""), systemInitiated: true,
    });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const content = (
      <Box role="alert">
        <Typography>Couldn't display {this.props.label}.</Typography>
        <Button onClick={() => this.setState({ failed: false })}>Try displaying again</Button>
      </Box>
    );
    return this.props.tableCell ? <TableCell>{content}</TableCell> : content;
  }
}
function Intro({ onPrivateSite }: { onPrivateSite: boolean }) {
  return (
    onPrivateSite ?
      <Box>
        <Typography variant="body1">
          You are running on the private ZenInstaller environment.
          Click the build buttons to trigger a GitHub Actions workflow to build and package the code, this takes about 5min. <br />
          After that click the Deploy buttons to push the packages to the private servers. The deploy step runs completely in your browser.
        </Typography>
      </Box>
      : (
        <Box>
          <Typography variant="body1">
            Up to now ZenInstaller has been running on a server outside your private environment, we will now deploy it within your environment. <br />
            In a later step we will remove external access so that this private ZenInstaller is the secure way to update your environment. <br />
            Click the build buttons to trigger a GitHub Actions workflow to build and package the code, this takes about 5min. <br />
            After that click the Deploy buttons to push the packages to the private servers. The deploy step runs completely in your browser.
          </Typography>
        </Box>
      ));
}

function WorkflowLink({ part, repoFullName, workflow, name }: { part: Part; repoFullName: string | null; workflow: string; name: string }) {
  if (!repoFullName) return null;
  const runId = part.failedBuildRunId || part.latest?.runId;
  return (
    <ViewLink
      href={runId ? getWorkflowRunUrl(repoFullName, runId) : getWorkflowUrl(repoFullName, workflow)}
      label={part.failedBuildRunId ? `Failed ${name} workflow` : `${name} workflow`}
    />
  );
}

function PrerequisitesPanel({ privateContext }: CardProps) {
  const { baseCardContext, backendAccess, webAccess, variables, githubRepository, siteBaseUrl, web } = privateContext;
  const needsAttention = web.missingGithubClientId || !siteBaseUrl ||
    [backendAccess, webAccess].some((access) => access.status === "warning" || access.status === "error");
  const lifecycle = baseCardContext.lifecycle;
  const [panel, setPanel] = useState({ lifecycle, needsAttention, open: needsAttention });
  if (panel.lifecycle !== lifecycle || panel.needsAttention !== needsAttention) {
    setPanel({ lifecycle, needsAttention, open: needsAttention });
  }
  return (
    <CollapsiblePanel label="Prerequisites" id="private-zeninstaller-v2-prerequisites" open={panel.open} onToggle={() => setPanel((current) => ({ ...current, open: !current.open }))}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {([["Backend", backendAccess], ["Frontend", webAccess]] as const).map(([name, access]) => {
          if (access.status === "ready" || access.status === "idle") return null;
          return (
            <Box key={name}>
              <Typography variant="sectionLabel">{name}</Typography>
              {access.missingConsent.length > 0 && <Typography color="warning.dark">Sign in again on Azure login and grant the required consent.</Typography>}
              <AzureAccessCheck access={{ ...access, grantConsent: undefined }} resourceAccess errorStyle={access.status === "error"} />
            </Box>
          );
        })}
        {githubRepository && (
          <CloudVariableDetailV2
            key={JSON.stringify([githubRepository.account.id, githubRepository.repository.name, githubRepository.environment.name])}
            keys={FRONTEND_VARIABLE_KEYS}
            variables={variables}
            title="Build settings"
            showRefresh={false}
          >
            <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.5 }}>
              <Typography color="text.muted">Create a GitHub OAuth app:</Typography>
              <Box component="ol" sx={{ m: 0, pl: 2.5, color: "text.muted" }}>
                <li>Open the <ExternalLink href={GITHUB_OAUTH_NEW_APP} label="Create a GitHub OAuth app">GitHub OAuth app creation page</ExternalLink>.</li>
                <li>
                  Enter "ZenInstaller Private site" as the name of the OAuth app.
                  {" "}
                  <CopyButton label="OAuth app name" value="ZenInstaller Private site" iconOnly />
                </li>
                <li>
                  Set the Homepage URL and Redirect URI to:{" "}
                  <Box component="code" sx={{ typography: "technicalBody", overflowWrap: "anywhere" }}>{siteBaseUrl ?? "Waiting for the private site URL"}</Box>
                  {siteBaseUrl && <CopyButton label="OAuth app URLs" value={siteBaseUrl} iconOnly />}
                </li>
                <li>Copy the generated Client ID into the field.</li>
              </Box>
            </Box>
          </CloudVariableDetailV2>
        )}
        {web.missingGithubClientId && <Typography role="status" color="warning.dark">Set VITE_GITHUB_CLIENT_ID on this environment before building — the build bakes it in.</Typography>}
        {!siteBaseUrl && <Typography role="status" color="warning.dark">Frontend deployment requires the site URL from Private Zeninstaller environment. Check that card and the site storage settings if the URL is unavailable.</Typography>}
      </Box>
    </CollapsiblePanel>
  );
}

const when = (unixSeconds: number) => new Date(unixSeconds * 1000).toLocaleString();

function BuildCell({ part, name }: { part: Part; name: string }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.5 }}>
      <Button
        onClick={() => {
          const correlationId = crypto.randomUUID().replaceAll("-", "");
          void part.build(correlationId);
        }}
        disabled={!part.canBuild}
        aria-label={`Build ${name}`}
        aria-busy={part.building}
        variant="outlined"
        size="small"
      >
        {part.building && <CircularProgress size={12} sx={{ mr: 1 }} />}
        {part.building ? "Building..." : "Build"}
      </Button>
      <Typography color="text.muted">
        {part.loadingLatest ? "checking..." : part.latest ? `${part.latest.sha.slice(0, 7)} · ${when(part.latest.builtAt)}` : "none yet"}
      </Typography>
      {part.buildError && <Typography role="status" color="error.main">{part.buildError.summary}</Typography>}
    </Box>
  );
}

function DeployCell({ part, name }: { part: Part; name: string }) {
  const error = part.deployError ?? part.readError;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.5 }}>
      <Button
        onClick={() => {
          const correlationId = crypto.randomUUID().replaceAll("-", "");
          void part.deploy(correlationId);
        }}
        disabled={!part.canDeploy}
        aria-label={`Deploy ${name}`}
        aria-busy={part.deploying}
        variant="contained"
        size="small"
      >
        {part.deploying && <CircularProgress size={12} sx={{ mr: 1 }} />}
        {part.deploying ? "Deploying..." : "Deploy"}
      </Button>
      <Typography color="text.muted">
        {part.loadingDeployed ? "checking..." : part.deployed ? `${part.deployed.sha.slice(0, 7)} · ${when(part.deployed.builtAt)}` : "nothing deployed"}
      </Typography>
      {error && <Typography role="status" color="error.main">{error.summary}</Typography>}
    </Box>
  );
}

function Steps({ steps }: { steps: SetupStep[] }) {
  if (!steps.length) return null;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>
      {steps.map((step) => <StepRow key={step.id} step={step} />)}
      <ProcessRetryNotice started />
    </Box>
  );
}

function ActionDetails({ name, part }: { name: string; part: Part }) {
  if (!part.buildError && !part.deployError && !part.readError && !part.steps.length) return null;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Typography variant="sectionLabel">{name}</Typography>
      {part.buildError && <ErrorText>{part.buildError.message}</ErrorText>}
      {part.deployError && <ErrorText>{part.deployError.message}</ErrorText>}
      {part.readError && <ErrorText>{part.readError.message}</ErrorText>}
      <Steps steps={part.steps} />
    </Box>
  );
}

function ActionContent({ privateContext }: CardProps) {
  const { backend, web } = privateContext;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {web.staleVariables.length > 0 && (
        <Typography role="status" color="warning.dark">Changed since the last build: {web.staleVariables.join(", ")} — build again to pick them up.</Typography>
      )}
      <TableContainer>
        <Table size="small" aria-label="Build and deployment">
          <TableHead><TableRow><TableCell /><TableCell scope="col">Frontend</TableCell><TableCell scope="col">Backend</TableCell></TableRow></TableHead>
          <TableBody>
            <TableRow>
              <TableCell component="th" scope="row">Build</TableCell>
              <CardBoundary label="frontend build action" tableCell><TableCell><BuildCell part={web} name="frontend" /></TableCell></CardBoundary>
              <CardBoundary label="backend build action" tableCell><TableCell><BuildCell part={backend} name="backend" /></TableCell></CardBoundary>
            </TableRow>
            <TableRow>
              <TableCell component="th" scope="row">Deploy</TableCell>
              <CardBoundary label="frontend deploy action" tableCell><TableCell><DeployCell part={web} name="frontend" /></TableCell></CardBoundary>
              <CardBoundary label="backend deploy action" tableCell><TableCell><DeployCell part={backend} name="backend" /></TableCell></CardBoundary>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
      {([["Backend", backend], ["Frontend", web]] as const).map(([name, part]) => (
        <CardBoundary key={name} label={`${name.toLowerCase()} action details`}><ActionDetails name={name} part={part} /></CardBoundary>
      ))}
    </Box>
  );
}

function ResultsPanel({ privateContext }: CardProps) {
  const { baseCardContext, siteBaseUrl, onPrivateSite } = privateContext;
  const lifecycle = baseCardContext.lifecycle;
  const switchingSite = baseCardContext.stateMachine?.currentState === "switch-site";
  const [panel, setPanel] = useState({ lifecycle, switchingSite, open: lifecycle === "complete" || switchingSite });
  if (panel.lifecycle !== lifecycle || panel.switchingSite !== switchingSite) {
    setPanel({ lifecycle, switchingSite, open: lifecycle === "complete" || switchingSite });
  }
  const siteLink = siteBaseUrl ? `${siteBaseUrl}${window.location.search}` : null;
  return (
    <CollapsiblePanel label="Results" id="private-zeninstaller-v2-results" open={panel.open} onToggle={() => setPanel((current) => ({ ...current, open: !current.open }))}>
      {onPrivateSite ?
        <Box >
          <Typography variant="sectionLabel">You are currently using your Private ZenInstaller </Typography>
          <Typography>From now on you should use this for all environment updates and not the public ZenInstaller.<br />
            In a future step we will be locking down your network so that internet users cannot make changes to your network.
          </Typography>
        </Box>
        : siteLink ? (
          <Box >
            <Typography variant="sectionLabel">You are now ready to switch to your own private ZenInstaller website.</Typography>
            <Typography>When you click on the following link, it will open your private ZenInstaller where you must re-do the login for Github and Azure like you did earlier on this page. <br />
              Your private ZenInstaller will re-run everything to verify it was deployed correctly. From now on you should only use your private ZenInstaller and not the public version anymore.
            </Typography>
            <ExternalLink href={siteLink} label="ZenInstaller Private site"><Box component="span" sx={{ wordBreak: "break-all" }}>Open my private ZenInstaller site</Box></ExternalLink>
          </Box>
        ) : <Typography color="text.muted">Waiting for the private site URL</Typography>}
    </CollapsiblePanel>
  );
}

function CardContentMain({ privateContext }: CardProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <CardBoundary label="introduction"><Intro onPrivateSite={privateContext.onPrivateSite} /></CardBoundary>
      <CardBoundary label="prerequisites"><PrerequisitesPanel privateContext={privateContext} /></CardBoundary>
      <CardBoundary label="actions"><ActionContent privateContext={privateContext} /></CardBoundary>
      <CardBoundary label="results"><ResultsPanel privateContext={privateContext} /></CardBoundary>
    </Box>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  const { baseCardContext, privateContext } = usePrivateZeninstallerV2(appCtx);
  const { backend, web, githubRepository, variables } = privateContext;
  const repoFullName = githubRepository ? `${githubRepository.account.login}/${githubRepository.repository.name}` : null;
  return (
    <BaseCard baseCardContext={baseCardContext} appContext={privateContext.appContext} privateContext={privateContext}
      blockedIntro={<CardBoundary label="introduction"><Intro onPrivateSite={privateContext.onPrivateSite} /></CardBoundary>}
      ribbonButtonsPanel={<>
        <RefreshButton busy={variables.refreshing} result={null} disabled={!githubRepository || variables.refreshing} onClick={() => void variables.onRefresh()} />
        <WorkflowLink part={backend} repoFullName={repoFullName} workflow={BACKEND_BUILD_WORKFLOW} name="backend" />
        <WorkflowLink part={web} repoFullName={repoFullName} workflow={WEB_BUILD_WORKFLOW} name="frontend" />
      </>}>
      <CardContentMain privateContext={privateContext} />
    </BaseCard>
  );
}

export default function PrivateZeninstallerV2(props: CardEntrypointProps) {
  return <CardBoundary label="Private Zeninstaller"><CardEntrypoint {...props} /></CardBoundary>;
}
