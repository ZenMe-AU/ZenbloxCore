/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { StageDefinition } from "../../components/baseGithubActions/types";
import { readWrite } from "../../config/azureConfig";
import { AZURE_VARIABLE_KEYS, C01_KEYS } from "../../logic/variables";

export const GA_SUBSCRIPTION_BUDGET_CARD_ID = "stage_GA_SubscriptionBudget" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [GA_SUBSCRIPTION_BUDGET_CARD_ID]: Record<never, never>;
  }
}

export const GA_SUBSCRIPTION_BUDGET_STAGE = {
  cardId: GA_SUBSCRIPTION_BUDGET_CARD_ID,
  prerequisiteIds: ["repo_v2", "core_infra_v2", "azure_subscription_v2", "azure_app_registration_v2"],
  dir: "SubscriptionBudget",
  label: "GA Azure subscription budget",
  description: "Sets a spending budget on the Azure subscription and emails the contacts you list when costs approach it.",
  workflowId: "plan.yml",
  deployWorkflowId: "deploy.yml",
  planAccess: { resourceProviders: ["Microsoft.Consumption"], graphPermissions: [] },
  deployAccess: () => ({
    resourceProviders: [],
    appConsent: [],
    armRoles: [
      {
        scope: "subscription",
        actions: [...readWrite("Microsoft.Consumption/budgets"), "Microsoft.Consumption/budgets/delete"],
      },
    ],
    entraRoles: [],
  }),
  prerequisites: [
    { type: "varGroup", keys: AZURE_VARIABLE_KEYS, label: "Azure variables configured" },
    {
      type: "stageVar",
      keys: C01_KEYS,
      label: "c01 variables",
      descriptions: {
        CONTACT_EMAILS: "Multiple emails — separate with a comma, e.g. alice@example.com,bob@example.com",
      },
    },
  ],
} as const satisfies StageDefinition;
