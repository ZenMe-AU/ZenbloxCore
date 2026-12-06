/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, it, expect } from "vitest";
import { assessCardPrerequisites, assessPrerequisites } from "../components/baseGithubActions/assessPrerequisites";
import type { Prerequisite } from "../components/baseGithubActions/types";

describe("assessCardPrerequisites", () => {
  it("should return blocked=true when card prerequisites are incomplete", () => {
    const prerequisites: Prerequisite[] = [
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "card", cardId: "azure_app_registration_v2" },
    ];
    
    const cardStatus = {
      azure_subscription_v2: "pending" as const,
      azure_app_registration_v2: "complete" as const,
    };
    
    const result = assessCardPrerequisites(prerequisites, cardStatus);
    
    expect(result.blocked).toBe(true);
    expect(result.incomplete).toContain("azure_subscription_v2");
    expect(result.incomplete).not.toContain("azure_app_registration_v2");
  });

  it("should return blocked=false when all card prerequisites are complete", () => {
    const prerequisites: Prerequisite[] = [
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "card", cardId: "azure_app_registration_v2" },
    ];
    
    const cardStatus = {
      azure_subscription_v2: "complete" as const,
      azure_app_registration_v2: "complete" as const,
    };
    
    const result = assessCardPrerequisites(prerequisites, cardStatus);
    
    expect(result.blocked).toBe(false);
    expect(result.incomplete).toHaveLength(0);
  });

  it("should return blocked=false when there are no card prerequisites", () => {
    const prerequisites: Prerequisite[] = [
      { type: "var", key: "AZURE_TENANT_ID" },
    ];
    
    const cardStatus = {
      azure_subscription_v2: "pending" as const,
    };
    
    const result = assessCardPrerequisites(prerequisites, cardStatus);
    
    expect(result.blocked).toBe(false);
  });

  it("should return blocked=false when card prerequisite is not yet registered in appContext", () => {
    const prerequisites: Prerequisite[] = [
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "card", cardId: "core_infra_v2" },
    ];
    
    const cardStatus = {
      azure_subscription_v2: "complete" as const,
      // core_infra_v2 is NOT in cardStatus (not yet registered)
    };
    
    const result = assessCardPrerequisites(prerequisites, cardStatus);
    
    // Should not block just because core_infra_v2 isn't initialized yet
    expect(result.blocked).toBe(false);
    expect(result.incomplete).toHaveLength(0);
  });
});

describe("assessPrerequisites", () => {
  it("should return blocked=true only for incomplete card prerequisites, not variables", () => {
    const prerequisites: Prerequisite[] = [
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "var", key: "AZURE_TENANT_ID" },
    ];
    
    const cardStatus = {
      azure_subscription_v2: "pending" as const,
    };
    
    const variableValues = {
      AZURE_TENANT_ID: "", // Missing variable
    };
    
    const result = assessPrerequisites(prerequisites, variableValues, cardStatus);
    
    // Cards block, variables don't
    expect(result.blocked).toBe(true);
    expect(result.incomplete).toContain("azure_subscription_v2");
    expect(result.missing).toContain("AZURE_TENANT_ID");
  });

  it("should return blocked=false when all cards are complete, even if variables are missing", () => {
    const prerequisites: Prerequisite[] = [
      { type: "card", cardId: "azure_subscription_v2" },
      { type: "var", key: "AZURE_TENANT_ID" },
    ];
    
    const cardStatus = {
      azure_subscription_v2: "complete" as const,
    };
    
    const variableValues = {
      AZURE_TENANT_ID: "", // Missing variable
    };
    
    const result = assessPrerequisites(prerequisites, variableValues, cardStatus);
    
    // No cards block, but variables are missing
    expect(result.blocked).toBe(false);
    expect(result.incomplete).toContain("AZURE_TENANT_ID");
    expect(result.missing).toContain("AZURE_TENANT_ID");
  });

  it("should detect changed variables compared to deployed environment", () => {
    const prerequisites: Prerequisite[] = [
      { type: "var", key: "AZURE_LOCATION" },
    ];
    
    const cardStatus = {};
    
    const variableValues = {
      AZURE_LOCATION: "westus",
    };
    
    const deployedEnv = {
      AZURE_LOCATION: "eastus", // Changed
    };
    
    const result = assessPrerequisites(prerequisites, variableValues, cardStatus, deployedEnv);
    
    expect(result.changed).toContain("AZURE_LOCATION");
  });
});
