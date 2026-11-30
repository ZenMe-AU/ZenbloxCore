/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from "vitest";
import type { GhEnv } from "../types";
import { GA_CLOUDFRONT_CARD_ID, GA_CLOUDFRONT_STAGE } from "../cards/GaCloudFront/config";
import { createGaCardModel } from "../components/baseGithubActions/createGaCardModel";
import type { UseDeploymentPlan } from "../components/baseGithubActions/useDeploymentPlan";
import { GA_SUBSCRIPTION_BUDGET_CARD_ID, GA_SUBSCRIPTION_BUDGET_STAGE } from "../cards/GaSubscriptionBudget/config";
import type { GaDefinition } from "../components/baseGithubActions/gaDefinitions";

function makePlan(): UseDeploymentPlan {
  return {
    latestSha: "latest",
    stages: [
      { stage: "SubscriptionBudget", status: "success", runId: "budget-run" },
      { stage: "CloudFront", status: "success", runId: "cloudfront-run" },
    ],
    stageSummaries: {},
    hasPlan: true,
    stagesLoading: false,
    runs: {},
    deployedEnv: null,
    onRun: vi.fn().mockResolvedValue(undefined),
    deployStage: vi.fn().mockResolvedValue(undefined),
    forcePlan: vi.fn(),
    forceDeploy: vi.fn(),
    forceIdle: vi.fn(),
    forceError: vi.fn(),
    setStageSummary: vi.fn(),
  };
}

function configuredVariables(stageDef: GaDefinition): Record<string, string> {
  const values: Record<string, string> = {};
  for (const prerequisite of stageDef.prerequisites) {
    if (prerequisite.type === "var") values[prerequisite.key] = "configured";
    else if (prerequisite.type === "varGroup" || prerequisite.type === "stageVar") {
      for (const key of prerequisite.keys) values[key] = "configured";
    }
  }
  return values;
}

describe("createGaCardModel", () => {
  it("uses the explicit repository prerequisite target when locked", () => {
    const onRequirementClick = vi.fn();
    const model = createGaCardModel({
      cardId: GA_SUBSCRIPTION_BUDGET_CARD_ID,
      stageDef: GA_SUBSCRIPTION_BUDGET_STAGE,
      plan: makePlan(),
      allCards: {},
      repoDone: false,
      repoDependencyLabel: "Repository setup",
      expandedIds: new Set(),
      account: null,
      repoName: "repo",
      selectedEnv: null,
      variableValues: configuredVariables(GA_SUBSCRIPTION_BUDGET_STAGE),
      onVariableConfirmed: vi.fn(),
      onToggle: vi.fn(),
      onRequirementClick,
    });

    expect(model.card.requirements).toEqual([{ label: "Repository setup", target: "repo_v2" }]);
    model.card.onRequirementClick("repo_v2");
    expect(onRequirementClick).toHaveBeenCalledWith("repo_v2");
  });

  it("uses explicit card identities and stage directories for expansion, planning, and deployment", async () => {
    const plan = makePlan();
    const onToggle = vi.fn();
    const onRequirementClick = vi.fn();
    const start = vi.fn().mockResolvedValue(true);
    const selectedEnv = { id: 1, name: "PROD", url: "https://github.example/env" } as GhEnv;
    const models = [
      createGaCardModel({
        cardId: GA_SUBSCRIPTION_BUDGET_CARD_ID,
        stageDef: GA_SUBSCRIPTION_BUDGET_STAGE,
        plan,
        allCards: {},
        repoDone: true,
        expandedIds: new Set([GA_SUBSCRIPTION_BUDGET_CARD_ID]),
        account: null,
        repoName: "repo",
        selectedEnv,
        variableValues: configuredVariables(GA_SUBSCRIPTION_BUDGET_STAGE),
        onVariableConfirmed: vi.fn(),
        onToggle,
        onRequirementClick,
      }),
      createGaCardModel({
        cardId: GA_CLOUDFRONT_CARD_ID,
        stageDef: GA_CLOUDFRONT_STAGE,
        plan,
        allCards: {},
        repoDone: true,
        expandedIds: new Set([GA_CLOUDFRONT_CARD_ID]),
        account: null,
        repoName: "repo",
        selectedEnv,
        variableValues: configuredVariables(GA_CLOUDFRONT_STAGE),
        onVariableConfirmed: vi.fn(),
        onToggle,
        onRequirementClick,
      }),
    ];

    for (const model of models) {
      expect(model.card.expanded).toBe(true);
      model.card.onToggle();
      await model.onRunStatusUpdate();
      model.onPlanSummary({ create: 1, update: 0, delete: 0, replace: 0 });
      await model.trackDeploy?.(start);
    }

    expect(models.map(({ card }) => card.cardId)).toEqual([GA_SUBSCRIPTION_BUDGET_CARD_ID, GA_CLOUDFRONT_CARD_ID]);
    expect(onToggle.mock.calls).toEqual([[GA_SUBSCRIPTION_BUDGET_CARD_ID], [GA_CLOUDFRONT_CARD_ID]]);
    expect(plan.onRun).toHaveBeenNthCalledWith(1, "SubscriptionBudget");
    expect(plan.onRun).toHaveBeenNthCalledWith(2, "CloudFront");
    expect(plan.deployStage).toHaveBeenNthCalledWith(1, "SubscriptionBudget", start);
    expect(plan.deployStage).toHaveBeenNthCalledWith(2, "CloudFront", start);
    expect(plan.setStageSummary).toHaveBeenNthCalledWith(1, "SubscriptionBudget", { create: 1, update: 0, delete: 0, replace: 0 });
    expect(plan.setStageSummary).toHaveBeenNthCalledWith(2, "CloudFront", { create: 1, update: 0, delete: 0, replace: 0 });
  });
});
