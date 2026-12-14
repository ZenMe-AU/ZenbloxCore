/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { canTransition, createInitialState, getBaseCardContext, reducer } from "../stateMachine";

const loading = () => reducer(createInitialState("identity-1"), {
  type: "sync-prerequisites", identityKey: "identity-1", unmet: [],
});
const ready = () => reducer(reducer(loading(), { type: "membership-checked", membership: "non-member" }), {
  type: "checked", error: null, consentRequired: false,
});

describe("AccessPassV2 card state machine", () => {
  it("auto-completes verified internal privileged membership before or after users load", () => {
    const verified = reducer(loading(), { type: "membership-checked", membership: "member" });
    expect(getBaseCardContext(verified).done).toBe(false);
    const loaded = reducer(verified, { type: "checked", error: null, consentRequired: false });
    expect(loaded.lifecycle).toBe("complete");
    expect(getBaseCardContext(loaded).done).toBe(true);
    expect(reducer(ready(), { type: "membership-checked", membership: "member" }).lifecycle).toBe("complete");
  });

  it.each(["checking", "non-member", "external", "error"] as const)("does not complete with %s membership", (membership) => {
    const state = reducer(ready(), { type: "membership-checked", membership });
    expect(canTransition(state, "complete")).toBe(false);
    expect(getBaseCardContext(state).done).toBe(false);
  });

  it("drops completion while access is rechecked and restores it only after verification", () => {
    let state = reducer(ready(), { type: "membership-checked", membership: "member" });
    state = reducer(state, { type: "membership-checked", membership: "checking" });
    expect(getBaseCardContext(state).done).toBe(false);
    state = reducer(state, { type: "membership-checked", membership: "non-member" });
    expect(getBaseCardContext(state).done).toBe(false);
    state = reducer(state, { type: "membership-checked", membership: "member" });
    expect(state.lifecycle).toBe("complete");
    expect(getBaseCardContext(state).stateMachine.currentState).toBe("complete");
  });

  it("resets prerequisite checks and membership when the identity changes", () => {
    const state = reducer(ready(), { type: "membership-checked", membership: "member" });
    const changed = reducer(state, { type: "sync-prerequisites", identityKey: "identity-2", unmet: [] });
    expect(changed.lifecycle).toBe("loading");
    expect(changed.privateContext.membership).toBe("checking");
    expect(getBaseCardContext(changed).done).toBe(false);
    const unmet = ["azure_login_v2"] as const;
    const blocked = reducer(state, { type: "sync-prerequisites", identityKey: null, unmet: [...unmet] });
    expect(getBaseCardContext(blocked)).toMatchObject({ lifecycle: "blocked", done: false, unmetCardPrerequisites: unmet });
    expect(canTransition(blocked, "complete")).toBe(false);
    expect(blocked.baseCardContext.unmetCardPrerequisites).not.toBe(unmet);
  });

  it("keeps verified completion separate from user lookup failures and recovery", () => {
    const failed = reducer(ready(), { type: "checked", error: "Could not load users", consentRequired: false });
    expect(failed.lifecycle).toBe("error");
    const verified = reducer(failed, { type: "membership-checked", membership: "member" });
    expect(verified.lifecycle).toBe("complete");
    expect(verified.privateContext.usersError).toBe("Could not load users");
    const revoked = reducer(verified, { type: "membership-checked", membership: "non-member" });
    expect(revoked.lifecycle).toBe("error");
    expect(reducer(revoked, { type: "checked", error: null, consentRequired: false }).lifecycle).toBe("ready");
  });

  it("clamps pagination without changing the card lifecycle", () => {
    const complete = reducer(ready(), { type: "membership-checked", membership: "member" });
    const state = reducer(complete, { type: "page", page: 99, totalPages: 2 });
    expect(state.privateContext).toMatchObject({ currentPage: 2, pageInput: "2" });
    expect(state.lifecycle).toBe("complete");
    expect(() => reducer(state, { type: "page", page: NaN, totalPages: 2 })).toThrow("valid page");
  });
});
