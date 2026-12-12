/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { canTransition, createInitialState, getBaseCardContext, reducer } from "../stateMachine";

const loading = () => reducer(createInitialState("identity-1"), {
  type: "sync-prerequisites", identityKey: "identity-1", unmet: [],
});
const complete = () => reducer(loading(), { type: "resolved", lifecycle: "complete" });

describe("AccessPassV2 card state machine", () => {
  it("applies resolved lifecycles and marks only complete as done", () => {
    expect(getBaseCardContext(loading()).done).toBe(false);
    expect(getBaseCardContext(complete())).toMatchObject({ lifecycle: "complete", done: true });
    for (const lifecycle of ["ready", "error", "loading"] as const) {
      const state = reducer(complete(), { type: "resolved", lifecycle });
      expect(state.lifecycle).toBe(lifecycle);
      expect(getBaseCardContext(state).done).toBe(false);
    }
  });

  it("ignores resolved lifecycles the graph or prerequisites do not allow", () => {
    const blocked = createInitialState(null);
    expect(canTransition(blocked, "complete")).toBe(false);
    expect(reducer(blocked, { type: "resolved", lifecycle: "complete" })).toBe(blocked);
    const unmet = reducer(loading(), { type: "sync-prerequisites", identityKey: "identity-1", unmet: ["azure_login_v2"] });
    expect(unmet.lifecycle).toBe("blocked");
    expect(reducer(unmet, { type: "resolved", lifecycle: "ready" })).toBe(unmet);
  });

  it("resets to loading when the identity changes and blocks when signed out", () => {
    const paged = reducer(complete(), { type: "page", page: 2, totalPages: 3 });
    const changed = reducer(paged, { type: "sync-prerequisites", identityKey: "identity-2", unmet: [] });
    expect(changed.lifecycle).toBe("loading");
    expect(changed.privateContext).toMatchObject({ identityKey: "identity-2", currentPage: 1 });
    const unmet = ["azure_login_v2"] as const;
    const blocked = reducer(complete(), { type: "sync-prerequisites", identityKey: null, unmet: [...unmet] });
    expect(getBaseCardContext(blocked)).toMatchObject({ lifecycle: "blocked", done: false, unmetCardPrerequisites: unmet });
    expect(blocked.baseCardContext.unmetCardPrerequisites).not.toBe(unmet);
  });

  it("clamps pagination without changing the card lifecycle", () => {
    const state = reducer(complete(), { type: "page", page: 99, totalPages: 2 });
    expect(state.privateContext).toMatchObject({ currentPage: 2, pageInput: "2" });
    expect(state.lifecycle).toBe("complete");
    expect(() => reducer(state, { type: "page", page: NaN, totalPages: 2 })).toThrow("valid page");
  });
});