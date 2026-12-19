/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactNode } from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { useTheme } from "@mui/material/styles";
import AzureAccessCheck from "../../components/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import { StatusIcon } from "../../components/Card/Card";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText";
import ExternalLink from "../../components/ExternalLink";
import ProcessRetryNotice from "../../components/ProcessRetryNotice/ProcessRetryNotice";
import StatusText from "../../components/StatusText";
import ViewLink from "../../components/ViewLink";
import { warningMessageIconSx } from "../../config/styles";
import { getWorkflowRunUrl, getWorkflowUrl } from "../../logic/github";
import { FRONTEND_VARIABLE_KEYS } from "../../logic/variables";
import type { CardStatus, SetupStep } from "../../types";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import StepRow from "../StepRow/StepRow";
import { BACKEND_BUILD_WORKFLOW, GITHUB_OAUTH_DOC, GITHUB_OAUTH_NEW_APP, WEB_BUILD_WORKFLOW } from "./config";
import type { BackendPart } from "./useBackendPart";
import type { WebPart } from "./useWebPart";
import { usePrivateZeninstallerV2, type UsePrivateZeninstallerV2 } from "./usePrivateZeninstallerV2";


const when = (unixSeconds: number) => new Date(unixSeconds * 1000).toLocaleString();

// ─── Styles ───────────────────────────────────────────────────────────────────

const partBodySx = { display: "flex", flexDirection: "column", gap: 2 } as const;
const introSx = { lineHeight: 1.6 } as const;
const listSx = { borderLeft: "2px solid", borderColor: "divider", pl: 1.5, display: "flex", flexDirection: "column", gap: 0.25 } as const;
const versionSx = { color: "text.primary", typography: "technicalBody" } as const;
const errorBoxSx = { backgroundColor: "background.default", border: "1px solid", borderColor: "error.light", borderRadius: 1, px: 2, py: 1.25 } as const;
const actionsSx = { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 } as const;
const buildButtonSx = { borderColor: "primary.light", color: "primary.dark", "&:hover": { borderColor: "primary.main", backgroundColor: "action.hover" } } as const;
const noteSx = { display: "flex", alignItems: "center", gap: 0.5 } as const;
const warningIconSx = { ...warningMessageIconSx, color: "warning.main" } as const;

// ─── Shared pieces ────────────────────────────────────────────────────────────

function BackendIntro({ appName }: { appName: string }) {
  return (
    <Typography variant="body1" color="text.secondary" sx={introSx}>
      GitHub Actions builds the ZenInstaller backend. ZenInstaller downloads that build and deploys it from this browser to{" "}
      <Box component="code" sx={{ typography: "body1" }}>{appName || "the Function App"}</Box>
      . You can check which build is live before deploying an update.
    </Typography>
  );
}

function WebIntro({ storageAccountName }: { storageAccountName: string }) {
  return (
    <Typography variant="body1" color="text.secondary" sx={introSx}>
      GitHub Actions builds the ZenInstaller frontend. ZenInstaller downloads the build and uploads its files from this browser to the $web container in {storageAccountName || "the site's storage account"}. Build and deploy are separate, so you can review a build before publishing it.
    </Typography>
  );
}

// Blocked, the names aren't known yet.
function Intro({ appName = "", storageAccountName = "" }: { appName?: string; storageAccountName?: string }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <BackendIntro appName={appName} />
      <WebIntro storageAccountName={storageAccountName} />
    </Box>
  );
}

// The part's workflow: its failed run first, else its latest run, else the workflow's page before anything has built.
function WorkflowLink({ part, repoFullName, workflow, name }: { part: BackendPart | WebPart; repoFullName: string | null; workflow: string; name: string }) {
  const { latest, failedBuildRunId } = part;
  const runId = failedBuildRunId || latest?.runId;
  if (!repoFullName) return null;
  return (
    <ViewLink
      href={runId ? getWorkflowRunUrl(repoFullName, runId) : getWorkflowUrl(repoFullName, workflow)}
      label={failedBuildRunId ? `Open failed ${name} workflow run` : latest ? `Open latest ${name} workflow run` : `Open ${name} workflow in GitHub`}
    />
  );
}

