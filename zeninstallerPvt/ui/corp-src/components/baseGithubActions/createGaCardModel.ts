/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { Lifecycle } from "../baseCard/basecardlifecycle";
import type { GaReport, GaCardDefinition, GaStatus } from "./types";
import type { GaRun, UseDeploymentPlan } from "./useDeploymentPlan";
import { assessActionPrereqs, type ActionPrereqAssessment } from "./assessPrerequisites";
import { getEffectiveStatus, getStageSummaryText as getGaSummaryText } from "../../logic/stage";

export type GaCardModel = {
  report: GaReport;
  effectiveStatus: GaStatus;
  actionPrereqAssessment: ActionPrereqAssessment;
  run?: GaRun;
  running: boolean;
  runError: string | null;
  deployDisabled: boolean;
  statusUpdateDisabled: boolean;
  lifecycle: Lifecycle;
  summary: string;
};

export function deriveLifecycle({
  unmet,
  pendingCardPrereqIds,
  loading,
  error,
  inputsMissing,
  running,
  effectiveStatus,
}: {
  unmet: readonly AppContextCardId[];
  pendingCardPrereqIds: readonly AppContextCardId[];
  loading: boolean;
  error: boolean;
  inputsMissing: boolean;
  running: boolean;
  effectiveStatus: GaStatus;
}): Lifecycle {
  if (pendingCardPrereqIds.length > 0) return "loading";
  if (unmet.length > 0) return "blocked";
  if (loading) return "loading";
  if (error) return "error";
  if (inputsMissing) return "ready";
  if (running) return "action";
  if (effectiveStatus === "failed") return "error";
  if (effectiveStatus === "success") return "action";
  if (effectiveStatus === "deployed" || effectiveStatus === "skipped") return "complete";
  return "ready";
}

export function createGaCardModel({
  cardDef,
  plan,
  variableValues,
  unmet,
  pendingCardPrereqIds,
  blockedSummary,
  loading,
  accessError,
  branchError,
  reportsError,
  planEnvironmentStatus,
}: {
  cardDef: GaCardDefinition;
  plan: Pick<UseDeploymentPlan, "reports" | "reportSummaries" | "runs" | "deployedEnv">;
  variableValues: Record<string, string>;
  unmet: readonly AppContextCardId[];
  pendingCardPrereqIds: readonly AppContextCardId[];
  blockedSummary: string;
  loading: boolean;
  accessError: boolean;
  branchError: boolean;
  reportsError: boolean;
  planEnvironmentStatus: UseDeploymentPlan["planEnvironmentStatus"];
}): GaCardModel {
  const report: GaReport = plan.reports.find((item) => item.stage === cardDef.dir) ?? { stage: cardDef.dir, status: "pending" };
  const planSummary = plan.reportSummaries[cardDef.dir];
  const effectiveStatus = getEffectiveStatus(report, planSummary, cardDef.optional);
  const actionPrereqAssessment = assessActionPrereqs(cardDef.actionPrereqDefs, variableValues, plan.deployedEnv);
  const run = plan.runs[cardDef.dir];
  const running = run?.state === "active";
  const runError = run?.state === "error" ? run.error : null;
  const blocked = unmet.length > 0 || pendingCardPrereqIds.length > 0;
  const inputsMissing = actionPrereqAssessment.missing.length > 0;
  const lifecycle = deriveLifecycle({
    unmet,
    pendingCardPrereqIds,
    loading,
    error: !!runError || accessError || branchError || reportsError,
    inputsMissing,
    running,
    effectiveStatus,
  });
  const summary = lifecycle === "blocked"
    ? blockedSummary
    : lifecycle === "loading"
      ? "Loading status..."
      : reportsError
        ? "Unable to load GitHub Actions reports"
      : accessError
        ? "Insufficient permissions to deploy"
        : branchError
          ? "Unable to load repository branches"
          : runError ?? (running
            ? run.kind === "deploy" ? "Deployment running..." : "Plan running..."
            : getGaSummaryText(report, planSummary, false, false, cardDef.optional, actionPrereqAssessment.missing));

  return {
    report,
    effectiveStatus,
    actionPrereqAssessment,
    run,
    running,
    runError,
    deployDisabled: blocked || running || inputsMissing || actionPrereqAssessment.changed.length > 0 || !!runError || reportsError || planEnvironmentStatus !== "ready",
    statusUpdateDisabled: blocked || inputsMissing || running || reportsError,
    lifecycle,
    summary,
  };
}
