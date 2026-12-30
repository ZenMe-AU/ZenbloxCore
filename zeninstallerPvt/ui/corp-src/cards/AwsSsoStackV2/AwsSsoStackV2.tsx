/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState } from "react";
import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import ErrorText from "../../components/ErrorText/ErrorText";
import ViewLink from "../../components/ViewLink/ViewLink";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import { AWS_SSO_APP_NAME } from "../../config/awsConfig";
// GaCloudFront/config.ts also consumes the AWS_ROLE_ARN variable name.
import { AWS_VARIABLE_KEYS } from "../../logic/variables";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import { CREATE_STACK_URL, GITHUB_ROLE_OUTPUT, samlStackName } from "./config";
import { useAwsSsoStackV2, type UseAwsSsoStackV2 } from "./useAwsSsoStackV2";
import { AWS_SSO_ADMIN_GROUPS } from "../AwsSsoV2/config";
import ExternalLink from "../../components/ExternalLink/ExternalLink";


function Intro() {
  return (
    <Typography variant="body1" color="text.secondary">
      The AWS side of sign-in: a SAML provider that trusts your Entra tenant's sign-ins and the admin and read-only roles people get in the console. It
      also gives this repo's GitHub Actions read-only AWS access through the shared zeninstaller-github role, created if missing. Create it in
      CloudFormation from this template, which already has your tenant, certificate and repository in it.
    </Typography>
  );
}

function RegenerateButton({ onClick, checking }: { onClick: () => Promise<void>; checking: boolean }) {
  return (
    <Button size="small" variant="outlined" onClick={() => void onClick()} disabled={checking} sx={{ alignSelf: "flex-start", minWidth: 0, px: 1 }}>
      {checking ? "Regenerating..." : "Regenerate"}
    </Button>
  );
}

function OpenCloudFormationButton({ privateContext }: { privateContext: UseAwsSsoStackV2['privateContext'] }) {
  return privateContext.template ? <ViewLink href={CREATE_STACK_URL} label="Open CloudFormation" /> : null;
}

function CardContentMain({ privateContext }: UseAwsSsoStackV2) {
  const { tenantId, template, noCertificate, checking, check, outputError, error, variables } = privateContext;
  const [copied, setCopied] = useState(false);
  const stackName = tenantId ? samlStackName(tenantId) : "";

  const copy = async () => {
    if (!template) return;
    await navigator.clipboard.writeText(template);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <Intro />

      {noCertificate && (
        <WarningNotice message={`The ${AWS_SSO_APP_NAME} app has no signing certificate yet, so there is no template to show. Create the app in AWS Single Sign-on, then regenerate.`}>
          <RegenerateButton onClick={check} checking={checking} />
        </WarningNotice>
      )}

      {template && (
        <>
          <Box sx={{ position: "relative", bgcolor: "action.hover", border: 1, borderColor: "divider", borderRadius: 1 }}>
            <Box sx={{ position: "absolute", top: 4, right: 4, display: "flex", gap: 0.5, bgcolor: "background.paper", borderRadius: 1 }}>
              <Tooltip title={checking ? "Regenerating..." : "Regenerate"}>
                <span>
                  <IconButton size="small" onClick={() => void check()} disabled={checking} aria-label="Regenerate the template">
                    <RefreshIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={copied ? "Copied" : "Copy"}>
                <IconButton size="small" onClick={() => void copy()} aria-label="Copy the template">
                  {copied ? <CheckIcon fontSize="small" color="success" /> : <ContentCopyIcon fontSize="small" />}
                </IconButton>
              </Tooltip>
              <Tooltip title="Download">
                <IconButton
                  size="small"
                  component="a"
                  href={`data:application/x-yaml;charset=utf-8,${encodeURIComponent(template)}`}
                  download={`${stackName}.yaml`}
                  aria-label="Download the template"
                >
                  <FileDownloadOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
            <Box component="pre" data-sensitive="true" sx={{ m: 0, p: 2, pr: 10, maxHeight: 360, overflow: "auto", typography: "technical", lineHeight: 1.6 }}>
              <code>{template}</code>
            </Box>
          </Box>
          <Box component="ol" sx={{ m: 0, pl: 2.5, color: "text.secondary" }}>
            <li>Download the template.</li>
            <li>Navigate to <ExternalLink href="https://settings.aws.com/projects" label="AWS Settings Projects">Projects</ExternalLink> in the AWS Settings and sign in to the <b>ZenInstaller Single Sign-On</b> AWS Console.</li>
            <li>In the AWS Console, navigate to the <b>CloudFormation</b> service.</li>
            <li>
              In CloudFormation, click <b>Create stack → With new resources</b>, upload the template and name the stack <code>{stackName}</code>. If the
              stack already exists, select it and choose <b>Update → Replace existing template</b> instead.
            </li>
            <li>Tick the box that acknowledges CloudFormation might create IAM resources, then submit.</li>
            <li>
              When the stack shows CREATE_COMPLETE or UPDATE_COMPLETE, open its <b>Outputs</b> tab, copy the <code>{GITHUB_ROLE_OUTPUT}</code> value and
              save it below as {AWS_VARIABLE_KEYS[0]}.
            </li>
          </Box>
          <Typography color="text.muted">
            When Entra renews the {AWS_SSO_APP_NAME} signing certificate, click Regenerate and update the stack with the new template, choosing Replace
            existing template.
          </Typography>
          <CloudVariableDetailV2
            key={JSON.stringify([variables.target?.account.id, variables.target?.repository.name, variables.target?.environment.name])}
            keys={AWS_VARIABLE_KEYS}
            variables={variables}
            title="AWS console sign-in stack output"
            keyErrors={{ AWS_ROLE_ARN: outputError ?? undefined }}
            keyHints={{
              AWS_ROLE_ARN: <Typography color="text.muted">The {GITHUB_ROLE_OUTPUT} value from the stack's Outputs tab. GitHub Actions use it to read AWS.</Typography>,
            }}
          />
          <Typography color="text.secondary">
            After this card, members of {AWS_SSO_ADMIN_GROUPS.join(", ")} can open {AWS_SSO_APP_NAME} from{" "}
            <ExternalLink href={`https://myapps.microsoft.com/?tenantid=${tenantId}`} label="Microsoft My Apps">
              My Apps.
            </ExternalLink>{" "}
          </Typography>
        </>
      )}

      {error && <ErrorText>{error}</ErrorText>}
      {error && !template && <RegenerateButton onClick={check} checking={checking} />}
    </>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const card = useAwsSsoStackV2(appCtx);

  return (
    <BaseCard
      baseCardContext={card.baseCardContext}
      appContext={card.privateContext.appContext} privateContext={card.privateContext}
      blockedIntro={<Intro />}
      ribbonButtonsPanel={<OpenCloudFormationButton privateContext={card.privateContext} />}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <CardContentMain baseCardContext={card.baseCardContext} privateContext={card.privateContext} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
