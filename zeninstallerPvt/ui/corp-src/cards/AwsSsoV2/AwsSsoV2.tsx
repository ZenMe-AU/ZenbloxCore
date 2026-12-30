/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactNode } from "react";
import { Box, Button, Typography } from "@mui/material";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import ErrorText from "../../components/ErrorText/ErrorText";
import ProcessRetryNotice from "../../components/ProcessRetryNotice/ProcessRetryNotice";
import StatusText from "../../components/StatusText/StatusText";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import { AWS_SSO_APP_NAME, isAwsAccountId } from "../../config/awsConfig";
import { AWS_SSO_KEYS } from "../../logic/variables";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import StepRow from "../StepRow/StepRow";
import { AWS_SSO_ADMIN_GROUPS, AWS_SSO_SCOPES } from "./config";
import { useAwsSsoV2, type UseAwsSsoV2 } from "./useAwsSsoV2";
import ExternalLink from "../../components/ExternalLink/ExternalLink";


function Intro() {
  return (
    <Typography variant="body1" color="text.secondary">
      Creates the {AWS_SSO_APP_NAME} enterprise app in Entra, so people in your organisation can sign in to the AWS console with their Microsoft account. It
      lets the {AWS_SSO_ADMIN_GROUPS.join(", ")} group open the app and tells AWS which role each person gets. Assigning a group needs a Microsoft Entra ID P1 or P2
      licence.
    </Typography>
  );
}

// Solid for a fix, outlined for a recheck.
function SmallButton({ onClick, disabled, solid = false, children }: { onClick: () => void; disabled?: boolean; solid?: boolean; children: ReactNode }) {
  return (
    <Button size="small" variant={solid ? "contained" : "outlined"} onClick={onClick} disabled={disabled} sx={{ alignSelf: "flex-start", minWidth: 0, px: 1 }}>
      {children}
    </Button>
  );
}

function CardContentMain({ baseCardContext, privateContext }: UseAwsSsoV2) {
  const {
    variables,
    steps,
    running,
    run,
    reset,
    error,
    precheck,
    precheckError,
    missingGroups,
    grant,
    recheck,
    awsAccountId,
    enterpriseApplicationUrl,
  } = privateContext;
  const [granting, setGranting] = useState(false);
  const done = baseCardContext.lifecycle === "complete";

  const onGrant = async () => {
    setGranting(true);
    try {
      await grant();
    } finally {
      setGranting(false);
    }
  };

  return (
    <>
      <Intro />

      <WarningNotice
        tone="info"
        message="This card requires an AWS account with Advanced Features activated. Accounts on the free plan cannot complete this card or the AWS Single Sign-On Stack card."
      />

      <Box component="ol" sx={{ m: 0, pl: 2.5, color: "text.secondary" }}>
        <li>
          Ensure you have an AWS Account with <ExternalLink href="https://docs.aws.amazon.com/accounts/latest/reference/activate-advanced-features.html" label="Activate AWS Advanced Features">Advanced Features activated</ExternalLink>.
        </li>
        <li>
          Navigate to <ExternalLink href="https://settings.aws.com/projects" label="AWS Settings Projects">Projects in AWS Settings</ExternalLink> and sign in to the Management Account.
        </li>
        <li>Click the account dropdown menu at the top right of the console, then select <b>Organization</b>.</li>
        <li>Add a new AWS account, named <b>ZenInstaller Single Sign-On</b>.</li>
        <li>
          Navigate back to <ExternalLink href="https://settings.aws.com/projects" label="AWS Settings Projects">Projects in AWS Settings</ExternalLink> and sign in to the <b>ZenInstaller Single Sign-On</b> AWS Console.
        </li>
        <li>
          Add the AWS account ID of the <b>ZenInstaller Single Sign-On</b> account to the <b>AWS_ACCOUNT_ID</b> variable below.
        </li>
      </Box>

      <CloudVariableDetailV2
        key={JSON.stringify([variables.target?.account.id, variables.target?.repository.name, variables.target?.environment.name])}
        keys={AWS_SSO_KEYS}
        variables={variables}
        title="AWS account"
        keyErrors={{ AWS_ACCOUNT_ID: awsAccountId && !isAwsAccountId(awsAccountId) ? "An AWS account ID is 12 digits" : undefined }}
        keyHints={{
          AWS_ACCOUNT_ID: <Typography color="text.muted">The 12 digits in the account menu at the top right of the AWS console.</Typography>,
        }}
      />

      {!isAwsAccountId(awsAccountId) ? (
        <WarningNotice tone="info" message="To continue, save your AWS account ID above." />
      ) : precheckError ? (
        <WarningNotice message={precheckError}>
          <SmallButton onClick={() => void recheck()}>Check again</SmallButton>
        </WarningNotice>
      ) : precheck === "checking" ? (
        <WarningNotice tone="info" message={`Checking your Microsoft Graph permissions and the ${AWS_SSO_ADMIN_GROUPS.join(", ")} group...`} />
      ) : precheck === "needs-consent" ? (
        <WarningNotice tone="info" message="ZenInstaller needs an administrator's permission to set up AWS sign-in. To continue, click Grant permissions.">
          <SmallButton onClick={() => void onGrant()} disabled={granting} solid>
            {granting ? "Granting..." : "Grant permissions"}
          </SmallButton>
        </WarningNotice>
      ) : precheck === "needs-group" ? (
        <WarningNotice message={`These groups aren't in this tenant yet: ${missingGroups.join(", ")}. Run Create admin users 2 first.`}>
          <SmallButton onClick={() => void recheck()}>Check again</SmallButton>
        </WarningNotice>
      ) : null}

      {steps.length === 0 ? (
        <Button
          variant="contained"
          onClick={() => void run()}
          disabled={!isAwsAccountId(awsAccountId) || precheck !== "ready" || !!precheckError}
          sx={{ alignSelf: "flex-start", py: 0.85, px: 2.5 }}
        >
          {done ? "Run AWS sign-in setup again" : "Set up AWS sign-in"}
        </Button>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25, borderLeft: "2px solid", borderColor: "divider", pl: 1.5 }}>
          {steps.map((step) => <StepRow key={step.id} step={step} />)}
          {running && <StatusText>Running...</StatusText>}
          <ProcessRetryNotice started={steps.length > 0} />
          {!running && (
            <Button size="small" onClick={reset} sx={{ alignSelf: "flex-start", mt: 0.5, color: "text.muted", "&:hover": { color: "primary.main" } }}>
              ↩ Start over
            </Button>
          )}
        </Box>
      )}

      {error && <ErrorText>{error}</ErrorText>}

      {done && (
        <Typography color="text.secondary">
          {" "}
          {enterpriseApplicationUrl && (
            <ExternalLink href={enterpriseApplicationUrl} label={`View the ${AWS_SSO_APP_NAME} enterprise application settings in Azure`}>
              View the {AWS_SSO_APP_NAME} enterprise application settings in Azure
            </ExternalLink>
          )}
        </Typography>
      )}
    </>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const card = useAwsSsoV2(appCtx);
  return (
    <BaseCard
      baseCardContext={card.baseCardContext}
      appContext={card.privateContext.appContext} privateContext={card.privateContext}
      blockedIntro={<Intro />}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <CardContentMain baseCardContext={card.baseCardContext} privateContext={card.privateContext} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
