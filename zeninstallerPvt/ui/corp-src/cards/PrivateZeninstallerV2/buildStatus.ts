/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { CardStatus } from "../../types";
import type { CardResourceAccessV2 } from "./useAzureCardAccessV2";

export type BuildFailureReport = { runId: string; reportedAt: number };

export type DeployCardPresentation = {
  status: CardStatus;
  summary: string;
  accessNotice: { summary: string; severity: "warning" | "error" } | null;
  showReady: boolean;
  showCurrent: boolean;
};

export function getDeployCardPresentation({ ready, errorSummary, inputWarning, access, busySummary, done, doneSummary, updateAvailable, buildSummary, versionUnavailable = false }: {
  ready: boolean;
  errorSummary?: string;
  inputWarning?: string;
  access: Pick<CardResourceAccessV2, "status" | "failureKind">;
  busySummary?: string;
  done: boolean;
  doneSummary: string;
  updateAvailable: boolean;
  buildSummary: string;
  versionUnavailable?: boolean;
}): DeployCardPresentation {
  const accessNotice: DeployCardPresentation["accessNotice"] = access.status !== "error" ? null
    : access.failureKind === "permission" ? { summary: "Insufficient permissions to deploy", severity: "warning" }
    : access.failureKind === "authentication" ? { summary: "Sign in again to check deployment access", severity: "warning" }
    : { summary: "Unable to verify deployment access", severity: "error" };
  const accessError = accessNotice?.severity === "error";
  const status: CardStatus = !ready ? "idle"
    : errorSummary || accessError ? "error"
    : inputWarning || accessNotice ? "warning"
    : busySummary || access.status !== "ready" ? "loading"
    : done ? "complete" : "warning";
  const summary = !ready ? "Unavailable"
    : errorSummary ?? (accessError ? accessNotice.summary : undefined)
      ?? inputWarning ?? accessNotice?.summary ?? busySummary
      ?? (access.status !== "ready" ? "Checking deployment access" : done ? doneSummary : updateAvailable ? "Ready to deploy the new build" : buildSummary);
  const showVersionGuidance = ready && !errorSummary && !inputWarning && access.status === "ready" && !busySummary && !versionUnavailable;
  return { status, summary, accessNotice, showReady: showVersionGuidance && updateAvailable, showCurrent: showVersionGuidance && done };
}

/** Prefer a newer failure, using run IDs to break deployment timestamp ties. */
export function shouldReportBuildFailure(failure: BuildFailureReport, previousFailure: BuildFailureReport | null, latestBuild: { runId: string } | null, latestBuildReportedAt: number): boolean {
  if (previousFailure && failure.reportedAt < previousFailure.reportedAt) return false;
  if (previousFailure && failure.reportedAt === previousFailure.reportedAt && failure.runId === previousFailure.runId) return false;
  if (failure.reportedAt !== latestBuildReportedAt) return failure.reportedAt > latestBuildReportedAt;
  if (!latestBuild) return true;
  return /^\d+$/.test(failure.runId) && /^\d+$/.test(latestBuild.runId) && BigInt(failure.runId) >= BigInt(latestBuild.runId);
}
