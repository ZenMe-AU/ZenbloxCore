/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { createAppContext } from "../../../appContext";
import GaSubscriptionBudget from "../GaSubscriptionBudget";
import { GA_SUBSCRIPTION_BUDGET_CARD_ID, GA_SUBSCRIPTION_BUDGET_STAGE } from "../config";

describe("GaSubscriptionBudget", () => {
  it("defines its own stage, card prerequisites and budget inputs", () => {
    expect(GA_SUBSCRIPTION_BUDGET_CARD_ID).toBe("stage_GA_SubscriptionBudget");
    expect(GA_SUBSCRIPTION_BUDGET_STAGE).toMatchObject({
      cardId: GA_SUBSCRIPTION_BUDGET_CARD_ID,
      dir: "SubscriptionBudget",
      workflowId: "plan.yml",
      deployWorkflowId: "deploy.yml",
    });
    expect(GA_SUBSCRIPTION_BUDGET_STAGE.prerequisiteIds).toEqual(["repo_v2", "core_infra_v2", "azure_subscription_v2", "azure_app_registration_v2"]);
    expect(GA_SUBSCRIPTION_BUDGET_STAGE.prerequisites).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "varGroup", label: "Azure variables configured" }),
      expect.objectContaining({ type: "stageVar", keys: expect.arrayContaining(["CONTACT_EMAILS"]) }),
    ]));
    expect(GA_SUBSCRIPTION_BUDGET_STAGE.planAccess.resourceProviders).toEqual(["Microsoft.Consumption"]);
    expect(GA_SUBSCRIPTION_BUDGET_STAGE.deployAccess({})).toMatchObject({
      armRoles: [expect.objectContaining({ scope: "subscription", actions: expect.arrayContaining(["Microsoft.Consumption/budgets/delete"]) })],
    });
  });

  it("enters through appCtx like every other card", () => {
    const appCtx = createAppContext();
    const element = GaSubscriptionBudget({ appCtx });
    expect(element.props).toEqual({ appCtx, stageDef: GA_SUBSCRIPTION_BUDGET_STAGE });
  });
});
