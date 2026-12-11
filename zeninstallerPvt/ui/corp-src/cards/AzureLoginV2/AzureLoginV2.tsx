/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box, Button, CircularProgress, MenuItem, Select, TextField, Typography } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import BaseCard, { type CardEntrypointProps } from "../../components/baseCard";
import ViewLink from "../../components/ViewLink";
import { getEntraOverviewUrl } from "../../logic/consoleUrls";
import ConfigErrorNotice from "../../components/ConfigErrorNotice";
import ErrorText from "../../components/ErrorText";
import WarningNotice from "../../components/WarningNotice";
import ExternalLink from "../../components/ExternalLink";
import FieldLabel from "../../components/FieldLabel";
import StatusText from "../../components/StatusText";
import type { UseAzureLoginV2 } from "./useAzureLoginV2";
import { useAzureLoginV2 } from "./useAzureLoginV2";
import { tenantDisplayName } from "./tenant";

// The same links as AzureLogin's config, kept here so this card does not depend on that folder.
const CREATE_ACCOUNT_URL = `${import.meta.env.VITE_DOCS_URL ?? ""}/Creating_AZURE_account`;
const TENANT_ID_URL = "https://portal.azure.com/#view/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/~/Overview";


function Intro() {
  return (
    <Typography component="p" variant="intro">
      Sign in with a Microsoft account that can access the Entra tenant you want to configure. Your authentication token stays in this browser session and is not stored on our servers.
    </Typography>
  );
}

function Action() {
  return <ViewLink href={getEntraOverviewUrl()} label="Open Entra tenant overview" />;
}

export function CardContentMain({ baseCardContext, privateContext }: UseAzureLoginV2) {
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
    tenantPinned,
    login,
    logout,
    setManualTenantId,
    selectTenant,
    consent,
    consentScopes,
    consentResults,
    consentChecking,
    consentError,
    consentBusy,
    consentSkipped,
    requestConsent,
    continueWithoutConsent,
  } = privateContext;
  const currentState = baseCardContext.stateMachine?.currentState;
  const redirecting = currentState === "signing-in";
  const confirming = currentState === "confirming-tenant";
  const continueButton = (
    <Button variant="outlined" color={consentSkipped ? "success" : "secondary"} size="small"
      onClick={continueWithoutConsent} disabled={consentBusy} aria-pressed={consentSkipped}>
      Continue without consent
    </Button>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Intro />

      {expiredUsername && (
        <WarningNotice
          tone="info"
          message={<>Your Azure sign-in for <Box component="span" data-sensitive="true">{expiredUsername}</Box> has run out. To continue, click Sign in again.</>}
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
            onClick={login}
            disabled={redirecting}
            startIcon={redirecting ? <CircularProgress size={14} sx={{ color: "text.disabled" }} /> : undefined}
            sx={{ alignSelf: "flex-start" }}
          >
            {redirecting ? "Connecting..." : "Sign in with Azure"}
          </Button>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexWrap: "wrap" }}>
            <Typography variant="body1">To create a new Azure account, follow this guide:</Typography>
            <ExternalLink href={CREATE_ACCOUNT_URL} label="How to create a free Azure account">
              <>
                How to create a free Azure account <OpenInNewIcon fontSize="inherit" />
              </>
            </ExternalLink>
            <Typography variant="body1">A payment method is required for verification; you are not charged unless you upgrade to Pay As You Go.</Typography>
          </Box>
          {loginError && <ErrorText>{loginError}</ErrorText>}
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
                Tenant
              </FieldLabel>
              {!tenantPinned && (
                <ExternalLink href={TENANT_ID_URL} label="Find your Tenant ID in Microsoft Entra">
                  <>
                    Find your Tenant ID in Microsoft Entra <OpenInNewIcon fontSize="inherit" />
                  </>
                </ExternalLink>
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
                onChange={(event) => selectTenant(event.target.value)}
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
                  selectTenant(manualTenantId);
                }}
                sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}
              >
                <TextField
                  size="small"
                  name="azure-tenant"
                  id="azure-tenant-v2-select"
                  autoComplete="on"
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
            {tenantIdError && (
              <Box sx={{ mt: 0.75 }}>
                <ErrorText>{tenantIdError}</ErrorText>
              </Box>
            )}
          </Box>
          {consent.lifecycle === "consent-granted" ? (
            <StatusText>
              ✓{" "}
              <ExternalLink href={consent.permissionsUrl} label="Consent granted">
                <>Consent granted <OpenInNewIcon fontSize="inherit" /></>
              </ExternalLink>
            </StatusText>
          ) : (consent.lifecycle === "tenant-confirmed" || consent.lifecycle === "consent-skipped") && (
            <Box component="section" aria-label="Azure app consent" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Typography variant="sectionLabel">Azure app consent</Typography>
              <Typography>
                We request consent up front for all the permissions required by the cards on the app. Please grant consent on behalf of your organisation so that you won't get blocked later. This doesn't give the app permission to make any changes, it only allows the app to request permission to make changes. You can continue with individual consent but it's likely to cause consent issues later.
              </Typography>

              {consentChecking && <StatusText>Checking consent...</StatusText>}
              {consentError && <ErrorText>{consentError}</ErrorText>}
              {consent.lifecycle === "consent-skipped" && (
                <StatusText>Continuing without consent. Other cards will check their own required permissions.</StatusText>
              )}

              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Button variant="contained" size="small" onClick={() => void requestConsent()} disabled={consentBusy || consentChecking || consentScopes.length === 0 || (consentResults.length > 0 && consentResults.every((r) => r.user === "available"))}>
                  Grant consent
                </Button>
                {continueButton}
              </Box>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}

function CardEntrypoint({ appCtx }: CardEntrypointProps) {
  const cardHook = useAzureLoginV2(appCtx);
  const { baseCardContext, privateContext } = cardHook;
  const unconfigured = baseCardContext.stateMachine?.currentState === "unconfigured";
  return (
    <BaseCard
      baseCardContext={baseCardContext}
      appContext={privateContext.appContext} privateContext={privateContext}
      blockedIntro={<Intro />}
      descriptionId={unconfigured ? "azure-login-v2-config-error" : undefined}
      action={unconfigured ? undefined : <Action />}
    >
      {unconfigured ? (
        <>
          <Intro />
          <ConfigErrorNotice id="azure-login-v2-config-error" />
        </>
      ) : (
        <CardContentMain baseCardContext={baseCardContext} privateContext={privateContext} />
      )}
    </BaseCard>
  );
}

export default CardEntrypoint;
