/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { alpha } from "@mui/material/styles";
import { ACTION_CONFIG } from "./gaConfig";
import { getActionType } from "../../logic/stage";
import type { PlanItem, PlanSummary } from "./types";
import { MONO_FONT, warningMessageIconSx } from "../../config/styles";
import ErrorText from "../ErrorText/ErrorText";
import StatusText from "../StatusText/StatusText";
import InfoTip from "../InfoTip/InfoTip";

function SummaryPill({ label, count, color }: { label: string; count: number; color: "success" | "warning" | "error" | "info" }) {
  return (
    <Box
      sx={(theme) => ({
        px: 0.875,
        py: 0.25,
        borderRadius: "4px",
        border: "1px solid",
        borderColor: alpha(theme.palette[color].main, 0.2),
        color: theme.palette[color].dark,
      })}
    >
      {label} {count}
    </Box>
  );
}

function BehindPill({ planSha, latestSha }: { planSha?: string; latestSha?: string }) {
  const detail = planSha && latestSha ? `Planned at ${planSha.slice(0, 7)} \u00b7 the branch is now at ${latestSha.slice(0, 7)}` : "The branch has changed since this plan. Refresh the plan before deploying.";
  return (
    <InfoTip label="Plan is not latest" description={detail}>
      <Box
        sx={{
          px: 0.875,
          py: 0.25,
          borderRadius: "4px",
          border: "1px solid",
          borderColor: "warning.light",
          backgroundColor: "action.hover",
          color: "warning.dark",
          cursor: "default",
        }}
      >
        not latest
      </Box>
    </InfoTip>
  );
}

function DeployButton({ onDeploy, disabled }: { onDeploy: () => void; disabled?: boolean }) {
  return (
    <Button
      disabled={disabled}
      variant="contained"
      size="small"
      onClick={() => void onDeploy()}
    >
      Deploy
    </Button>
  );
}

export default function GaPlanDetail({
  items,
  summary,
  loading,
  error,
  onDeploy,
  deployNotice,
  accessNotice,
  accessError,
  planAvailable = true,
  deployDisabled,
  behind,
  planSha,
  latestSha,
}: {
  items: PlanItem[];
  summary: PlanSummary;
  loading: boolean;
  error: string | null;
  onDeploy?: () => void;
  deployNotice?: ReactNode; // Shown right above the Deploy button, only while there is one.
  accessNotice?: ReactNode;
  accessError?: boolean;
  planAvailable?: boolean;
  deployDisabled?: boolean;
  behind?: boolean;
  planSha?: string;
  latestSha?: string;
}) {
  if (loading && !accessNotice) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, py: 1 }}>
        <CircularProgress aria-label="Loading deployment plan" size={13} sx={{ color: "text.disabled" }} />
        <StatusText>Loading plan...</StatusText>
      </Box>
    );
  }

  if (error && !accessNotice) return <ErrorText>{error}</ErrorText>;

  const hasChanges = summary.create + summary.update + summary.delete + summary.replace > 0;

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <Typography variant="sectionLabel">
          Planned Changes for Deployment
        </Typography>
        {behind && <BehindPill planSha={planSha} latestSha={latestSha} />}
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Deploy applies this saved plan unchanged; later changes to inputs are not included. Review the planned infrastructure changes below. Deploy may create, update, replace, or delete resources; replacements may interrupt service.
      </Typography>
      {accessNotice && <Box sx={{ mb: 1 }}>{accessNotice}</Box>}
      {loading ? (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, py: 1 }}>
          <CircularProgress aria-label="Loading deployment plan" size={13} sx={{ color: "text.disabled" }} />
          <StatusText>Loading plan...</StatusText>
        </Box>
      ) : error ? (
        <ErrorText>{error}</ErrorText>
      ) : planAvailable && (
        <>
          {onDeploy && deployNotice && <Box sx={{ mb: 1 }}>{deployNotice}</Box>}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 1.5,
              mb: hasChanges ? 1.5 : 0,
            }}
          >
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
              {hasChanges ? (
                <>
                  <SummaryPill label="create" count={summary.create} color="success" />
                  <SummaryPill label="update" count={summary.update} color="warning" />
                  <SummaryPill label="delete" count={summary.delete} color="error" />
                  {summary.replace > 0 && <SummaryPill label="replace" count={summary.replace} color="info" />}
                </>
              ) : (
                <Typography color="text.muted">No changes detected.</Typography>
              )}
            </Box>
            {onDeploy && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", ml: "auto" }}>
                {accessError && (
                  <Box role="alert" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <ErrorOutlineIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "error.main" }} />
                    <Typography color="error.main">Insufficient permissions to deploy</Typography>
                  </Box>
                )}
                <DeployButton onDeploy={onDeploy} disabled={deployDisabled} />
              </Box>
            )}
          </Box>

          {hasChanges && (
            <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
              {items.map((item, idx) => {
                const type = getActionType(item.change.actions) ?? "unknown";
                const cfg = ACTION_CONFIG[type];
                return (
                  <Box
                    key={`${item.address}-${idx}`}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                      px: 2,
                      py: 0.875,
                      borderBottom: idx < items.length - 1 ? "1px solid" : "none",
                      borderColor: "divider",
                      backgroundColor: idx % 2 === 0 ? "background.paper" : "background.default",
                    }}
                  >
                    <Box sx={{ width: 26, color: cfg.color, fontWeight: 700, flexShrink: 0 }}>{cfg.symbol}</Box>
                    <Typography color="text.secondary" sx={{ wordBreak: "break-all", ...MONO_FONT }}>{item.address}</Typography>
                  </Box>
                );
              })}
            </Box>
          )}
        </>
      )}
    </Box>
  );
}
