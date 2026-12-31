/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { createAppContext } from "../../../appContext";
import GaSubscriptionBudget from "../GaSubscriptionBudget";
import { GA_SUBSCRIPTION_BUDGET_CARD_ID, GA_SUBSCRIPTION_BUDGET_DEFINITION } from "../config";

describe("GaSubscriptionBudget", () => {
  it("satisfies the card contract and forwards exactly the shared context", () => {
    expect(GA_SUBSCRIPTION_BUDGET_CARD_ID).toBe("GA_SubscriptionBudget");
    expect(GA_SUBSCRIPTION_BUDGET_DEFINITION).toMatchObject({
      cardId: GA_SUBSCRIPTION_BUDGET_CARD_ID,
      dir: "SubscriptionBudget",
      workflowId: "plan.yml",
      deployWorkflowId: "deploy.yml",
    });
    expect(GA_SUBSCRIPTION_BUDGET_DEFINITION.cardPrereqIds).toEqual(["repo_v2", "core_infra_v2", "azure_subscription_v2", "azure_app_registration_v2"]);
    expect(GA_SUBSCRIPTION_BUDGET_DEFINITION.actionPrereqDefs).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "varGroup", label: "Azure variables configured", keys: ["AZURE_CLIENT_ID", "AZURE_PLAN_CLIENT_ID", "AZURE_SUBSCRIPTION_ID", "AZURE_TENANT_ID"] }),
      expect.objectContaining({ type: "cardVar", keys: expect.arrayContaining(["CONTACT_EMAILS"]) }),
    ]));
    expect(GA_SUBSCRIPTION_BUDGET_DEFINITION.planAccess.resourceProviders).toEqual(["Microsoft.Consumption"]);
    expect(GA_SUBSCRIPTION_BUDGET_DEFINITION.deployAccess({})).toMatchObject({
      armRoles: [expect.objectContaining({ scope: "subscription", actions: expect.arrayContaining(["Microsoft.Consumption/budgets/delete"]) })],
    });

    const appCtx = createAppContext();
    const element = GaSubscriptionBudget({ appCtx });
    expect(element.props).toEqual({ appCtx, cardDef: GA_SUBSCRIPTION_BUDGET_DEFINITION });
  });
});
