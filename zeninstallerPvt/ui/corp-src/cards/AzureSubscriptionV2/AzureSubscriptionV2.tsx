/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState } from "react";
import { Box, Button, Link, MenuItem, Select, Typography } from "@mui/material";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { warningMessageIconSx } from "../../config/styles";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import ErrorText from "../../components/ErrorText/ErrorText";
import FieldLabel from "../../components/FieldLabel/FieldLabel";
import ExternalLink from "../../components/ExternalLink/ExternalLink";
import ViewLink from "../../components/ViewLink/ViewLink";
import { AZURE_PIM_ACTIVATION_URL, AZURE_SUBSCRIPTIONS_URL, getAzureSubscriptionUrl } from "../../logic/consoleUrls";
import { AZURE_TARGET_KEYS } from "../../logic/variables";
import CloudVariableDetailV2 from "../CloudVariableDetailV2";
import { azureLoginCardId } from "./stateMachine";
import { useAzureSubscriptionV2, type UseAzureSubscriptionV2 } from "./useAzureSubscriptionV2";

function Intro() {
  return (
    <Typography variant="body1" color="text.secondary">
      Pick the subscription to deploy into. This is where the resource group, storage account and DNS zone will be created, and it's saved to GitHub so the
      pipeline uses the same target.
    </Typography>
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

function Action({ subscriptionId, tenantId }: { subscriptionId: string; tenantId: string | null }) {
  return (
    <ViewLink
      href={subscriptionId ? getAzureSubscriptionUrl(tenantId ?? undefined, subscriptionId) : AZURE_SUBSCRIPTIONS_URL}
      label={subscriptionId ? "Open Azure subscription" : "Browse Azure subscriptions"}
    />
  );
}

function TenantSection({ tenantId }: Pick<UseAzureSubscriptionV2["privateContext"], "tenantId">) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
      <Typography color="text.muted">
        Tenant: <Box component="span" data-sensitive="true" sx={{ color: "text.primary" }}>{tenantId}</Box>
      </Typography>
      <Link component="a" href={`#card-${azureLoginCardId}`} sx={{ py: 0, px: 0.5, textAlign: "left" }}>
        Change on Azure login →
      </Link>
    </Box>
  );
}

function SubscriptionAccess({ privateContext }: UseAzureSubscriptionV2) {
  const {
    subscriptions,
    subscriptionsRefreshing,
    subscriptionsRefreshError,
    refreshSubscriptions,
    subsError,
    showAccessGuidance,
  } = privateContext;
  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography>Subscription access</Typography>
        <Button
          size="small"
          disabled={subscriptionsRefreshing}
          onClick={() => void refreshSubscriptions()}
        >
          {subscriptionsRefreshing ? "Refreshing..." : "Refresh subscriptions"}
        </Button>
      </Box>
      {subsError ? (
        <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
          <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main" }} />
          <Typography color="warning.main">{subsError}</Typography>
        </Box>
      ) : (
        <Typography color="text.secondary">Enabled subscriptions available: {subscriptions.length}</Typography>
      )}
      {showAccessGuidance && (
        <ExternalLink href={AZURE_PIM_ACTIVATION_URL} label="Activate an eligible Azure resource role in PIM">
          Activate an eligible Azure resource role in PIM
        </ExternalLink>
      )}
      {subscriptionsRefreshError && (
        <Typography role="status" color="warning.main" sx={{ mt: 0.75 }}>
          Failed to refresh subscriptions — the existing list is still available.
        </Typography>
      )}
    </Box>
  );
}

