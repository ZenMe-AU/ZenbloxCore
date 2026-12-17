/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box, Button, Typography } from "@mui/material";
import { getEntraGroupsUrl, getEntraPimUrl } from "../../logic/consoleUrls";
import ExternalLink from "../ExternalLink";
import WarningNotice from "../WarningNotice";

type Props = {
  membership: "non-member" | "external" | "error";
  membershipError: string | null;
  onRetry?: () => void;
  onGrantConsent?: () => void;
};

export default function InsufficientAccess({ membership, membershipError, onRetry, onGrantConsent }: Props) {
  const message = membership === "non-member"
    ? "PrivilegedAccounts membership required"
    : membership === "external" ? "Internal user required" : "Could not verify user access";
  const resolutionMessage = membership === "non-member"
    ? "Add the signed-in user to the PrivilegedAccounts group in Microsoft Entra ID, then retry."
    : membership === "external"
      ? "Sign in with an internal tenant member account, not an external guest account."
      : onGrantConsent ? null : membershipError;

  return (
    <Box sx={{ "& .MuiTypography-root": { overflowWrap: "anywhere" } }}>
      <WarningNotice message={message}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, pl: 3 }}>
          {resolutionMessage && <Typography variant="body2" color="text.secondary">{resolutionMessage}</Typography>}
          {onGrantConsent && (
            <Typography variant="body2" color="text.secondary">
              Grant consent to verify your access. Assign the roles in{" "}
              <ExternalLink href={getEntraGroupsUrl()} label="Microsoft Entra ID groups">Microsoft Entra ID</ExternalLink>
              {" "}or activate them in{" "}
              <ExternalLink href={getEntraPimUrl()} label="Privileged Identity Management">PIM</ExternalLink>
              {", then try again."}
            </Typography>
          )}
          {(onRetry || onGrantConsent) && (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {onRetry && <Button size="small" variant="outlined" onClick={onRetry}>Retry Access Check</Button>}
              {onGrantConsent && <Button size="small" variant="text" onClick={onGrantConsent}>Grant Consent</Button>}
            </Box>
          )}
        </Box>
      </WarningNotice>
    </Box>
  );
}
