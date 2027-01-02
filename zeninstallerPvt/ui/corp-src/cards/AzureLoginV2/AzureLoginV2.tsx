/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Component, useState, type ReactNode } from "react";
import { Box, Button, CircularProgress, MenuItem, Select, TextField, Typography } from "@mui/material";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import ViewLink from "../../components/ViewLink/ViewLink";
import { getEntraOverviewUrl, getEntraPimUrl } from "../../logic/consoleUrls";
import ErrorText from "../../components/ErrorText/ErrorText";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import ExternalLink from "../../components/ExternalLink/ExternalLink";
import FieldLabel from "../../components/FieldLabel/FieldLabel";
import StatusText from "../../components/StatusText/StatusText";
import type { UseAzureLoginV2 } from "./useAzureLoginV2";
import { useAzureLoginV2 } from "./useAzureLoginV2";
import { tenantDisplayName } from "./tenant";

// The same links as AzureLogin's config, kept here so this card does not depend on that folder.
const CREATE_ACCOUNT_URL = `${import.meta.env.VITE_DOCS_URL ?? ""}/Creating_AZURE_account`;
const CREATE_TENANT_URL = "https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account?icid=portal";
const TENANT_ID_URL = "https://portal.azure.com/#view/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/~/Overview";

class CardBoundary extends Component<{ label: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch() {
    console.error("Azure Login: section render failed", {
      section: this.props.label, correlationId: crypto.randomUUID().replaceAll("-", ""), systemInitiated: true,
    });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Box role="alert">
        <Typography>Couldn't display {this.props.label}.</Typography>
        <Button onClick={() => this.setState({ failed: false })}>Try displaying again</Button>
      </Box>
    );
  }
}
function Intro() {
  return (
    <Typography component="p" variant="intro">
      Sign in with a Microsoft account that can access the Entra tenant you want to configure. Microsoft may request consent for basic permissions during sign-in. Your authentication token stays in this browser session and is not stored on our servers.
    </Typography>
  );
}