function SubscriptionSelection({ privateContext }: UseAzureSubscriptionV2) {
  const { subscriptions, selectedSubscriptionId, setSelectedSubscriptionId, subsError } = privateContext;
  if (subsError) return null;
  return (
    <Box component="section" aria-label="Actions">
      <FieldLabel id="azure-subscription-v2-label" htmlFor="azure-subscription-v2-select">Subscription</FieldLabel>
      <Select
        id="azure-subscription-v2-select"
        aria-labelledby="azure-subscription-v2-label"
        size="small"
        value={selectedSubscriptionId}
        displayEmpty
        renderValue={(value) => {
          if (!value) return <Typography color="text.muted">Select a subscription</Typography>;
          const name = subscriptions.find((option) => option.id === value)?.displayName ?? value;
          return <Typography data-sensitive="true">{name}</Typography>;
        }}
        sx={{ minWidth: { xs: 0, sm: 380 }, width: "100%" }}
      >
        {subscriptions.map((option) => (
          // onClick rather than the Select's onChange, which skips picking the subscription already selected.
          <MenuItem key={option.id} value={option.id} onClick={() => setSelectedSubscriptionId(option.id)} sx={{ py: 0.75 }}>
            <Box>
              <Typography data-sensitive="true">{option.displayName}</Typography>
              <Typography data-sensitive="true" variant="body2" color="text.muted">{option.id}</Typography>
            </Box>
          </MenuItem>
        ))}
      </Select>
    </Box>
  );
}

function PrerequisitesPanel({ baseCardContext, privateContext }: UseAzureSubscriptionV2) {
  const lifecycle = baseCardContext.lifecycle;
  const needsAttention = !!privateContext.subsError || !!privateContext.subscriptionsRefreshError;
  const [panel, setPanel] = useState({ lifecycle, needsAttention, open: needsAttention });
  if (panel.lifecycle !== lifecycle || panel.needsAttention !== needsAttention) {
    setPanel({ lifecycle, needsAttention, open: needsAttention });
  }

  return (
    <CollapsiblePanel label="Prerequisites" id="azure-subscription-v2-prerequisites" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <TenantSection tenantId={privateContext.tenantId} />
        <SubscriptionAccess baseCardContext={baseCardContext} privateContext={privateContext} />
      </Box>
    </CollapsiblePanel>
  );
}

function ResultsPanel({ baseCardContext, privateContext }: UseAzureSubscriptionV2) {
  const { github, variables, populate, populateCount, differsFromGithub } = privateContext;
  const lifecycle = baseCardContext.lifecycle;
  const needsAttention = differsFromGithub || variables.error;
  const [panel, setPanel] = useState({ lifecycle, needsAttention, open: lifecycle === "complete" || needsAttention });
  if (panel.lifecycle !== lifecycle || panel.needsAttention !== needsAttention) {
    setPanel({ lifecycle, needsAttention, open: lifecycle === "complete" || needsAttention });
  }
  if (!github) return null;

  return (
    <CollapsiblePanel label="Results" id="azure-subscription-v2-results" open={panel.open} onToggle={() => setPanel((value) => ({ ...value, open: !value.open }))}>
      {variables.error && <ErrorText>Couldn't load the saved GitHub variables. Refresh to try again.</ErrorText>}
      <CloudVariableDetailV2
        key={JSON.stringify([github.account.id, github.repository.name, github.environment.name])}
        keys={AZURE_TARGET_KEYS}
        variables={variables}
        populate={populate}
        populateCounter={populateCount}
        preserveDirtyOnSync
        hiddenKeys={["VITE_AZURE_TENANT_ID"]}
        title="Saved to GitHub"
        showNotConfigured={!!populate || !!variables.values.AZURE_TENANT_ID || !!variables.values.AZURE_SUBSCRIPTION_ID}
        saveHint={({ dirty }) => dirty
          ? <SaveHint>Unsaved change — save to apply.</SaveHint>
          : differsFromGithub
            ? <SaveHint>Doesn't match what's saved to GitHub — pick the subscription again, then save.</SaveHint>
            : undefined}
      />
    </CollapsiblePanel>
  );
}

function CardContentMain({ baseCardContext, privateContext }: UseAzureSubscriptionV2) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Intro />
      <PrerequisitesPanel baseCardContext={baseCardContext} privateContext={privateContext} />
      <SubscriptionSelection baseCardContext={baseCardContext} privateContext={privateContext} />
      <ResultsPanel baseCardContext={baseCardContext} privateContext={privateContext} />
    </Box>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const cardHook = useAzureSubscriptionV2(appCtx);
  const { baseCardContext, privateContext } = cardHook;
  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={privateContext.appContext} privateContext={privateContext}
      blockedIntro={<Intro />}
      action={<Action subscriptionId={privateContext.selectedSubscriptionId} tenantId={privateContext.tenantId} />}
    >
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default CardEntrypoint;
