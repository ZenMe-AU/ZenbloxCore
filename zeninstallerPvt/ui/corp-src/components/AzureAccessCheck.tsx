/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Fragment, type ReactNode } from "react";
import { Box, Button, Typography } from "@mui/material";
import StepRow from "../cards/StepRow/StepRow";
import Caption from "./Caption";
import ExternalLink from "./ExternalLink";
import WarningNotice from "./WarningNotice";
import { AZURE_PIM_ACTIVATION_URL, getEntraOverviewUrl, getEntraUsersUrl, getEntraPimUrl } from "../logic/consoleUrls";
import type { ResourceGroupCreationAccess } from "../hooks/util/useAzureAccessCheck";
import type { CardResourceAccess } from "../hooks/util/useAzureCardAccess";

type Access = ResourceGroupCreationAccess & Partial<Pick<CardResourceAccess,
  "missingRoles" | "missingEntra" | "unregisteredProviders" | "registeringProviders" | "registerProviders" | "missingConsent" | "grantConsent" |
  "needsElevation" | "elevated" | "elevating" | "elevateAccess">>;

const noticeButtonSx = { alignSelf: "flex-start", minWidth: 0, px: 1 } as const;

const entraProperties = (
  <ExternalLink href={getEntraOverviewUrl()} label="Open Microsoft Entra ID overview">Microsoft Entra ID → Overview → Properties</ExternalLink>
);

// The text with the PIM activation URL turned into a link.
// TODO: find the authorization from the sign-in data instead.
const withPimLink = (text: string) => text.split(AZURE_PIM_ACTIVATION_URL).map((part, index) => (
  <Fragment key={index}>
    {index > 0 && (
      <ExternalLink href={AZURE_PIM_ACTIVATION_URL} label="Activate an Azure resource role in PIM">
        PIM - My roles - Azure resources
      </ExternalLink>
    )}
    {part}
  </Fragment>
));

// Format missing Entra roles error with links to Entra ID and PIM
const formatMissingEntraRolesErrorWithLinks = (message: string | undefined | null): ReactNode => {
  if (!message) return null;
  // For now, replace the last line with links
  const lastLineIdx = message.lastIndexOf("Contact your tenant administrator");
  if (lastLineIdx === -1) return message;

  return (
    <Box component="span" sx={{ whiteSpace: "normal" }}>
      {message.substring(0, lastLineIdx)}
      Assign the roles in{" "}
      <ExternalLink href={getEntraUsersUrl()} label="Microsoft Entra ID Users tab">
        Microsoft Entra ID
      </ExternalLink>{" "}
      or{" "}
      <ExternalLink href={getEntraPimUrl()} label="Microsoft Entra ID PIM tab">
        activate them in PIM
      </ExternalLink>
    </Box>
  );
};

export default function AzureAccessCheck({ access, resourceAccess = false, errorStyle = false }: { access: Access; resourceAccess?: boolean; errorStyle?: boolean }) {
  const {
    missingRoles, missingEntra, unregisteredProviders = [], registeringProviders = false, registerProviders, missingConsent = [], grantConsent,
    needsElevation = false, elevated = false, elevating = false, elevateAccess,
  } = access;
  // Elevating is the one fix a button gives.
  const canElevate = needsElevation && !!elevateAccess;
  switch (access.status) {
    // Nothing to show when every check passed — the enabled card action is the signal.
    case "idle":
    case "ready":
      return null;
    case "checking":
      return (
        <Box role="status" aria-live="polite" sx={{ minWidth: 0 }}>
          <StepRow step={{ id: "subscription-access", label: resourceAccess ? "Checking Azure resource access..." : "Checking subscription Contributor access...", status: "running" }} />
        </Box>
      );
    // The check ran and found something missing: a warning box and a button for each kind, all at once.
    case "warning":
      return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0, overflowWrap: "anywhere" }}>
          {!!missingConsent.length && grantConsent && (
            <WarningNotice tone="info" message="This card needs your permission to continue. Click Grant consent to allow it.">
              <Button size="small" variant="contained" onClick={grantConsent} sx={noticeButtonSx}>Grant consent</Button>
            </WarningNotice>
          )}
          {!!unregisteredProviders.length && registerProviders && (
            <WarningNotice tone="info" message="Some Azure services this card uses aren't turned on in this subscription yet. To continue, click Register providers.">
              <Button size="small" variant="contained" onClick={() => void registerProviders()} disabled={registeringProviders}
                aria-busy={registeringProviders} sx={noticeButtonSx}>
                {registeringProviders ? "Registering..." : "Register providers"}
              </Button>
            </WarningNotice>
          )}
          {missingEntra && (
            <WarningNotice message={<Box component="span" sx={{ whiteSpace: "pre-line" }}>{formatMissingEntraRolesErrorWithLinks(missingEntra)}</Box>}>
              <Button size="small" variant="outlined" onClick={access.retry} sx={noticeButtonSx}>Recheck Entra roles</Button>
            </WarningNotice>
          )}
          {missingRoles && (
            <WarningNotice
              tone={canElevate ? "info" : "warning"}
              message={!canElevate ? <Box component="span" sx={{ whiteSpace: "pre-line" }}>{withPimLink(missingRoles)}</Box>
                : elevated ? <>Your access is elevated. Azure can take a few minutes to apply it; then click Recheck resource access to continue. Turn it off again in {entraProperties} once this card is done.</>
                  : "This card needs access at the tenant root. To continue as a Global Administrator, click Elevate access."}
            >
              {/* Only when the tenant root is missing, which elevating fixes. */}
              {needsElevation && !canElevate && (
                <Caption>
                  {elevated
                    ? <>Your access is elevated. Azure can take a few minutes to apply it, so recheck then. Turn it off again in {entraProperties} once this card is done.</>
                    : <>A Global Administrator gets this by elevating access: Elevate access below, or Access management for Azure resources in {entraProperties}. Otherwise, ask someone with Owner or User Access Administrator on the tenant root management group to assign you a role there.</>}
                </Caption>
              )}
              {canElevate && !elevated && (
                <Caption>Not a Global Administrator? Ask someone with Owner or User Access Administrator on the tenant root management group for a role there.</Caption>
              )}
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                {needsElevation && !elevated && elevateAccess && (
                  <Button size="small" variant="contained" onClick={() => void elevateAccess()} disabled={elevating} aria-busy={elevating} sx={noticeButtonSx}>
                    {elevating ? "Elevating..." : "Elevate access"}
                  </Button>
                )}
                <Button size="small" variant="outlined" onClick={access.retry} sx={noticeButtonSx}>Recheck resource access</Button>
              </Box>
            </WarningNotice>
          )}
        </Box>
      );
    // The check couldn't run.
    case "error":
      return (
        <Box sx={{ minWidth: 0 }}>
          <Box role="alert" sx={{
            backgroundColor: "background.default", border: "1px solid", borderColor: errorStyle ? "error.main" : "warning.main",
            borderRadius: 1, px: 2, py: 1.25, minWidth: 0, overflowWrap: "anywhere",
          }}>
            <Typography color={errorStyle ? "error.main" : "warning.dark"} sx={{ whiteSpace: "pre-line" }}>
              {withPimLink(access.error ?? "")}
            </Typography>
          </Box>
          <Button variant="contained" sx={{ mt: 1, py: 0.85, px: 2.5 }} onClick={access.retry}>
            {resourceAccess ? "Recheck resource access" : "Recheck subscription access"}
          </Button>
        </Box>
      );
  }
}