function CardContentMain({ baseCardContext, privateContext }: UseAzureLoginV2) {
  const [manualFallback, setManualFallback] = useState("");
  const {
    signedInUsername,
    loginError,
    tenants,
    manualTenantId,
    tenantIdError,
    expiredUsername,
    renewing,
    renewError,
    signInAgain,
    tenantsLoaded,
    tenantsError,
    tenantPinned,
    login,
    logout,
    setManualTenantId,
    selectTenant,
    consent,
    consentChecking,
    consentError,
    consentBusy,
    consentSkipped,
    consentFailed,
    issue,
    requestConsent,
    continueWithoutConsent,
    recheckConsent,
  } = privateContext;
  const currentState = baseCardContext.stateMachine?.currentState;
  const redirecting = currentState === "signing-in";
  const confirming = currentState === "confirming-tenant";
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <CardBoundary label="introduction"><Intro /></CardBoundary>

      <CardBoundary label="sign-in and consent">
        {expiredUsername && issue === "session" && (
          <WarningNotice
            tone="info"
            message={<>Your Azure sign-in for <Box component="span" data-sensitive="true">{expiredUsername}</Box> has run out. Signing in again may request consent.</>}
          >
            <Button variant="contained" size="small" onClick={() => void signInAgain()} disabled={renewing} aria-busy={renewing} sx={{ alignSelf: "flex-start" }}>
              Sign in again
            </Button>
            {renewError && <ErrorText>{renewError}</ErrorText>}
          </WarningNotice>
        )}

        {!signedInUsername ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
            <Button
              variant="contained"
              onClick={() => void login(crypto.randomUUID().replaceAll("-", ""))}
              disabled={redirecting}
              startIcon={redirecting ? <CircularProgress size={14} sx={{ color: "text.disabled" }} /> : undefined}
              sx={{ alignSelf: "flex-start" }}
            >
              {redirecting ? "Connecting..." : "Sign in with Azure"}
            </Button>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexWrap: "wrap" }}>
              <Typography variant="body1">To create a new Azure account, follow this guide:</Typography>
              <ExternalLink href={CREATE_ACCOUNT_URL} label="How to create a free Azure account">
                How to create a free Azure account
              </ExternalLink>
              <Typography variant="body1">A payment method is required for verification; you are not charged unless you upgrade to Pay As You Go.</Typography>
            </Box>
            {loginError && issue === "session" && <ErrorText>{loginError}</ErrorText>}
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography variant="body2">
                Signed in as{" "}
                <Box component="span" data-sensitive="true" sx={{ color: "success.main" }}>
                  <strong>{signedInUsername}</strong>
                </Box>
              </Typography>
              {/* A confirmation still in flight would put the account back after signing out. */}
              <Button
                size="small"
                onClick={logout}
                disabled={confirming || consentBusy}
                variant="contained"
                color="error"
                sx={{ minWidth: 0, py: 0.25 }}
              >
                Sign out
              </Button>
            </Box>

            {/* Tenant */}
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 0.75 }}>
                <FieldLabel id="azure-tenant-v2-label" htmlFor="azure-tenant-v2-select" sx={{ mb: 0 }}>
                  Select or enter your Azure Tenant ID.
                </FieldLabel>
                <br />
                {!tenantPinned && (
                  <>
                    <ExternalLink href={TENANT_ID_URL} label="Find your Tenant ID in Microsoft Entra ID">
                      You can find your Tenant ID in Microsoft Entra
                    </ExternalLink>
                    {" or "}
                    <ExternalLink href={CREATE_TENANT_URL} label="Create an Azure account and organization tenant">
                      Create a new organization tenant
                    </ExternalLink>
                  </>
                )}
              </Box>

              {!tenantsLoaded ? (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1 }}>
                  <CircularProgress size={16} color="inherit" aria-hidden="true" />
                  <StatusText>Loading tenants...</StatusText>
                </Box>
              ) : tenants.length > 0 ? (
                <Select
                  disabled={tenantPinned || confirming || consentBusy}
                  id="azure-tenant-v2-select"
                  labelId="azure-tenant-v2-label"
                  data-sensitive="true"
                  size="small"
                  value={manualTenantId || ""}
                  onChange={(event) => selectTenant(event.target.value, true)}
                  displayEmpty
                  renderValue={(value) => {
                    if (!value) return <Typography variant="body1">Select a tenant</Typography>;
                    return <Typography variant="body1">{tenantDisplayName(tenants, value)}</Typography>;
                  }}
                  sx={{ minWidth: { xs: 0, sm: 380 }, width: "100%" }}
                >
                  {tenants.map((tenant) => (
                    <MenuItem key={tenant.tenantId} value={tenant.tenantId} sx={{ py: 0.75 }}>
                      <Box>
                        <Typography variant="body1">{tenant.displayName}</Typography>
                        <Typography variant="body1" data-sensitive="true">
                          {tenant.tenantId}
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              ) : (
                <Box
                  component="form"
                  // A real submit lets the browser record the value, so it offers it back next time.
                  onSubmit={(event) => {
                    event.preventDefault();
                    selectTenant(manualTenantId, true);
                  }}
                  sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}
                >
                  <TextField
                    size="small"
                    name="azure-tenant"
                    id="azure-tenant-v2-select"
                    autoComplete="on"
                    disabled={tenantPinned}
                    placeholder="Tenant ID"
                    value={manualTenantId}
                    onChange={(event) => setManualTenantId(event.target.value)}
                    sx={{ minWidth: { xs: 0, sm: 320 }, width: "100%" }}
                    className="corpTechnicalInput"
                  />
                  <Button variant="contained" size="small" type="submit" disabled={!manualTenantId.trim() || confirming || consentBusy}>
                    Confirm tenant
                  </Button>
                </Box>
              )}
              {tenantsError && <WarningNotice message={tenantsError} />}
              {tenantsError && tenants.length > 0 && !tenantPinned && (
                <Box component="form" onSubmit={(event) => {
                  event.preventDefault();
                  selectTenant(manualFallback, true);
                }}>
                  <TextField size="small" label="Tenant ID" value={manualFallback} onChange={(event) => setManualFallback(event.target.value)} />
                  <Button type="submit" disabled={!manualFallback.trim() || confirming || consentBusy}>Confirm tenant</Button>
                </Box>
              )}
              {tenantsLoaded && tenants.length > 0 && manualTenantId && (currentState === "selecting-tenant" || currentState === "error") && (
                <Button variant="contained" size="small" disabled={confirming || consentBusy} onClick={() => selectTenant(manualTenantId, true)}>
                  Confirm tenant
                </Button>
              )}
              {tenantIdError && issue === "tenant" && (
                <Box sx={{ mt: 0.75 }}>
                  <ErrorText>{tenantIdError}</ErrorText>
                </Box>
              )}
            </Box>
            {consentChecking && <StatusText>Checking consent...</StatusText>}
            {consentError && (issue === "consent-check" || issue === "consent-request") && <ErrorText>{consentError}</ErrorText>}
            {consentSkipped && (
              <WarningNotice message="Continuing without full consent. Some cards or actions may not work." />
            )}
            {consentFailed && issue === "consent-request" && (
              <Typography>
                Review your access or activate an eligible role in{" "}
                <ExternalLink href={getEntraPimUrl()} label="Privileged Identity Management">PIM</ExternalLink>, then retry.
              </Typography>
            )}
            {consentFailed && !consentSkipped && (
              <StatusText>You can continue without consent. Other cards may require sign-in or additional access.</StatusText>
            )}
            {consent.lifecycle !== "consent-granted" && !confirming && (
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                {consentFailed && !consentSkipped && (
                  <Button variant="contained" onClick={continueWithoutConsent} disabled={consentBusy}>
                    Continue without consent
                  </Button>
                )}
                {["tenant-confirmed", "consent-skipped"].includes(consent.lifecycle) && (
                  <>
                    <Button variant="contained" onClick={() => void requestConsent()} disabled={consentBusy}>Request consent</Button>
                    <Button onClick={recheckConsent} disabled={consentChecking || consentBusy}>Recheck consent</Button>
                  </>
                )}
              </Box>
            )}
            {consent.lifecycle === "consent-granted" && (
              <StatusText>
                ✓{" "}
                <ExternalLink href={consent.permissionsUrl} label="Consent granted">
                  Consent granted
                </ExternalLink>
              </StatusText>
            )}
          </Box>
        )}
      </CardBoundary>
    </Box>
  );
}

