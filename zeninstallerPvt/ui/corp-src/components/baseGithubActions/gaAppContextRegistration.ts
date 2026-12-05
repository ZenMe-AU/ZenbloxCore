/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

/**
 * Register GA stage cards in AppContext's SharedCardDataById.
 * GA stages are dynamically computed from pipeline configurations, so they all use the same schema.
 */
declare module "../../appContext" {
  interface SharedCardDataById {
    stage_GA_CloudFront: { stage?: string };
    stage_GA_SubscriptionBudget: { stage?: string };
  }
}

export {};

