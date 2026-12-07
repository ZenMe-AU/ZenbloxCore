/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { Lifecycle } from "../basecardlifecycle";
import type { Stage, StageDefinition, StageStatus } from "./types";
import type { StageRun, UseDeploymentPlan } from "./useDeploymentPlan";
import { assessPrerequisites, type PrerequisiteAssessment } from "./assessPrerequisites";
import { getEffectiveStatus, getStageSummaryText } from "../../logic/stage";

export type GaCardModel = {
  stage: Stage;
  effectiveStatus: StageStatus;
  actionPrerequisites: PrerequisiteAssessment;
  run?: StageRun;
  running: boolean;
  runError: string | null;
  deployDisabled: boolean;
  statusUpdateDisabled: boolean;
  lifecycle: Lifecycle;
  summary: string;
};

export function deriveLifecycle({
  unmet,
  loading,
  error,
  inputsMissing,
  running,
  effectiveStatus,
}: {
  unmet: readonly AppContextCardId[];
  loading: boolean;
  error: boolean;
  inputsMissing: boolean;
  running: boolean;
  effectiveStatus: StageStatus;
}): Lifecycle {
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
  stageDef,
  plan,
  variableValues,
  unmet,
  blockedSummary,
  loading,
  accessError,
  branchError,
}: {
  stageDef: StageDefinition;
  plan: Pick<UseDeploymentPlan, "stages" | "stageSummaries" | "runs" | "deployedEnv">;
  variableValues: Record<string, string>;
  unmet: readonly AppContextCardId[];
  blockedSummary: string;
  loading: boolean;
  accessError: boolean;
  branchError: boolean;
}): GaCardModel {
  const stage: Stage = plan.stages.find((item) => item.stage === stageDef.dir) ?? { stage: stageDef.dir, status: "pending" };
  const planSummary = plan.stageSummaries[stageDef.dir];
  const effectiveStatus = getEffectiveStatus(stage, planSummary, stageDef.optional);
  const actionPrerequisites = assessPrerequisites(stageDef.prerequisites, variableValues, plan.deployedEnv);
  const run = plan.runs[stageDef.dir];
  const running = run?.state === "active";
  const runError = run?.state === "error" ? run.error : null;
  const blocked = unmet.length > 0;
  const inputsMissing = actionPrerequisites.missing.length > 0;
  const lifecycle = deriveLifecycle({
    unmet,
    loading,
    error: !!runError || accessError || branchError,
    inputsMissing,
    running,
    effectiveStatus,
  });
  const summary = lifecycle === "blocked"
    ? blockedSummary
    : lifecycle === "loading"
      ? "Loading status..."
      : accessError
        ? "Insufficient permissions to deploy"
        : branchError
          ? "Unable to load repository branches"
          : runError ?? (running
            ? run.kind === "deploy" ? "Deployment running..." : "Plan running..."
            : getStageSummaryText(stage, planSummary, false, false, stageDef.optional, actionPrerequisites.missing));

  return {
    stage,
    effectiveStatus,
    actionPrerequisites,
    run,
    running,
    runError,
    deployDisabled: blocked || running || inputsMissing || actionPrerequisites.changed.length > 0 || !!runError,
    statusUpdateDisabled: blocked || inputsMissing || running,
    lifecycle,
    summary,
  };
}
