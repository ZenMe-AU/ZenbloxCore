/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useMemo } from "react";
import type { Account, CardHook, GhEnv, Prerequisite, DeploymentPrerequisite } from "../../components/baseGithubActions/types";
import { createGaCardModel, type GaCardModel } from "../../components/baseGithubActions/createGaCardModel";
import type { UseDeploymentPlan } from "../../components/baseGithubActions/useDeploymentPlan";
import type { AppContextCardId } from "../../appContext";
import { GA_SUBSCRIPTION_BUDGET_CARD_ID, GA_SUBSCRIPTION_BUDGET_STAGE_BASE } from "./config";
import {
  GA_SHARED_AZURE_DEPLOYMENT_PREREQUISITES,
  GA_SUBSCRIPTION_BUDGET_DEPLOYMENT_PREREQUISITES,
  GA_SUBSCRIPTION_BUDGET_CARD_PREREQUISITES,
} from "../GaCloudFront/gaPrerequisites";

export const GA_SUBSCRIPTION_BUDGET_PREREQUISITES: Prerequisite[] = GA_SUBSCRIPTION_BUDGET_CARD_PREREQUISITES;

export const GA_SUBSCRIPTION_BUDGET_DEPLOYMENT_PREREQUISITES_ARRAY: DeploymentPrerequisite[] = [
  ...GA_SHARED_AZURE_DEPLOYMENT_PREREQUISITES,
  ...GA_SUBSCRIPTION_BUDGET_DEPLOYMENT_PREREQUISITES,
];

type UseGaSubscriptionBudgetModelProps = {
  plan: UseDeploymentPlan;
  allCards: Record<AppContextCardId, CardHook>;
  expandedIds: Set<AppContextCardId>;
  account: Account | null;
  repoName: string;
  selectedEnv: GhEnv | null;
  variableValues: Record<string, string>;
  onVariableConfirmed: (key: string, value: string) => void;
  onToggle: (id: AppContextCardId) => void;
  onRequirementClick: (id: AppContextCardId) => void;
};

export function useGaSubscriptionBudgetModel({
  plan,
  allCards,
  expandedIds,
  account,
  repoName,
  selectedEnv,
  variableValues,
  onVariableConfirmed,
  onToggle,
  onRequirementClick,
}: UseGaSubscriptionBudgetModelProps): GaCardModel {
  return useMemo(
    () =>
      createGaCardModel({
        cardId: GA_SUBSCRIPTION_BUDGET_CARD_ID,
        stageDef: {
          ...GA_SUBSCRIPTION_BUDGET_STAGE_BASE,
          prerequisites: GA_SUBSCRIPTION_BUDGET_PREREQUISITES,
          deploymentPrerequisites: GA_SUBSCRIPTION_BUDGET_DEPLOYMENT_PREREQUISITES_ARRAY,
        },
        plan,
        allCards,
        expandedIds,
        account,
        repoName,
        selectedEnv,
        variableValues,
        onVariableConfirmed,
        onToggle,
        onRequirementClick,
        externalDependency: { label: "Repository & environment", target: "repo_v2" as AppContextCardId },
      }),
    [plan, allCards, expandedIds, account, repoName, selectedEnv, variableValues, onVariableConfirmed, onToggle, onRequirementClick],
  );
}
