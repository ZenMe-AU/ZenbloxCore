/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { GaCardDefinition } from "../../components/baseGithubActions/types";
import { AZURE_VARIABLE_KEYS, readWrite } from "../../components/baseGithubActions/gaConfig";
import { APP_SCOPES } from "../../config/azureConfig";

export const GA_SUBSCRIPTION_BUDGET_CARD_ID = "GA_SubscriptionBudget" as const;
// corpSetup/SubscriptionBudget/run.js reads this GitHub variable.
const CONTACT_VARIABLE_KEYS = ["CONTACT_EMAILS"] as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [GA_SUBSCRIPTION_BUDGET_CARD_ID]: Record<never, never>;
  }
}

export const GA_SUBSCRIPTION_BUDGET_DEFINITION = {
  cardId: GA_SUBSCRIPTION_BUDGET_CARD_ID,
  cardPrereqIds: ["repo_v2", "core_infra_v2", "azure_subscription_v2", "azure_app_registration_v2"],
  dir: "SubscriptionBudget",
  label: "Azure Subscription Budget GA",
  description: "Sets a spending budget on the Azure subscription and emails the contacts you list when costs approach it.",
  workflowId: "plan.yml",
  deployWorkflowId: "deploy.yml",
  planAccess: { resourceProviders: ["Microsoft.Consumption"], graphPermissions: [], appConsent: APP_SCOPES },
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
  actionPrereqDefs: [
    { type: "varGroup", keys: AZURE_VARIABLE_KEYS, label: "Azure variables configured" },
    {
      type: "cardVar",
      keys: CONTACT_VARIABLE_KEYS,
      label: "c01 variables",
      descriptions: {
        CONTACT_EMAILS: "Multiple emails — separate with a comma, e.g. alice@example.com,bob@example.com",
      },
    },
  ],
} as const satisfies GaCardDefinition;
