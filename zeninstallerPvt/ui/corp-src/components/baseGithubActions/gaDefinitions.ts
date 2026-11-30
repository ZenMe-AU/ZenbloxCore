/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { GA_CLOUDFRONT_STAGE } from "../../cards/GaCloudFront/config";
import { GA_SUBSCRIPTION_BUDGET_STAGE } from "../../cards/GaSubscriptionBudget/config";
import type { StageDefinition } from "./types";

export const GA_DEFINITIONS = [GA_SUBSCRIPTION_BUDGET_STAGE, GA_CLOUDFRONT_STAGE] as const;

export type GaDefinition = StageDefinition & (typeof GA_DEFINITIONS)[number];
// Workflow reports and dispatches use the directory; card IDs are UI-only identities.
export type GaKey = GaDefinition["dir"];
