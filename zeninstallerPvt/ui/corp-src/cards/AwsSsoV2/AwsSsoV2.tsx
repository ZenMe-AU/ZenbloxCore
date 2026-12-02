/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactNode } from "react";
import { Box, Button, Typography } from "@mui/material";
import type { AppContext } from "../../appContext";
import BaseCard from "../../components/BaseCard";
import Caption from "../../components/Caption";
import ErrorText from "../../components/ErrorText";
import ProcessRetryNotice from "../../components/ProcessRetryNotice";
import StatusText from "../../components/StatusText";
import WarningNotice from "../../components/WarningNotice";
import { AWS_SSO_APP_NAME, isAwsAccountId } from "../../config/awsConfig";
import { AWS_SSO_KEYS } from "../../logic/variables";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import StepRow from "../StepRow";
import { AWS_SSO_ADMIN_GROUPS, AWS_SSO_SCOPES } from "./config";
import { useAwsSsoV2, type UseAwsSsoV2 } from "./useAwsSsoV2";

type Props = { appCtxStore: AppContext };

function Intro() {
  return (
    <Typography variant="body1" color="text.secondary">
      Creates the {AWS_SSO_APP_NAME} enterprise app in Entra, so people in your organisation can sign in to the AWS console with their Microsoft account. It
      lets the {AWS_SSO_ADMIN_GROUPS.join(", ")} groups open the app and tells AWS which role each person gets. Assigning a group needs a Microsoft Entra ID P1 or P2
      licence.
    </Typography>
  );
}

function SmallButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <Button size="small" variant="outlined" onClick={onClick} disabled={disabled} sx={{ alignSelf: "flex-start", minWidth: 0, px: 1 }}>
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
        <WarningNotice message="Save your AWS account ID above first: the roles in the sign-in need it." />
      ) : precheckError ? (
        <WarningNotice message={precheckError}>
          <SmallButton onClick={() => void recheck()}>Check again</SmallButton>
        </WarningNotice>
      ) : precheck === "checking" ? (
        <WarningNotice message={`Checking your Microsoft Graph permissions and the ${AWS_SSO_ADMIN_GROUPS.join(", ")} groups...`} />
      ) : precheck === "needs-consent" ? (
        <WarningNotice message="ZenInstaller needs these Microsoft Graph permissions before it can set up AWS sign-in. An administrator has to grant them.">
          <Caption>{AWS_SSO_SCOPES.map((scope) => scope.split("/").pop()).join(", ")}</Caption>
          <SmallButton onClick={() => void onGrant()} disabled={granting}>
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
          Next, create the AWS Single Sign-on Stack 2. After that, members of {AWS_SSO_ADMIN_GROUPS.join(", ")} open {AWS_SSO_APP_NAME} from My Apps to reach the AWS
          console.
        </Typography>
      )}
    </>
  );
}

function CardEntrypoint({ appCtxStore }: Props) {
  const card = useAwsSsoV2(appCtxStore);
  return (
    <BaseCard
      baseCardContext={card.baseCardContext}
      appContext={card.privateContext.appContext}
      blockedIntro={<Intro />}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <CardContentMain baseCardContext={card.baseCardContext} privateContext={card.privateContext} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
