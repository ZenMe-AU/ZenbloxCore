/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box, Button, CircularProgress, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LockIcon from "@mui/icons-material/Lock";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import type { Branch } from "../../types";
import type { GithubEnvironment } from "./types";
import { isValidEnvName, matchBranch } from "./env";
import EnvBranchDetail from "./EnvBranchDetail";
import { getEnvironmentsUrl, getEnvSettingsUrl } from "./githubUrls";
import ExternalLink from "../../components/ExternalLink/ExternalLink";
import ErrorText from "../../components/ErrorText/ErrorText";
import { warningMessageIconSx } from "../../config/styles";
import StatusText from "../../components/StatusText/StatusText";
import CollapsiblePanel from "../../components/CollapsiblePanel/CollapsiblePanel";
import { useState } from "react";

// ─── Props ────────────────────────────────────────────────────────────────────

type Props = {
  envList: GithubEnvironment[];
  validEnvs: readonly string[];
  selectedEnv: GithubEnvironment | null;
  onEnvChange: (env: GithubEnvironment | null) => void;
  lockedByPR: boolean;
  branchMatchWarning: string | null;
  branchMatchError: string | null;
  loading: boolean;
  refreshFailed?: boolean;
  repoFullName: string | null;
  // Branch creation (shown when no branch matches the selected env)
  branches: Branch[];
  sourceBranch: string;
  onSourceBranchChange: (v: string) => void;
  creatingBranch: boolean;
  createBranchError: string | null;
  onCreateBranch: (target: string, sourceBranch?: string) => void;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function EnvDetail({
  envList,
  validEnvs,
  selectedEnv,
  onEnvChange,
  lockedByPR,
  branchMatchWarning,
  branchMatchError,
  loading,
  refreshFailed,
  repoFullName,
  branches,
  sourceBranch,
  onSourceBranchChange,
  creatingBranch,
  createBranchError,
  onCreateBranch,
}: Props) {
  const filteredEnvs = envList.filter((e) => isValidEnvName(e.name, validEnvs));
  const statusEnvName = selectedEnv?.name ?? "TEST";
  const statusEnvLabel = validEnvs.find((name) => name.toLowerCase() === statusEnvName.toLowerCase()) ?? statusEnvName;
  const statusEnv = filteredEnvs.find((env) => env.name.toLowerCase() === statusEnvName.toLowerCase());
  const statusBranchMatch = statusEnv ? matchBranch(statusEnv.name, branches) : null;
  const statusBranchMessage = statusBranchMatch?.status === "none"
    ? `No branch found matching environment "${statusEnvLabel}".`
    : statusBranchMatch?.status === "case"
      ? `Environment "${statusEnvLabel}" and branch "${statusBranchMatch.branch.name}" have mismatched casing.`
      : statusBranchMatch?.status === "multiple"
        ? `Multiple branches match environment "${statusEnvLabel}". Please resolve the conflict.`
        : null;
  // Show EnvBranchDetail only when the error is "no branch found" (not PR mismatch / multiple)
  const showBranchCreate = !!selectedEnv && !!branchMatchError && branchMatchError.startsWith("No branch found");
  const selectedStatusEnv = selectedEnv?.name.toLowerCase() === statusEnvName.toLowerCase();
  const canQuickCreateTestBranch = statusEnvLabel.toLowerCase() === "test";
  const [advancedOptionsOpen, setAdvancedOptionsOpen] = useState(false);
  // Always available once a repo is known — points at the specific env once one's picked, otherwise the environments list (e.g. to add a new one).
  const githubEnvironmentsUrl = repoFullName ? (selectedEnv ? getEnvSettingsUrl(repoFullName, selectedEnv.id) : getEnvironmentsUrl(repoFullName)) : null;

  return (
    <Box>
      {/* ── Environment selection ── */}
      {!loading && !refreshFailed && (
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 1 }}>
          {statusEnv ? (
            <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <CheckCircleIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "success.main" }} />
              <Typography color="success.main">{statusEnvLabel} environment found.</Typography>
            </Box>
          ) : (
            <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main" }} />
              <Typography color="warning.dark">
                {statusEnvLabel} environment not found. Create it in GitHub Settings &gt; Environments, then refresh.
              </Typography>
            </Box>
          )}
          {statusBranchMatch?.status === "exact" && (
            <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <CheckCircleIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "success.main" }} />
              <Typography color="success.main">{statusEnvLabel} branch found.</Typography>
            </Box>
          )}
          {statusEnv && statusBranchMessage && (
            <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main", flexShrink: 0 }} />
              <Typography color="warning.dark">{statusBranchMessage}</Typography>
            </Box>
          )}
          {canQuickCreateTestBranch && statusEnv && statusBranchMatch?.status === "none" && !creatingBranch && (
            <Button
              onClick={() => onCreateBranch(statusEnvLabel, "main")}
              disabled={lockedByPR}
              variant="contained"
              size="small"
              startIcon={<AddIcon />}
            >
              Create New Branch: {statusEnvLabel}
            </Button>
          )}
          {canQuickCreateTestBranch && statusEnv && statusBranchMatch?.status === "none" && creatingBranch && (
            <Button disabled variant="contained" size="small" startIcon={<CircularProgress aria-label={`Creating branch ${statusEnvLabel}`} size={12} />}>
              Creating branch {statusEnvLabel}...
            </Button>
          )}
          {canQuickCreateTestBranch && statusEnv && statusBranchMatch?.status === "none" && createBranchError && (
            <ErrorText>{createBranchError}</ErrorText>
          )}
        </Box>
      )}

      {/* Header row */}
      <CollapsiblePanel
        label="Advanced Options"
        id="repo-v2-advanced-options"
        open={advancedOptionsOpen}
        onToggle={() => setAdvancedOptionsOpen((open) => !open)}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="body1" color="text.secondary">
            Pick the environment to configure.{" "}
            <Box component="span">
              {validEnvs.join(", ")}
            </Box>{" "}
            are configured independently, with their own settings and deployments. PROD is the live deployment; TEST is for validating changes. Everything below applies only to the environment you select.
          </Typography>
        </Box>

        {/* Env chips */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            py: 1,
          }}
        >
          {loading ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <CircularProgress aria-label="Loading GitHub environments" size={14} sx={{ color: "text.disabled" }} />
              <StatusText>Loading environments...</StatusText>
            </Box>
          ) : refreshFailed ? (
            <ErrorText>Could not load environments. Refresh to try again.</ErrorText>
          ) : filteredEnvs.length === 0 ? (
            <Typography color="warning.dark" role="status">
              No PROD or TEST environment was found. In the repository, go to Settings &gt; Environments, create the required environment, then refresh.
            </Typography>
          ) : (
            <Box sx={{ display: !selectedEnv && lockedByPR ? "none" : "flex", gap: 1.5, flexWrap: "wrap" }}>
              {filteredEnvs.map((env) => {
                const isSelected = selectedEnv?.id === env.id;
                return (
                  <Button
                    key={env.id}
                    variant="contained"
                    color={isSelected ? "primary" : "secondary"}
                    disabled={lockedByPR}
                    onClick={() => !lockedByPR && onEnvChange(isSelected ? null : env)}
                    aria-pressed={isSelected}
                    aria-label={`${env.name}${isSelected && lockedByPR ? " from pull request" : ""}`}
                    startIcon={isSelected && lockedByPR ? <LockIcon aria-hidden="true" /> : undefined}
                    sx={{ display: isSelected || !lockedByPR ? "inline-flex" : "none" }}
                  >
                    {env.name}
                    {isSelected && lockedByPR && (
                      <Typography component="span" sx={{ opacity: 0.75, ml: 0.25 }}>
                        from PR
                      </Typography>
                    )}
                  </Button>
                );
              })}
            </Box>
          )}
          {githubEnvironmentsUrl && (
            <ExternalLink href={githubEnvironmentsUrl} label="Manage on GitHub">
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>Manage on GitHub</Box>
                <OpenInNewIcon aria-hidden="true" sx={{ typography: "caption" }} />
              </Box>
            </ExternalLink>
          )}
        </Box>

        {/* Branch match error */}
        {!selectedStatusEnv && !loading && !refreshFailed && !creatingBranch && branchMatchError && (
          <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 0.75, my: 1.5 }}>
            <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main", flexShrink: 0 }} />
            <Typography color="warning.dark">{branchMatchError}</Typography>
          </Box>
        )}

        {/* Branch match warning */}
        {!selectedStatusEnv && !loading && !refreshFailed && !creatingBranch && branchMatchWarning && (
          <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 0.75, my: 1.5 }}>
            <WarningAmberIcon aria-hidden="true" sx={{ ...warningMessageIconSx, color: "warning.main" }} />
            <Typography color="warning.dark">{branchMatchWarning}</Typography>
          </Box>
        )}

        {/* Create branch — only when the selected env has no matching branch */}
        {!loading && !refreshFailed && showBranchCreate && (
          <EnvBranchDetail
            targetBranch={selectedEnv!.name}
            branches={branches}
            sourceBranch={sourceBranch}
            onSourceBranchChange={onSourceBranchChange}
            creatingBranch={creatingBranch}
            createBranchError={createBranchError}
            onCreateBranch={onCreateBranch}
          />
        )}
      </CollapsiblePanel>
    </Box>
  );
}
