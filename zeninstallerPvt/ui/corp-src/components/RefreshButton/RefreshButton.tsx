/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box, Button, CircularProgress, Tooltip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import RefreshIcon from "@mui/icons-material/Refresh";
import type { RefreshResult } from "../../hooks/util/useRefreshIndicator";

type Props = {
  busy: boolean;
  result: RefreshResult;
  onClick: () => void;
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
  iconOnly?: boolean;
  sx?: SxProps<Theme>;
};

/*
 * The slim "Refresh / Done / Failed" button used by every card that re-fetches
 * remote state. Pair with useRefreshIndicator for the transient result state.
 */
export default function RefreshButton({ busy, result, onClick, label = "Refresh", ariaLabel, disabled, iconOnly = false, sx }: Props) {
  const text = result === "done" ? "Done" : result === "failed" ? "Failed" : label;
  const accessibleName = result ? text : ariaLabel ?? text;
  const icon = busy ? (
    <CircularProgress size="1em" color="inherit" />
  ) : result === "done" ? (
    <CheckIcon fontSize="inherit" />
  ) : result === "failed" ? (
    <ErrorOutlineIcon fontSize="inherit" />
  ) : (
    <RefreshIcon className="refresh-button__icon" fontSize="inherit" />
  );
  const button = (
    <Button
      className="refresh-button"
      variant="outlined"
      color={result === "done" ? "success" : result === "failed" ? "error" : "primary"}
      onClick={onClick}
      disabled={disabled ?? busy}
      aria-label={accessibleName}
      sx={sx}
    >
      {icon}
      {!iconOnly && (
        <Box component="span" sx={{ ml: 0.5 }}>
          {text}
        </Box>
      )}
    </Button>
  );
  return iconOnly ? <Tooltip title={accessibleName}><span>{button}</span></Tooltip> : button;
}