function BuildAndDeploy({ part, name, children }: { part: BackendPart | WebPart; name: string; children?: ReactNode }) {
  const { build, canBuild, building, deploy, canDeploy, deploying } = part;
  return (
    <Box sx={actionsSx}>
      <Button onClick={() => void build()} disabled={!canBuild} variant="outlined" size="small" aria-busy={building} sx={buildButtonSx}>
        {building ? <><CircularProgress aria-label={`Building ${name}`} size={12} sx={{ mr: 1 }} />Building...</> : "Build"}
      </Button>
      <Button onClick={() => void deploy()} disabled={!canDeploy} variant="contained" size="small" aria-busy={deploying}>
        {deploying ? <><CircularProgress aria-label={`Deploying ${name}`} size={12} sx={{ mr: 1 }} />Deploying...</> : "Deploy"}
      </Button>
      {children}
      {part.showReady && (
        <Box role="status" aria-live="polite" sx={noteSx}>
          <WarningAmberIcon aria-hidden="true" sx={warningIconSx} />
          <Typography color="warning.dark">Ready to deploy the new build</Typography>
        </Box>
      )}
    </Box>
  );
}

function Steps({ steps, footer }: { steps: SetupStep[]; footer?: ReactNode }) {
  return (
    <>
      {steps.length > 0 && (
        <Box sx={listSx}>
          {steps.map((step) => <StepRow key={step.id} step={step} />)}
          {footer}
        </Box>
      )}
      <ProcessRetryNotice started={steps.length > 0} />
    </>
  );
}

// ─── Backend ──────────────────────────────────────────────────────────────────

function BackendContent({ privateContext }: Pick<UsePrivateZeninstallerV2, "privateContext">) {
  const { backend, appName, access } = privateContext;
  const [prerequisitesOpen, setPrerequisitesOpen] = useState(false);
  const { latest, deployed, loadingLatest, loadingDeployed, deployedUnavailable, error, accessNotice } = backend;
  return (
    <Box sx={partBodySx}>
      <BackendIntro appName={appName} />
      <Box>
        <Typography variant="sectionLabel" sx={{ mb: 0.75 }}>Versions</Typography>
        <Box sx={listSx}>
          <Typography color="text.muted">
            Latest build:{" "}
            <Box component="span" sx={versionSx}>{loadingLatest ? "checking..." : latest ? `${latest.sha.slice(0, 7)} · ${when(latest.builtAt)}` : "none yet"}</Box>
          </Typography>
          <Typography color="text.muted">
            Live on the app:{" "}
            <Box component="span" sx={versionSx}>
              {loadingDeployed ? "checking..." : deployedUnavailable ? "unavailable"
                : deployed ? `${deployed.sha.slice(0, 7)}${deployed.deployedAt ? ` · ${when(deployed.deployedAt)}` : ""}` : "nothing deployed"}
            </Box>
          </Typography>
        </Box>
      </Box>
      {error && <Box sx={errorBoxSx}><ErrorText>{error}</ErrorText></Box>}
      <BuildAndDeploy part={backend} name="backend">
        {accessNotice && (
          <Box role="alert" sx={noteSx}>
            {accessNotice.severity === "error"
              ? <ErrorOutlineIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "error.main" }} />
              : <WarningAmberIcon aria-hidden="true" sx={warningIconSx} />}
            <Typography color={accessNotice.severity === "error" ? "error.main" : "warning.dark"}>{accessNotice.summary}</Typography>
          </Box>
        )}
        {backend.showCurrent && (
          <Box role="status" aria-live="polite" sx={noteSx}>
            <CheckCircleIcon aria-hidden="true" sx={{ typography: "body2", color: "success.main" }} />
            <Typography color="success.dark">The Function App is running the latest build.</Typography>
          </Box>
        )}
      </BuildAndDeploy>
      <Steps steps={backend.steps} />
      {(access.status === "warning" || access.status === "error") && (
        <CollapsiblePanel label="Prerequisites" id="private-zeninstaller-v2-backend-prerequisites" open={prerequisitesOpen} onToggle={() => setPrerequisitesOpen((open) => !open)}>
          <AzureAccessCheck access={access} resourceAccess errorStyle={accessNotice?.severity === "error"} />
        </CollapsiblePanel>
      )}
    </Box>
  );
}

