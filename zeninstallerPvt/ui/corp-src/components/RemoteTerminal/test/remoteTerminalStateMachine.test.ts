/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { initialState, reducer, type Event, type State } from "../stateMachine";

const apply = (events: Event[], from: State = initialState) => events.reduce(reducer, from);
const connected: Event[] = [{ type: "start", sessionId: "session" }, { type: "registered" }, { type: "negotiate" }, { type: "connect" }, { type: "joined" }];

describe("remote terminal state machine", () => {
  it("connects, and reconnects through a new negotiation", () => {
    const state = apply(connected);
    expect(state).toMatchObject({ status: "connected", sessionId: "session" });
    expect(apply([{ type: "connection-lost" }, { type: "negotiate" }], state).status).toBe("negotiating");
  });

  it("ignores late events once the session has ended, until it is reset", () => {
    const failed = apply([{ type: "fail", error: "lost" }], apply(connected));
    expect(apply([{ type: "joined" }, { type: "connection-lost" }, { type: "stop" }, { type: "start", sessionId: "next" }], failed)).toEqual(failed);
    expect(apply([{ type: "reset" }, { type: "start", sessionId: "next" }], failed)).toMatchObject({ status: "registering", sessionId: "next", error: null });
  });
});
