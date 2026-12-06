/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { StageDefinition } from "../../components/baseGithubActions/types";

export const GA_SUBSCRIPTION_BUDGET_CARD_ID = "stage_GA_SubscriptionBudget" satisfies AppContextCardId;

export const GA_SUBSCRIPTION_BUDGET_STAGE_BASE = {
  dir: "SubscriptionBudget",
  label: "GA Azure subscription budget",
  description: "Sets a spending budget on the Azure subscription and emails the contacts you list when costs approach it.",
  workflowId: "plan.yml",
  deployWorkflowId: "deploy.yml",
  azurePermissions: [],
} as const satisfies Omit<StageDefinition, "prerequisites">;


