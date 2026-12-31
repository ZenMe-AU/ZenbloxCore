/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { createGaCardModel, deriveLifecycle } from "../createGaCardModel";
import type { GaReport } from "../types";
import type { UseDeploymentPlan } from "../useDeploymentPlan";
import { GA_SUBSCRIPTION_BUDGET_DEFINITION } from "../../../cards/GaSubscriptionBudget/config";

const variables = {
  AZURE_CLIENT_ID: "client",
  AZURE_PLAN_CLIENT_ID: "plan-client",
  AZURE_SUBSCRIPTION_ID: "subscription",
  AZURE_TENANT_ID: "tenant",
  CONTACT_EMAILS: "owner@example.com",
};

function plan(report: Partial<GaReport> = {}, overrides: Partial<UseDeploymentPlan> = {}) {
  return {
    reports: [{ stage: "SubscriptionBudget", status: "pending", ...report } as GaReport],
    reportSummaries: {},
    runs: {},
    deployedEnv: null,
    ...overrides,
  };
}

function model(overrides: Partial<Parameters<typeof createGaCardModel>[0]> = {}) {
  return createGaCardModel({
    cardDef: GA_SUBSCRIPTION_BUDGET_DEFINITION,
    plan: plan(),
    variableValues: variables,
    unmet: [],
    pendingCardPrereqIds: [],
    blockedSummary: "",
    loading: false,
    accessError: false,
    branchError: false,
    reportsError: false,
    planEnvironmentStatus: "ready",
    ...overrides,
  });
}

describe("deriveLifecycle", () => {
  const ready = { unmet: [], pendingCardPrereqIds: [], loading: false, error: false, inputsMissing: false, running: false, effectiveStatus: "pending" } as const;

  it("blocks only on unmet card prerequisites", () => {
    expect(deriveLifecycle({ ...ready, unmet: ["repo_v2"] })).toBe("blocked");
    expect(deriveLifecycle({ ...ready, inputsMissing: true })).toBe("ready");
  });

  it("waits for pending prerequisites before resolving settled failures, even with no unmet IDs", () => {
    expect(deriveLifecycle({ ...ready, unmet: ["repo_v2"], pendingCardPrereqIds: ["repo_v2"] })).toBe("loading");
    expect(deriveLifecycle({ ...ready, pendingCardPrereqIds: ["repo_v2"] })).toBe("loading");
    expect(model({ pendingCardPrereqIds: ["repo_v2"] })).toMatchObject({
      lifecycle: "loading", deployDisabled: true, statusUpdateDisabled: true,
    });
  });

  it("unblocks as soon as prerequisites complete", () => {
    expect(deriveLifecycle({ ...ready, unmet: ["repo_v2"], effectiveStatus: "deployed" })).toBe("blocked");
    expect(deriveLifecycle({ ...ready, effectiveStatus: "deployed" })).toBe("complete");
  });

  it("maps plan and run state to BaseCard lifecycles", () => {
    expect(deriveLifecycle({ ...ready, effectiveStatus: "success" })).toBe("action");
    expect(deriveLifecycle({ ...ready, running: true, effectiveStatus: "failed" })).toBe("action");
    expect(deriveLifecycle({ ...ready, effectiveStatus: "failed" })).toBe("error");
    expect(deriveLifecycle({ ...ready, error: true })).toBe("error");
  });
});

describe("createGaCardModel", () => {
  it("finds its own report by directory, or starts it pending", () => {
    expect(model({ plan: plan({ status: "success", runId: "plan-1" }) }).report).toMatchObject({ stage: "SubscriptionBudget", runId: "plan-1" });
    expect(model({ plan: plan({}, { reports: [] }) }).report).toEqual({ stage: "SubscriptionBudget", status: "pending" });
  });

  it("shows the blocking prerequisite and disables every action while blocked", () => {
    const result = model({ unmet: ["repo_v2"], blockedSummary: "Repository & environment 2 (repo_v2)" });

    expect(result.lifecycle).toBe("blocked");
    expect(result.summary).toBe("Repository & environment 2 (repo_v2)");
    expect(result.deployDisabled).toBe(true);
    expect(result.statusUpdateDisabled).toBe(true);
  });

  it("names missing variables and keeps planning disabled until they are set", () => {
    const result = model({ variableValues: { ...variables, CONTACT_EMAILS: "" } });

    expect(result.lifecycle).toBe("ready");
    expect(result.summary).toBe("CONTACT_EMAILS not set");
    expect(result.statusUpdateDisabled).toBe(true);
  });

  it("allows a refresh but not a deploy when an input changed since the plan", () => {
    const result = model({
      plan: plan({ status: "success", runId: "plan-1" }, { deployedEnv: { ...variables, CONTACT_EMAILS: "old@example.com" } }),
    });

    expect(result.actionPrereqAssessment.changed).toContain("CONTACT_EMAILS");
    expect(result.statusUpdateDisabled).toBe(false);
    expect(result.deployDisabled).toBe(true);
  });

  it("enables deploy for a successful plan with unchanged inputs", () => {
    const result = model({ plan: plan({ status: "success", runId: "plan-1" }) });

    expect(result.lifecycle).toBe("action");
    expect(result.deployDisabled).toBe(false);
  });

  it.each(["pending", "missing", "error"] as const)("prevents deployment when plan inputs are %s", (status) => {
    expect(model({ plan: plan({ status: "success" }), planEnvironmentStatus: status }).deployDisabled).toBe(true);
  });

  it("does not claim completion when report reads fail", () => {
    expect(model({ plan: plan({ status: "deployed" }), reportsError: true })).toMatchObject({
      lifecycle: "error", statusUpdateDisabled: true, deployDisabled: true,
    });
  });

  it("reports active runs and run errors", () => {
    const active = model({ plan: plan({}, { runs: { SubscriptionBudget: { state: "active", kind: "deploy", countdown: 10, retryCount: 0 } } }) });
    expect(active.lifecycle).toBe("action");
    expect(active.summary).toBe("Deployment running...");
    expect(active.statusUpdateDisabled).toBe(true);

    const failed = model({ plan: plan({}, { runs: { SubscriptionBudget: { state: "error", kind: "plan", error: "Failed to trigger workflow" } } }) });
    expect(failed.lifecycle).toBe("error");
    expect(failed.summary).toBe("Failed to trigger workflow");
    expect(failed.deployDisabled).toBe(true);
  });

  it("puts access and branch failures ahead of the plan status", () => {
    expect(model({ accessError: true })).toMatchObject({ lifecycle: "error", summary: "Insufficient permissions to deploy" });
    expect(model({ branchError: true })).toMatchObject({ lifecycle: "error", summary: "Unable to load repository branches" });
  });
});
