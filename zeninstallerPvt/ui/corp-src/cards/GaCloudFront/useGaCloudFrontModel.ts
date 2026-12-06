/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useMemo } from "react";
import type { Account, CardHook, GhEnv, Prerequisite, DeploymentPrerequisite } from "../../components/baseGithubActions/types";
import { createGaCardModel, type GaCardModel } from "../../components/baseGithubActions/createGaCardModel";
import type { UseDeploymentPlan } from "../../components/baseGithubActions/useDeploymentPlan";
import type { AppContextCardId } from "../../appContext";
import { GA_CLOUDFRONT_CARD_ID, GA_CLOUDFRONT_STAGE_BASE } from "./config";
import {
  GA_SHARED_AZURE_DEPLOYMENT_PREREQUISITES,
  GA_CLOUDFRONT_DEPLOYMENT_PREREQUISITES,
  GA_CLOUDFRONT_CARD_PREREQUISITES,
} from "./gaPrerequisites";

export const GA_CLOUDFRONT_PREREQUISITES: Prerequisite[] = GA_CLOUDFRONT_CARD_PREREQUISITES;

export const GA_CLOUDFRONT_DEPLOYMENT_PREREQUISITES_ARRAY: DeploymentPrerequisite[] = [
  ...GA_SHARED_AZURE_DEPLOYMENT_PREREQUISITES,
  ...GA_CLOUDFRONT_DEPLOYMENT_PREREQUISITES,
];

type UseGaCloudFrontModelProps = {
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

export function useGaCloudFrontModel({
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
}: UseGaCloudFrontModelProps): GaCardModel {
  return useMemo(
    () =>
      createGaCardModel({
        cardId: GA_CLOUDFRONT_CARD_ID,
        stageDef: {
          ...GA_CLOUDFRONT_STAGE_BASE,
          prerequisites: GA_CLOUDFRONT_PREREQUISITES,
          deploymentPrerequisites: GA_CLOUDFRONT_DEPLOYMENT_PREREQUISITES_ARRAY,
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
