/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import ExternalLink from "../../components/ExternalLink/ExternalLink";
import WarningNotice from "../../components/WarningNotice/WarningNotice";
import ErrorText from "../../components/ErrorText/ErrorText";
import { azureAccessUrl, azurePimUrl, entraOverviewUrl, entraPimUrl } from "./accessUrls";
import type { CardResourceAccessV2, EntraAccessGap } from "./useAzureCardAccessV2";
import type { AccessFailure } from "./accessErrors";

function failureText(failure: AccessFailure): string {
  if (failure.operation === "check") return "Couldn't verify access. Recheck, or sign in again if the problem continues.";
  if (failure.operation === "elevate") return "Couldn't elevate access. Check your Global Administrator access in Entra, then recheck.";
  if (failure.operation === "register") return "Couldn't register the Azure services. Check the required access, then retry.";
  if (failure.operation === "consent") return "Couldn't obtain consent. Check the required permissions in Entra, then recheck.";
  switch (failure.kind) {
    case "denied": return "Azure denied this update. Check the required access, then retry.";
    case "sign_in": return "Azure requires you to sign in again before retrying this update.";
    case "network": return "Couldn't reach Azure. Check your connection, then retry.";
    case "unknown": return "Couldn't complete this update. Recheck access, then retry.";
  }
}

function EntraRoleNotice({ gap, retry }: { gap: EntraAccessGap; retry: () => void }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <WarningNotice message={gap.role
      ? `To continue, you need the ${gap.role} role or the following equivalent permissions in Microsoft Entra:`
      : "To continue, you need the following permissions in Microsoft Entra:"}>
      <Box component="ul" sx={{ m: 0, pl: 3 }}>
        {(showAll ? gap.permissions : gap.permissions.slice(0, 3)).map((permission) => (
          <Typography component="li" key={permission}>{permission}</Typography>
        ))}
      </Box>
      {gap.permissions.length > 3 && (
        <Button size="small" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show less" : `Show ${gap.permissions.length - 3} more`}
        </Button>
      )}
      <Typography>
        Obtain the required access in <ExternalLink href={entraOverviewUrl} label="Open Microsoft Entra ID">Entra</ExternalLink>,
        {" "}or activate an eligible role in <ExternalLink href={entraPimUrl} label="Open Entra roles in PIM">PIM</ExternalLink>, then recheck.
      </Typography>
      <Button size="small" variant="outlined" onClick={retry}>Recheck Entra roles</Button>
    </WarningNotice>
  );
}

export default function AzureAccessCheck({ access, tenantId }: { access: CardResourceAccessV2; tenantId?: string }) {
  if (access.status === "idle" || access.status === "ready") return null;
  if (access.status === "checking") return <Typography role="status">Checking Azure resource access...</Typography>;
  if (access.status === "error") return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <ErrorText>{access.failure ? failureText(access.failure) : "Couldn't verify access. Recheck, or sign in again if the problem continues."}</ErrorText>
      <Button variant="outlined" onClick={() => access.retry()}>Recheck resource access</Button>
    </Box>
  );
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {access.missingConsent.length > 0 && (
        <WarningNotice tone="info" message="This card needs your permission to continue. Click Grant consent to allow it.">
          <Box component="ul" sx={{ m: 0, pl: 3 }}>
            {access.missingConsent.map((scope) => <Typography component="li" key={scope}>{scope}</Typography>)}
          </Box>
          <Button variant="contained" onClick={access.grantConsent}>Grant consent</Button>
        </WarningNotice>
      )}
      {access.unregisteredProviders.length > 0 && (
        <WarningNotice tone="info" message="Some Azure services this card uses aren't turned on in this subscription yet. To continue, click Register providers.">
          <Box component="ul" sx={{ m: 0, pl: 3 }}>
            {access.unregisteredProviders.map((provider) => <Typography component="li" key={provider}>{provider}</Typography>)}
          </Box>
          <Button variant="contained" onClick={() => void access.registerProviders()} disabled={access.registeringProviders} aria-busy={access.registeringProviders}>
            {access.registeringProviders ? "Registering..." : "Register providers"}
          </Button>
        </WarningNotice>
      )}
      {access.missingEntra && <EntraRoleNotice gap={access.missingEntra} retry={() => access.retry()} />}
      {access.missingRoles.map((gap, index) => (
        <WarningNotice key={`${gap.principalId}:${index}`} message={gap.principalId
          ? `Principal ${gap.principalId} needs access at the following scopes:`
          : "You need access at the following scopes:"}>
          {gap.requirements.map(({ scope, actions, dataActions = [] }) => (
            <Box key={scope}>
              <ExternalLink href={azureAccessUrl(scope, tenantId)} label={`Open Azure access control for ${scope}`}>{scope}</ExternalLink>
              {actions.length > 0 && <Typography>Missing permissions: {actions.join(", ")}</Typography>}
              {dataActions.length > 0 && <Typography>Missing data permissions: {dataActions.join(", ")}</Typography>}
            </Box>
          ))}
          {!gap.principalId && (
            <Typography>
              Obtain the required access, or activate an eligible role in <ExternalLink href={azurePimUrl} label="Open Azure resource roles in PIM">PIM</ExternalLink>, then recheck.
            </Typography>
          )}
          {gap.principalId && <Typography>Assign this principal the required access in Azure IAM, then recheck.</Typography>}
          <Button size="small" variant="outlined" onClick={() => access.retry()}>Recheck resource access</Button>
        </WarningNotice>
      ))}
      {access.needsElevation && (
        <WarningNotice tone="info" message={access.elevated
          ? "Your access is elevated. Azure can take a few minutes to apply it; then click Recheck resource access to continue."
          : "This card needs access at the tenant root. To continue as a Global Administrator, click Elevate access."}>
          <Typography>
            Check your role and manage access elevation in <ExternalLink href={entraOverviewUrl} label="Open Microsoft Entra ID">Entra</ExternalLink>.
            {" "}Turn elevation off again when this card is done.
          </Typography>
          {!access.elevated && (
            <Button variant="contained" onClick={() => void access.elevateAccess()} disabled={access.elevating} aria-busy={access.elevating}>
              {access.elevating ? "Elevating..." : "Elevate access"}
            </Button>
          )}
          <Button variant="outlined" onClick={() => access.retry()}>Recheck resource access</Button>
        </WarningNotice>
      )}
    </Box>
  );
}
