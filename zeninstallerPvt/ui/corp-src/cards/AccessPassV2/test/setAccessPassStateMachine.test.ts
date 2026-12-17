/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { canTransition, createInitialState, reducer } from "../setAccessPassStateMachine";
import type { SetAccessPassState as State } from "../types";

const pass = { accessPassValue: "test-pass", tenantId: "tenant-1", targetUserId: "user-1", tapMethodId: "tap-1" };
function started(userId = "user-1"): State {
  const confirming = reducer(createInitialState(userId), { type: "confirm" });
  return reducer(reducer(confirming, { type: "photo-id", confirmed: true }), { type: "start" });
}
function completed(): State {
  let state = started();
  for (const stepId of ["policy", "removeMethods", "rotatePassword"] as const) {
    state = reducer(state, { type: "step-finished", stepId, status: stepId === "policy" ? "skipped" : "done", detail: "Done" });
  }
  return reducer(state, { type: "pass-created", result: pass });
}

describe("SetAccessPass user state machine", () => {
  it("requires photo ID and rejects duplicate starts and out-of-order steps", () => {
    const confirming = reducer(createInitialState("user-1"), { type: "confirm" });
    expect(canTransition(confirming, "policy")).toBe(false);
    expect(() => reducer(confirming, { type: "start" })).toThrow("Cannot transition");
    expect(() => reducer(started(), { type: "start" })).toThrow("Cannot transition");
    expect(() => reducer(started(), { type: "step-finished", stepId: "rotatePassword", status: "done", detail: "" })).toThrow("Unexpected completion");
    expect(() => reducer(started(), { type: "photo-id", confirmed: true })).toThrow("before starting");
  });

  it("owns the ordered workflow and requires fresh confirmation before recreating", () => {
    const state = completed();
    expect(state.lifecycle).toBe("complete");
    expect(state.pass).toEqual(pass);
    expect(state.steps.map((step) => step.status)).toEqual(["skipped", "done", "done", "done"]);
    const confirming = reducer(state, { type: "confirm" });
    expect(confirming.photoIdConfirmed).toBe(false);
    expect(canTransition(confirming, "policy")).toBe(false);
    expect(reducer(confirming, { type: "cancel" })).toMatchObject({ lifecycle: "complete", pass });
    const retry = reducer(reducer(confirming, { type: "photo-id", confirmed: true }), { type: "start" });
    expect(retry.pass).toBeNull();
  });

  it("isolates failures and results to the owning user", () => {
    const first = started();
    const second = started("user-2");
    const failed = reducer(first, { type: "run-failed", error: "Policy denied" });
    expect(failed.lifecycle).toBe("error");
    expect(failed.steps[0]).toMatchObject({ status: "error", detail: "Policy denied" });
    expect(second.lifecycle).toBe("policy");
    expect(second.error).toBeNull();
    expect(reducer(failed, { type: "confirm" }).lifecycle).toBe("confirming");
    expect(() => reducer({ ...completed(), lifecycle: "tap" }, {
      type: "pass-created", result: { ...pass, targetUserId: "user-2" },
    })).toThrow("does not match");
  });
});