// ─── Frontend ─────────────────────────────────────────────────────────────────

function SiteLink({ label, color, href }: { label: string; color: string; href: string }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Typography color={color}>{label}</Typography>
      <ExternalLink href={href} label="Zeninstaller Private site">
        <Box component="span" sx={{ wordBreak: "break-all" }}>{href}</Box>
      </ExternalLink>
    </Box>
  );
}

function WebContent({ privateContext }: Pick<UsePrivateZeninstallerV2, "privateContext">) {
  const { web, storageAccountName, siteBaseUrl, access, variables, githubRepository } = privateContext;
  const { latest, deployed, loadingLatest, loadingDeployed, missingGithubClientId, staleVariables, error } = web;
  // Carries this page's query across so the site opens on the same repo and environment.
  const siteLink = siteBaseUrl ? `${siteBaseUrl}${window.location.search}` : null;
  return (
    <Box sx={partBodySx}>
      <WebIntro storageAccountName={storageAccountName} />
      <AzureAccessCheck access={access} resourceAccess errorStyle={web.accessNotice?.severity === "error"} />
      {githubRepository && (
        <CloudVariableDetailV2
          key={JSON.stringify([githubRepository.account.id, githubRepository.repository.name, githubRepository.environment.name])}
          keys={FRONTEND_VARIABLE_KEYS}
          variables={variables}
          title="Build settings"
          keyHints={{
            VITE_GITHUB_CLIENT_ID: (
              <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.5 }}>
                <Typography color="text.muted">Create a GitHub OAuth app:</Typography>
                <Box component="ol" sx={{ m: 0, pl: 2.5, color: "text.muted" }}>
                  <li>
                    Open the <ExternalLink href={GITHUB_OAUTH_NEW_APP} label="Create a GitHub OAuth app">GitHub OAuth app creation page</ExternalLink>.
                    {" "}<ExternalLink href={GITHUB_OAUTH_DOC} label="Detailed GitHub OAuth app instructions">Detailed instructions</ExternalLink>
                  </li>
                  <li>Enter "ZenInstaller Private site" as the name of the OAuth app.</li>
                  <li>
                    Set the Homepage URL and Redirect URI to:{" "}
                    <Box component="code" sx={{ typography: "technicalBody", overflowWrap: "anywhere" }}>{siteBaseUrl ?? "Waiting for the private site URL"}</Box>
                  </li>
                </Box>
                <Typography color="text.muted">Copy the generated Client ID into the field above.</Typography>
              </Box>
            ),
          }}
        />
      )}
      {staleVariables.length > 0 && (
        <Box role="status" aria-live="polite" sx={{ ...noteSx, gap: 1 }}>
          <WarningAmberIcon aria-hidden="true" sx={warningIconSx} />
          <Typography color="warning.dark">Changed since the last build: {staleVariables.join(", ")} — build again to pick them up.</Typography>
        </Box>
      )}
      {missingGithubClientId && (
        <Box role="status" aria-live="polite" sx={{ ...noteSx, gap: 1 }}>
          <WarningAmberIcon aria-hidden="true" sx={warningIconSx} />
          <Typography color="warning.dark">Set VITE_GITHUB_CLIENT_ID on this environment first — the build bakes it in.</Typography>
        </Box>
      )}
      <Box>
        <Typography variant="sectionLabel" sx={{ mb: 0.75 }}>Versions</Typography>
        <Box sx={listSx}>
          <Typography color="text.muted">
            Latest build:{" "}
            <Box component="span" sx={versionSx}>{loadingLatest ? "checking..." : latest ? `${latest.sha.slice(0, 7)} (v${latest.version}) · ${when(latest.builtAt)}` : "none yet"}</Box>
          </Typography>
          <Typography color="text.muted">
            Live on the site:{" "}
            <Box component="span" sx={versionSx}>{loadingDeployed ? "checking..." : deployed ? `${deployed.sha.slice(0, 7)} (v${deployed.version}) · ${when(deployed.builtAt)}` : "nothing deployed"}</Box>
          </Typography>
        </Box>
      </Box>
      {error && <Box sx={errorBoxSx}><ErrorText>{error}</ErrorText></Box>}
      {!siteBaseUrl && (
        <Typography role="status" color="warning.dark">Frontend deployment requires the site URL from Private Zeninstaller environment. Check that card and the site storage settings if the URL is unavailable.</Typography>
      )}
      <BuildAndDeploy part={web} name="frontend" />
      {/* A stable result only once reads and runs finish; the endpoint link can show meanwhile. */}
      {web.showCurrent ? (
        <Box sx={{ ...errorBoxSx, borderColor: "success.light" }}>
          <Box role="status" aria-live="polite" sx={noteSx}>
            <CheckCircleIcon aria-hidden="true" sx={{ typography: "body2", color: "success.main" }} />
            <Typography color="success.dark">The site is serving the latest build.</Typography>
          </Box>
          {siteLink && (
            <Box sx={{ mt: 0.75 }}>
              <SiteLink label="Click the link below to continue in your own private Zeninstaller:" color="success.dark" href={siteLink} />
            </Box>
          )}
        </Box>
      ) : (
        siteLink && <SiteLink label="The private Zeninstaller endpoint is available at:" color="text.muted" href={siteLink} />
      )}
      <Steps steps={web.steps} footer={web.deploying && <StatusText>Deploying frontend...</StatusText>} />
    </Box>
  );
}

