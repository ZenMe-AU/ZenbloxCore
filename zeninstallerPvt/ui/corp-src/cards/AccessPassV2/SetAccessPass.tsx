/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box, Button, Checkbox, FormControlLabel, TableCell, TableRow, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import CopyRow from "../../components/CopyRow";
import ErrorText from "../../components/ErrorText";
import ProcessRetryNotice from "../../components/ProcessRetryNotice/ProcessRetryNotice";
import { borderTint } from "../../config/styles";
import { logEvent } from "../../monitor/telemetry";
import StepRow from "../StepRow/StepRow";
import { useSetAccessPass, type UseSetAccessPassProps } from "./useSetAccessPass";
import type { UseAccessPassV2 } from "./types";

type Props = UseSetAccessPassProps & UseAccessPassV2 & {
  visible: boolean;
};

export default function SetAccessPass(props: Props,) {
  const { user, identity, enabled, visible, baseCardContext } = props;
  const { state, dispatch, confirm, createPass, running, canCreate } = useSetAccessPass(props);
  if (!visible) return null;
  const { pass, steps, error, photoIdConfirmed } = state;
  const confirming = state.lifecycle === "confirming";
  const showDetails = confirming || steps.length > 0 || !!pass || !!error;
  const rowSx = pass ? (theme: Theme) => ({
    backgroundColor: theme.vars.palette.background.paper,
    "@supports (color: color-mix(in srgb, red, white))": {
      backgroundColor: borderTint(theme.vars.palette.success.main, theme.vars.palette.background.paper, 8),
    },
  }) : undefined;
  const telemetryProperties = {
    actorUserPrincipalName: identity.account.username,
    targetUserId: user.id,
    targetUserPrincipalName: user.userPrincipalName,
    cardId: baseCardContext.cardId,
  };
  return (
    <>
      <TableRow sx={rowSx} data-access-pass-user={user.id}>
        <TableCell sx={{ color: "text.primary", ...(showDetails ? { borderBottom: "none" } : {}) }}>{user.displayName}</TableCell>
        <TableCell data-sensitive="true" sx={{ color: "text.secondary", ...(showDetails ? { borderBottom: "none" } : {}) }}>
          {user.userPrincipalName || "-"}
        </TableCell>
        <TableCell align="right" sx={showDetails ? { borderBottom: "none" } : undefined}>
          {!confirming && (
            <Button variant="contained" color="secondary" disabled={!enabled || running} onClick={confirm}>
              {running ? "Creating..." : pass ? "Create Again" : "Access Pass"}
            </Button>
          )}
        </TableCell>
      </TableRow>
      {showDetails && (
        <TableRow sx={rowSx}>
          <TableCell colSpan={3} sx={{ px: 1.5, py: 0.75 }}>
            <Box role="region" aria-label={`Access pass for ${user.displayName}`} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              {error && <ErrorText>{error}</ErrorText>}
              {confirming && (
                <Box sx={{ borderLeft: "2px solid", borderColor: "warning.main", pl: 1.25 }}>
                  <Typography color="text.primary">
                    This removes the user's existing sign-in methods, resets their password, and creates a Temporary Access Pass that expires after one hour. They may be unable to sign in until they use the pass.
                  </Typography>
                  <FormControlLabel
                    control={<Checkbox id={`access-pass-v2-photo-id-${user.id}`} checked={photoIdConfirmed}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        dispatch({ type: "photo-id", confirmed: checked });
                      }} />}
                    label="I verified the selected user's identity against their photo ID."
                  />
                  <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
                    <Button onClick={() => dispatch({ type: "cancel" })}>Cancel</Button>
                    <Button variant="contained" color="warning" disabled={!canCreate || running} onClick={() => {
                      //TODO: Move logging code into createPass function.
                      const correlationId = crypto.randomUUID();
                      logEvent("accessPassPhotoIdCheckboxToggled", { ...telemetryProperties, actionType: "photoIdConfirmed", actionDescription: "I confirm that I have verified the Photo ID of user <DisplayName> <UPN>.", correlationId });
                      logEvent("accessPassCreateButtonClicked", { ...telemetryProperties, actionType: "startCreatePass", actionDescription: "Start creating Temporary Access Pass.", correlationId });
                      void createPass();
                    }}>
                      {pass ? "Create Again" : "Create Access Pass"}
                    </Button>
                  </Box>
                </Box>
              )}
              {steps.length > 0 && (
                <Box sx={{ borderLeft: "2px solid", borderColor: "divider", pl: 1.25, "& [data-sensitive='true']": { color: "text.secondary" } }}>
                  {steps.map((step) => <StepRow key={step.id} step={step} />)}
                  <ProcessRetryNotice started />
                </Box>
              )}
              {pass && (
                <>
                  {steps.length === 0 && <StepRow step={{ id: "tap", label: "Create Temporary Access Pass", status: "done" }} />}
                  <Box sx={{ "& .MuiButton-root": { color: "text.secondary" } }}>
                    <CopyRow label="New Temporary Access Pass:" value={pass.accessPassValue} masked />
                  </Box>
                </>
              )}
            </Box>
          </TableCell>
        </TableRow >
      )
      }
    </>
  );
}
