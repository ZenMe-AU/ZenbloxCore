/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Prerequisite, DeploymentPrerequisite } from "../../components/baseGithubActions/types";
import { AZURE_VARIABLE_KEYS, AWS_VARIABLE_KEYS, C01_KEYS } from "../../logic/variables";

/** Shared Azure deployment prerequisites for GA cards. */
export const GA_SHARED_AZURE_DEPLOYMENT_PREREQUISITES: DeploymentPrerequisite[] = [
  { type: "stageVar", keys: AZURE_VARIABLE_KEYS },
];

/** GA_SUBSCRIPTION_BUDGET-specific deployment prerequisites. */
export const GA_SUBSCRIPTION_BUDGET_DEPLOYMENT_PREREQUISITES: DeploymentPrerequisite[] = [
  {
    type: "stageVar",
    keys: C01_KEYS,
    descriptions: {
      CONTACT_EMAILS: "Multiple emails — separate with a comma, e.g. alice@example.com,bob@example.com",
    },
  },
];

/** GA_CLOUDFRONT-specific deployment prerequisites. */
export const GA_CLOUDFRONT_DEPLOYMENT_PREREQUISITES: DeploymentPrerequisite[] = [
  { type: "stageVar", keys: AWS_VARIABLE_KEYS },
];

/** Card-level prerequisites for GA_SUBSCRIPTION_BUDGET (depends on other cards). */
export const GA_SUBSCRIPTION_BUDGET_CARD_PREREQUISITES: Prerequisite[] = [
  { type: "card", cardId: "core_infra_v2" },
  { type: "card", cardId: "azure_subscription_v2" },
  { type: "card", cardId: "azure_app_registration_v2" },
];

/** Card-level prerequisites for GA_CLOUDFRONT (depends on other cards). */
export const GA_CLOUDFRONT_CARD_PREREQUISITES: Prerequisite[] = [
  { type: "card", cardId: "core_infra_v2" },
  { type: "card", cardId: "azure_subscription_v2" },
  { type: "card", cardId: "azure_app_registration_v2" },
  { type: "card", cardId: "aws_sso_stack_v2" },
];