function AzureLoginActionButton() {
  return <ViewLink href={getEntraOverviewUrl()} label="Entra ID" />;
}

function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const cardHook = useAzureLoginV2(appCtx);
  const { baseCardContext, privateContext } = cardHook;
  const state = baseCardContext.stateMachine?.currentState;
  const consentChecked = !privateContext.consentChecking && !privateContext.consentBusy
    && (!!privateContext.consentError || (privateContext.consentScopes.length > 0 && privateContext.consentResults.length === privateContext.consentScopes.length));
  const awaitingAction = !!privateContext.signedInUsername && privateContext.tenantsLoaded && !privateContext.initialTenantPending
    && (state === "selecting-tenant" || (state === "error" && !!privateContext.tenantIdError) || (state === "tenant-confirmed" && consentChecked));
  const [expansion, setExpansion] = useState({ awaitingAction, expanded: awaitingAction });
  if (expansion.awaitingAction !== awaitingAction) {
    setExpansion({ awaitingAction, expanded: awaitingAction || expansion.expanded });
  }

  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={privateContext.appContext} privateContext={privateContext}
      expanded={expansion.expanded} onToggle={() => setExpansion((current) => ({ ...current, expanded: !current.expanded }))}
      blockedIntro={<CardBoundary label="introduction"><Intro /></CardBoundary>}
      ribbonButtonsPanel={<AzureLoginActionButton />}
    >
      <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
    </BaseCard>
  );
}

export default function AzureLoginV2(props: CardEntrypointProps) {
  return <CardBoundary label="Azure Login"><CardEntrypoint {...props} /></CardBoundary>;
}
