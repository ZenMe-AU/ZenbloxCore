/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Button } from "@mui/material";
import WarningNotice from "../WarningNotice/WarningNotice";

type Props = {
  missing: readonly string[] | null;
  error: string | null;
  granting: boolean;
  onGrant: () => Promise<void>;
};

export default function PermissionNotice({ missing, error, granting, onGrant }: Props) {
  const message =
    error ??
    (missing
      ? "The deploy needs more Microsoft Graph permissions for the pipeline. To continue, click Grant permissions."
      : "Checking the pipeline's Microsoft Graph permissions...");
  return (
    <WarningNotice tone={error ? "warning" : "info"} message={message}>
      {!!missing?.length && (
        <Button
          size="small"
          variant="contained"
          onClick={() => void onGrant()}
          disabled={granting}
          aria-busy={granting}
          sx={{ alignSelf: "flex-start", minWidth: 0, px: 1 }}
        >
          {granting ? "Granting..." : "Grant permissions"}
        </Button>
      )}
    </WarningNotice>
  );
}
