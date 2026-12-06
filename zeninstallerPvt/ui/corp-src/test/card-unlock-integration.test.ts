/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, it, expect } from "vitest";
import { assessCardPrerequisites } from "../components/baseGithubActions/assessPrerequisites";
import type { Prerequisite } from "../components/baseGithubActions/types";

/**
 * Integration test: Verify that GA cards unlock correctly when their prerequisites
 * are complete, even if some prerequisite cards haven't initialized yet.
 *
 * This tests the fix for the "Deployment blocked: idle" issue where GA cards
 * remained locked because prerequisite cards were missing from appContext.
 */
describe("Card unlock fix - GA cards should unlock when prerequisites are complete", () => {
  it("GaSubscriptionBudget should unlock when its prerequisites are complete (even if core_infra_v2 not yet registered)", () => {
    // GA_SUBSCRIPTION_BUDGET prerequisites (from gaDefinitions.ts)
    const gaSubscriptionBudgetPrerequisites: Prerequisite[] = [
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "card", cardId: "azure_app_registration_v2" },
      { type: "card", cardId: "core_infra_v2" },
    ];

    // Scenario: All prerequisites are complete except core_infra_v2 hasn't initialized yet
    // This simulates the race condition where GA card checks prerequisites before all
    // prerequisite cards have registered themselves in appContext
    const cardStatus = {
      azure_subscription_v2: "complete" as const,
      azure_app_registration_v2: "complete" as const,
      // core_infra_v2 is MISSING from cardStatus (not yet in appContext)
    };

    const result = assessCardPrerequisites(gaSubscriptionBudgetPrerequisites, cardStatus);

    // The card should NOT be blocked just because core_infra_v2 isn't registered yet
    expect(result.blocked).toBe(false);
    expect(result.incomplete).toHaveLength(0);
  });

  it("GaCloudFront should unlock when its prerequisites are complete (even if some not yet registered)", () => {
    // GA_CLOUDFRONT prerequisites
    const gaCloudFrontPrerequisites: Prerequisite[] = [
      { type: "card", cardId: "core_infra_v2" },
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "card", cardId: "azure_app_registration_v2" },
    ];

    // Scenario: All registered prerequisites are complete
    const cardStatus = {
      azure_subscription_v2: "complete" as const,
      azure_app_registration_v2: "complete" as const,
      // core_infra_v2 is MISSING (not yet registered in appContext)
    };

    const result = assessCardPrerequisites(gaCloudFrontPrerequisites, cardStatus);

    // Should not block—the missing card isn't a blocker, only incomplete registered cards block
    expect(result.blocked).toBe(false);
    expect(result.incomplete).toHaveLength(0);
  });

  it("Card SHOULD block when a registered prerequisite card is incomplete", () => {
    const prerequisites: Prerequisite[] = [
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "card", cardId: "core_infra_v2" },
    ];

    // Scenario: azure_subscription_v2 is registered but NOT complete
    const cardStatus = {
      azure_subscription_v2: "pending" as const,
      // core_infra_v2 not registered yet
    };

    const result = assessCardPrerequisites(prerequisites, cardStatus);

    // Should block because azure_subscription_v2 is incomplete
    expect(result.blocked).toBe(true);
    expect(result.incomplete).toContain("azure_subscription_v2");
    expect(result.incomplete).not.toContain("core_infra_v2");
  });

  it("Progressive initialization: Card unlocks as prerequisites complete and register", () => {
    const prerequisites: Prerequisite[] = [
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "card", cardId: "azure_app_registration_v2" },
      { type: "card", cardId: "core_infra_v2" },
    ];

    // Phase 1: Only azure_subscription_v2 is registered and complete
    let cardStatus = { azure_subscription_v2: "complete" as const };
    let result = assessCardPrerequisites(prerequisites, cardStatus);
    expect(result.blocked).toBe(false); // Not blocked yet, waiting for others

    // Phase 2: azure_app_registration_v2 is registered and complete
    cardStatus = {
      azure_subscription_v2: "complete" as const,
      azure_app_registration_v2: "complete" as const,
    };
    result = assessCardPrerequisites(prerequisites, cardStatus);
    expect(result.blocked).toBe(false); // Still not blocked, still waiting for core_infra

    // Phase 3: core_infra_v2 is registered and complete
    cardStatus = {
      azure_subscription_v2: "complete" as const,
      azure_app_registration_v2: "complete" as const,
      core_infra_v2: "complete" as const,
    };
    result = assessCardPrerequisites(prerequisites, cardStatus);
    expect(result.blocked).toBe(false); // All complete, definitely not blocked
  });
});
