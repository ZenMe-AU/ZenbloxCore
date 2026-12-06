/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { GA_CLOUDFRONT_STAGE_BASE, GA_CLOUDFRONT_CARD_ID } from "../../cards/GaCloudFront/config";
import { GA_CLOUDFRONT_PREREQUISITES } from "../../cards/GaCloudFront/useGaCloudFrontModel";
import { GA_SUBSCRIPTION_BUDGET_STAGE_BASE, GA_SUBSCRIPTION_BUDGET_CARD_ID } from "../../cards/GaSubscriptionBudget/config";
import { GA_SUBSCRIPTION_BUDGET_PREREQUISITES } from "../../cards/GaSubscriptionBudget/useGaSubscriptionBudgetModel";
import type { StageDefinition } from "./types";

const GA_SUBSCRIPTION_BUDGET_STAGE = { ...GA_SUBSCRIPTION_BUDGET_STAGE_BASE, prerequisites: GA_SUBSCRIPTION_BUDGET_PREREQUISITES } satisfies StageDefinition;
const GA_CLOUDFRONT_STAGE = { ...GA_CLOUDFRONT_STAGE_BASE, prerequisites: GA_CLOUDFRONT_PREREQUISITES } satisfies StageDefinition;

export const GA_DEFINITIONS = [GA_SUBSCRIPTION_BUDGET_STAGE, GA_CLOUDFRONT_STAGE] as const;

export type GaDefinition = StageDefinition & (typeof GA_DEFINITIONS)[number];
// Workflow reports and dispatches use the directory; card IDs are UI-only identities.
export type GaKey = GaDefinition["dir"];