// ─── Card ─────────────────────────────────────────────────────────────────────

function Part({ id, title, status, summary, action, children }: { id: string; title: string; status: CardStatus; summary?: string; action?: ReactNode; children: ReactNode }) {
  const colors = useTheme().vars.palette.card;
  const titleId = `section-title-${id}`;
  return (
    <Box component="section" id={`card-${id}`} aria-labelledby={titleId} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
        <Typography component="h4" id={titleId} sx={{ typography: "body1", fontWeight: 600, m: 0, display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 1.25, rowGap: 0.25 }}>
          <Box component="span" sx={{ display: "flex", alignSelf: "center" }}>
            <StatusIcon status={status} locked={false} iconColors={colors.icon} lockedIconColor={colors.lockedIcon} />
          </Box>
          <span>{title}</span>
          {summary && <Box component="span" sx={{ fontWeight: 400, color: colors.summary[status], overflowWrap: "anywhere" }}>{summary}</Box>}
        </Typography>
        {action}
      </Box>
      {children}
    </Box>
  );
}

// The two parts, stacked and divided.
function CardContentMain({ privateContext }: UsePrivateZeninstallerV2) {
  const { backend, web, githubRepository } = privateContext;
  const repoFullName = githubRepository ? `${githubRepository.account.login}/${githubRepository.repository.name}` : null;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3, "& > section + section": { borderTop: "1px solid", borderColor: "divider", pt: 3 } }}>
      <Part id="private_zeninstaller_v2_backend" title="Backend" status={backend.status} summary={backend.summary}
        action={<WorkflowLink part={backend} repoFullName={repoFullName} workflow={BACKEND_BUILD_WORKFLOW} name="backend" />}>
        <BackendContent privateContext={privateContext} />
      </Part>
      <Part id="private_zeninstaller_v2_frontend" title="Frontend" status={web.status} summary={web.summary}
        action={<WorkflowLink part={web} repoFullName={repoFullName} workflow={WEB_BUILD_WORKFLOW} name="frontend" />}>
        <WebContent privateContext={privateContext} />
      </Part>
    </Box>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const { baseCardContext, privateContext } = usePrivateZeninstallerV2(appCtx);
  return (
    <BaseCard baseCardContext={baseCardContext} appContext={privateContext.appContext} privateContext={privateContext} blockedIntro={<Intro />}>
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
