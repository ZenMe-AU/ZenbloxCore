/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import {
  canTransition, createInitialState, getBaseCardContext, reducer, type State, type StoredResults,
} from "../stateMachine";

const pass = { accessPassValue: "test-pass", tenantId: "tenant-1", targetUserId: "user-1", tapMethodId: "tap-1" };
const saved: StoredResults = {
  identityKey: "identity-1", passes: {}, deliveryConfirmed: {}, completed: {}, cardCompleted: true,
};
const ready = () => reducer(reducer(reducer(createInitialState("identity-1", null), {
  type: "sync-prerequisites", identityKey: "identity-1", unmet: [], saved: null,
}), { type: "membership-checked", membership: "member" }), { type: "checked", error: null, consentRequired: false });

function started(): State {
  const confirming = reducer(ready(), { type: "confirm-user", userId: "user-1" });
  return reducer(reducer(confirming, { type: "photo-id", confirmed: true }), { type: "start" });
}

function completed(): State {
  let state = started();
  for (const stepId of ["policy", "removeMethods", "rotatePassword"] as const) {
    state = reducer(state, { type: "step-finished", stepId, status: stepId === "policy" ? "skipped" : "done", detail: "Done" });
  }
  return reducer(state, { type: "pass-created", result: pass });
}

describe("AccessPassV2 state machine", () => {
  it("requires live prerequisites and verified photo ID for destructive actions", () => {
    const blocked = createInitialState(null, null);
    expect(getBaseCardContext(blocked).lifecycle).toBe("blocked");
    expect(canTransition(blocked, "confirming")).toBe(false);
    expect(() => reducer(blocked, { type: "confirm-user", userId: "user-1" })).toThrow("Cannot transition");
    const confirming = reducer(ready(), { type: "confirm-user", userId: "user-1" });
    expect(canTransition(confirming, "policy")).toBe(false);
    expect(() => reducer(confirming, { type: "start" })).toThrow("Cannot transition");
    expect(started().lifecycle).toBe("policy");
    expect(() => reducer(started(), { type: "step-finished", stepId: "rotatePassword", status: "done", detail: "" })).toThrow("Unexpected completion");
  });

  it("owns ordered workflow, completion and delivery confirmation", () => {
    const state = completed();
    expect(getBaseCardContext(state)).toMatchObject({ lifecycle: "ready", done: false, stateMachine: { currentState: "pass-created" } });
    expect(state.privateContext.steps.map((step) => step.status)).toEqual(["skipped", "done", "done", "done"]);
    expect(() => reducer(state, { type: "mark-complete", userId: "user-1" })).toThrow("Confirm that the user");
    const delivered = reducer(state, { type: "delivery-confirmed", userId: "user-1", confirmed: true });
    const marked = reducer(delivered, { type: "mark-complete", userId: "user-1" });
    expect(marked.privateContext.completed["user-1"]).toBe(true);
    expect(reducer(marked, { type: "delivery-confirmed", userId: "user-1", confirmed: false }).privateContext.completed["user-1"]).toBe(false);
    const retry = reducer(reducer(marked, { type: "confirm-user", userId: "user-1" }), { type: "photo-id", confirmed: true });
    const rerun = reducer(retry, { type: "start" });
    expect(rerun.privateContext.passes["user-1"]).toBeUndefined();
    expect(rerun.privateContext.completed["user-1"]).toBe(false);
    expect(rerun.privateContext.deliveryConfirmed["user-1"]).toBe(false);
  });

  it("records the failed step without marking the workflow complete", () => {
    const removing = reducer(started(), { type: "step-finished", stepId: "policy", status: "skipped", detail: "Already enabled" });
    const password = reducer(removing, { type: "step-finished", stepId: "removeMethods", status: "done", detail: "Removed" });
    const failed = reducer(password, { type: "run-failed", error: "Password reset denied", consentRequired: false });
    expect(getBaseCardContext(failed)).toMatchObject({ lifecycle: "error", done: false });
    expect(failed.privateContext.steps.find((step) => step.id === "rotatePassword")).toMatchObject({ status: "error", detail: "Password reset denied" });
    expect(failed.privateContext.steps.find((step) => step.id === "tap")?.status).toBe("pending");
    expect(reducer(failed, { type: "reset" }).lifecycle).toBe("ready");
  });

  it("clears private outputs when identity or tenant changes and scopes restored data", () => {
    const state = completed();
    const changed = reducer(state, { type: "sync-prerequisites", identityKey: "identity-2", unmet: [], saved });
    expect(changed.privateContext.passes).toEqual({});
    expect(changed.privateContext.steps).toEqual([]);
    expect(changed.privateContext.photoIdConfirmed).toBe(false);
    expect(createInitialState("identity-1", saved).privateContext).toMatchObject({
      passes: {}, deliveryConfirmed: {}, completed: {}, cardCompleted: true,
    });
    const unmet = ["azure_login_v2"] as const;
    const blocked = reducer(state, { type: "sync-prerequisites", identityKey: null, unmet: [...unmet], saved: null });
    expect(getBaseCardContext(blocked)).toMatchObject({ lifecycle: "blocked", done: false, unmetCardPrerequisites: unmet });
    expect(blocked.baseCardContext).not.toBe(state.baseCardContext);
    expect(blocked.baseCardContext.unmetCardPrerequisites).not.toBe(unmet);
  });

  it("clamps pagination and keeps card-only records out of BaseCardContext", () => {
    const state = reducer(ready(), { type: "page", page: 99, totalPages: 2 });
    expect(state.privateContext).toMatchObject({ currentPage: 2, pageInput: "2" });
    expect(() => reducer(state, { type: "page", page: NaN, totalPages: 2 })).toThrow("valid page");
    const context = getBaseCardContext(completed());
    expect(context).not.toHaveProperty("passes");
    expect(context).not.toHaveProperty("dispatch");
    expect(context).not.toHaveProperty("photoIdConfirmed");
  });

  it("clears photo-ID confirmation when refreshing prerequisites and users", () => {
    const confirming = reducer(reducer(ready(), { type: "confirm-user", userId: "user-1" }), { type: "photo-id", confirmed: true });
    const refreshed = reducer(confirming, { type: "sync-prerequisites", identityKey: "identity-1", unmet: [], saved: null });
    expect(refreshed.privateContext.confirmationUserId).toBeNull();
    expect(refreshed.privateContext.photoIdConfirmed).toBe(false);
    expect(reducer(refreshed, { type: "checked", error: null, consentRequired: false }).lifecycle).toBe("ready");
  });

  it("toggles manual card completion independently of individual user completion", () => {
    let state = completed();
    state = reducer(state, { type: "mark-card-complete" });
    expect(getBaseCardContext(state)).toMatchObject({ lifecycle: "complete", done: true, summary: "Card marked complete" });
    expect(state.privateContext.completed["user-1"]).toBe(false);
    state = reducer(state, { type: "delivery-confirmed", userId: "user-1", confirmed: true });
    state = reducer(state, { type: "mark-complete", userId: "user-1" });
    state = reducer(state, { type: "delivery-confirmed", userId: "user-1", confirmed: false });
    expect(getBaseCardContext(state).done).toBe(true);
    state = reducer(state, { type: "mark-card-complete" });
    expect(getBaseCardContext(state)).toMatchObject({ lifecycle: "ready", done: false });
    expect(state.privateContext.cardCompleted).toBe(false);
  });

  it("permits completion without users but rejects completion while signed out or running", () => {
    expect(getBaseCardContext(reducer(ready(), { type: "mark-card-complete" })).done).toBe(true);
    expect(() => reducer(createInitialState(null, null), { type: "mark-card-complete" })).toThrow("PrivilegedAccounts membership");
    expect(() => reducer(started(), { type: "mark-card-complete" })).toThrow("Wait for access pass creation");
  });

  it.each(["checking", "non-member", "external", "error"] as const)("rejects marking complete with %s membership", (membership) => {
    const state = reducer(ready(), { type: "membership-checked", membership });
    expect(canTransition(state, "complete")).toBe(false);
    expect(canTransition(state, "confirming")).toBe(false);
    expect(() => reducer(state, { type: "mark-card-complete" })).toThrow("PrivilegedAccounts membership");
    expect(getBaseCardContext(state).done).toBe(false);
  });

  it("does not publish or change saved completion without group membership", () => {
    let state = reducer(ready(), { type: "mark-card-complete" });
    state = reducer(state, { type: "membership-checked", membership: "non-member" });
    expect(state.privateContext.cardCompleted).toBe(true);
    expect(getBaseCardContext(state)).toMatchObject({ lifecycle: "ready", done: false });
    expect(() => reducer(state, { type: "mark-card-complete" })).toThrow("PrivilegedAccounts membership");
  });

  it("keeps manual completion through pass creation and clears it for another identity", () => {
    let state = reducer(ready(), { type: "mark-card-complete" });
    state = reducer(state, { type: "confirm-user", userId: "user-1" });
    state = reducer(state, { type: "photo-id", confirmed: true });
    state = reducer(state, { type: "start" });
    for (const stepId of ["policy", "removeMethods", "rotatePassword"] as const) {
      state = reducer(state, { type: "step-finished", stepId, status: "done", detail: "Done" });
    }
    state = reducer(state, { type: "pass-created", result: pass });
    expect(getBaseCardContext(state).done).toBe(true);
    state = reducer(state, { type: "mark-card-complete" });
    expect(getBaseCardContext(state).done).toBe(false);
    state = reducer(state, { type: "mark-card-complete" });
    state = reducer(state, { type: "sync-prerequisites", identityKey: "identity-2", unmet: [], saved: null });
    expect(state.privateContext.cardCompleted).toBe(false);
    expect(getBaseCardContext(state).done).toBe(false);
  });

  it("keeps completion through refresh errors and retries", () => {
    let state = reducer(completed(), { type: "mark-card-complete" });
    state = reducer(state, { type: "sync-prerequisites", identityKey: "identity-1", unmet: [], saved: null });
    state = reducer(state, { type: "checked", error: "Could not load users", consentRequired: false });
    expect(getBaseCardContext(state).done).toBe(true);
    expect(state.privateContext.error).toBe("Could not load users");
    expect(reducer(state, { type: "reset" }).lifecycle).toBe("complete");
  });
});
