/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState, type ReactNode } from "react";
import { Box, Button, TextField, Typography } from "@mui/material";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { warningMessageIconSx } from "../../config/styles";
import AzureAccessCheck from "../../components/AzureAccessCheck/AzureAccessCheck";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText/ErrorText";
import FieldLabel from "../../components/FieldLabel/FieldLabel";
import ProcessRetryNotice from "../../components/ProcessRetryNotice/ProcessRetryNotice";
import StatusText from "../../components/StatusText/StatusText";
import ViewLink from "../../components/ViewLink/ViewLink";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import { AZURE_APP_KEYS } from "../../logic/variables";
import type { AppContext } from "../../appContext";
import { AZURE_APP_REGISTRATIONS_URL, getAppRegistrationUrl } from "./consoleUrls";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import StepRow from "../StepRow/StepRow";
import { useAzureAppRegistrationV2, type UseAzureAppRegistrationV2 } from "./useAzureAppRegistrationCardV2";

function Intro() {
  return (
    <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>
      Creates a Microsoft Entra app for GitHub Actions to use when previewing Azure changes with Terraform. The app can view resources in the selected subscription, but it can’t change them. ZenInstaller saves its ID in two settings for the selected GitHub environment. Use the remote terminal to apply changes.
    </Typography>
  );
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{ backgroundColor: "background.default", border: "1px solid", borderColor: "warning.main", borderRadius: 1, px: 2, py: 1.25, display: "flex", gap: 1 }}
    >
      <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main" }} />
      <Typography color="warning.dark">{children}</Typography>
    </Box>
  );
}

function SaveHint({ children }: { children: string }) {
  return (
    <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
      <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main" }} />
      <Typography color="warning.main">{children}</Typography>
    </Box>
  );
}

function Action({ privateContext }: Pick<UseAzureAppRegistrationV2, "privateContext">) {
  const clientId = privateContext.spClientId;
  return (
    <ViewLink
      href={clientId ? getAppRegistrationUrl(clientId) : AZURE_APP_REGISTRATIONS_URL}
      label={clientId ? "Open app registration in Azure" : "Browse Azure app registrations"}
    />
  );
}

// Derived state helpers to centralize visibility and action logic
function useActionState(baseCardContext: UseAzureAppRegistrationV2["baseCardContext"], privateContext: UseAzureAppRegistrationV2["privateContext"]) {
  const done = baseCardContext.lifecycle === "complete";
  const { appName, rbacStatus, managementAccess, variables } = privateContext;

  const spNotFound = rbacStatus === "sp-not-found";
  const rbacMissing = rbacStatus === "missing-role";
  const credentialMissing = rbacStatus === "missing-credential";
  const varHasAny = AZURE_APP_KEYS.some((key) => !!variables.values[key]);

  return {
    done,
    spNotFound,
    rbacMissing,
    credentialMissing,
    varHasAny,
    canRun: managementAccess.status === "ready" && appName.trim(),
    isDisabled: !managementAccess.status || managementAccess.status !== "ready" || !appName.trim(),
  };
}

function PrerequisitesPanel({ baseCardContext, privateContext }: UseAzureAppRegistrationV2) {
  const { appName, setAppName, managementAccess, discoveryError } = privateContext;
  const lifecycle = baseCardContext.lifecycle;
  const needsAttention = lifecycle === "ready" || !appName.trim() || !!discoveryError
    || managementAccess.status === "warning" || managementAccess.status === "error";
  const [panel, setPanel] = useState({ lifecycle, needsAttention, open: needsAttention });
  if (panel.lifecycle !== lifecycle || panel.needsAttention !== needsAttention) {
    setPanel({ lifecycle, needsAttention, open: needsAttention });
  }

  return (
    <CollapsiblePanel label="Prerequisites" id="azure-app-registration-v2-prerequisites" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <AzureAccessCheck access={managementAccess} resourceAccess errorStyle />
        <Box>
          <FieldLabel htmlFor="azure-app-registration-v2-name">App registration name</FieldLabel>
          <TextField
            id="azure-app-registration-v2-name"
            size="small"
            value={appName}
            onChange={(event) => setAppName(event.target.value)}
            disabled={privateContext.running}
            sx={{ minWidth: 280 }}
            inputProps={{ "data-sensitive": true }}
          />
        </Box>
        {/* An access notice already explains a denied read. */}
        {discoveryError && managementAccess.status !== "checking" && managementAccess.status !== "warning" && <ErrorText>Failed to verify app registration — check the app name and try again.</ErrorText>}
      </Box>
    </CollapsiblePanel>
  );
}

function ResultsPanel({ baseCardContext, privateContext }: UseAzureAppRegistrationV2) {
  const { variables, runClientId, autoSaveCounter, rbacStatus, rbacMissingRoles, rbacError, planClientIdMismatch, managementAccess } = privateContext;
  const githubRepository = variables.target;
  // BaseGithubActions/gaConfig.ts and its plan access checks consume these variable names.
  const populate = runClientId ? { AZURE_CLIENT_ID: runClientId, AZURE_PLAN_CLIENT_ID: runClientId } : undefined;
  const differsFromGithub = !!runClientId && AZURE_APP_KEYS.some((key) => variables.values[key] !== runClientId);
  const hasSavedValues = AZURE_APP_KEYS.some((key) => !!variables.values[key]);
  const missingSavedValues = hasSavedValues && AZURE_APP_KEYS.some((key) => !variables.values[key]);
  const spNotFound = rbacStatus === "sp-not-found";
  const rbacMissing = rbacStatus === "missing-role";
  const credentialMissing = rbacStatus === "missing-credential";
  const needsAttention = differsFromGithub || missingSavedValues || spNotFound || rbacMissing || credentialMissing
    || planClientIdMismatch || !!rbacError || variables.error;
  const lifecycle = baseCardContext.lifecycle;
  const defaultOpen = lifecycle === "complete" || needsAttention;
  const [panel, setPanel] = useState({ lifecycle, needsAttention, open: defaultOpen });
  if (panel.lifecycle !== lifecycle || panel.needsAttention !== needsAttention) {
    setPanel({ lifecycle, needsAttention, open: defaultOpen });
  }
  const keyErrors = spNotFound ? { AZURE_CLIENT_ID: "Not found in the selected tenant", AZURE_PLAN_CLIENT_ID: "Not found in the selected tenant" } : undefined;

  if (!githubRepository) {
    return null;
  }

  return (
    <CollapsiblePanel label="Results" id="azure-app-registration-v2-results" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {spNotFound && <Warning>This app registration doesn't exist in the selected tenant — create a new one.</Warning>}
        {rbacMissing && <Warning>The app is missing <b>{rbacMissingRoles.join(", ") || "access"}</b> on the selected subscription. Re-run this card to assign it.</Warning>}
        {credentialMissing && <Warning>The app isn't linked to this GitHub repository and environment. Re-run this card to link it.</Warning>}
        {planClientIdMismatch && <Warning>AZURE_PLAN_CLIENT_ID doesn't match AZURE_CLIENT_ID — re-run to bring it back in sync.</Warning>}
        {!privateContext.running && rbacError && managementAccess.status !== "checking" && managementAccess.status !== "warning" && <ErrorText>Failed to verify access roles — check your permissions and try again.</ErrorText>}
        {variables.error && <ErrorText>Couldn't load the saved GitHub variables. Refresh to try again.</ErrorText>}
        <CloudVariableDetailV2
          keys={AZURE_APP_KEYS}
          variables={variables}
          populate={populate}
          autoSaveCounter={autoSaveCounter}
          keyErrors={keyErrors}
          title="Saved to GitHub"
          showNotConfigured={!!runClientId || hasSavedValues || baseCardContext.lifecycle === "commit"}
          saveHint={({ dirty }) => dirty
            ? <SaveHint>Unsaved change — save to apply.</SaveHint>
            : differsFromGithub
              ? <SaveHint>Doesn't match what's saved to GitHub — run it again to save it.</SaveHint>
              : undefined}
        />
      </Box>
    </CollapsiblePanel>
  );
}

function ActionContent({ baseCardContext, privateContext }: UseAzureAppRegistrationV2) {
  const {
    appName,
    steps,
    running,
    runAllowed,
    run,
    reset,
    managementAccess,
  } = privateContext;

  const { done, spNotFound, rbacMissing, credentialMissing, varHasAny, isDisabled } = useActionState(baseCardContext, privateContext);

  if (steps.length === 0) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          <Button
            variant="contained"
            onClick={() => void run()}
            disabled={!runAllowed || isDisabled}
            sx={{ py: 0.85, px: 2.5 }}
          >
            {rbacMissing ? "Re-run to assign Reader access on this subscription" : done || credentialMissing ? "Re-run app registration" : "Create app registration"}
          </Button>
          {managementAccess.status === "error" && (
            <WarningNotice message="Couldn't verify the required access. Assigning Reader to the app requires permission to manage role assignments on the selected subscription, such as Owner, User Access Administrator or Role Based Access Control Administrator. Global Administrator and organisation consent do not grant Azure subscription access. Check the prerequisites above, then recheck." />
          )}
          {varHasAny && !done && !rbacMissing && !credentialMissing && !spNotFound && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main" }} />
              <Typography color="warning.main">This replaces the saved Azure app IDs for the selected GitHub environment.</Typography>
            </Box>
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25, borderLeft: "2px solid", borderColor: "divider", pl: 1.5 }}>
      {steps.map((step) => (
        <StepRow key={step.id} step={step} />
      ))}
      {running && <StatusText>Running...</StatusText>}
      <ProcessRetryNotice started={steps.length > 0} />
      {!running && (
        <Button size="small" onClick={reset} sx={{ alignSelf: "flex-start", mt: 0.5, color: "text.muted", "&:hover": { color: "primary.main" } }}>
          ↩ Try again
        </Button>
      )}
    </Box>
  );
}

function CardContentMain({ baseCardContext, privateContext }: UseAzureAppRegistrationV2) {
  const { variables } = privateContext;
  const githubRepository = variables.target;

  return (
    <>
      <Intro />
      <PrerequisitesPanel baseCardContext={baseCardContext} privateContext={privateContext} />
      <ActionContent baseCardContext={baseCardContext} privateContext={privateContext} />
      {githubRepository && (
        <ResultsPanel
          key={JSON.stringify([githubRepository.account.id, githubRepository.repository.name, githubRepository.environment.name])}
          baseCardContext={baseCardContext}
          privateContext={privateContext}
        />
      )}
    </>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const cardHook = useAzureAppRegistrationV2(appCtx);
  const { baseCardContext, privateContext } = cardHook;
  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={privateContext.appContext} privateContext={privateContext}
      blockedIntro={<Intro />}
      action={<Action privateContext={privateContext} />}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
