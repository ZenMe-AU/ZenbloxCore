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

  it("tracks displayable output until the session is reset", () => {
    const state = apply(connected);
    expect(apply([{ type: "runner-message", message: { type: "terminal", data: "" } }], state).hasOutput).toBe(false);
    const output = apply([{ type: "output" }], state);
    expect(output.hasOutput).toBe(true);
    expect(apply([{ type: "stop" }], output).hasOutput).toBe(true);
    expect(apply([{ type: "reset" }], output).hasOutput).toBe(false);
  });

  it("ignores late events once the session has ended, until it is reset", () => {
    const failed = apply([{ type: "fail", error: { kind: "connection-lost" } }], apply(connected));
    expect(apply([{ type: "joined" }, { type: "connection-lost" }, { type: "stop" }, { type: "start", sessionId: "next" }], failed)).toEqual(failed);
    expect(apply([{ type: "reset" }, { type: "start", sessionId: "next" }], failed)).toMatchObject({ status: "registering", sessionId: "next", error: null });
  });

  it("distinguishes stopped, completed and failed sessions and retains structured failure details", () => {
    const state = apply(connected);
    const stopped = apply([{ type: "stop" }], state);
    expect(stopped.outcome).toBe("stopped");
    expect(apply([
      { type: "connection-error" },
      { type: "runner-message", message: { type: "loginFailed", cloud: "azure", exitCode: 1 } },
      { type: "runner-message", message: { type: "sessionClosed", ok: true } },
    ], stopped)).toEqual(stopped);
    expect(apply([{ type: "runner-message", message: { type: "sessionClosed", ok: true } }], state).outcome).toBe("completed");
    const failed = apply([
      { type: "runner-message", message: { type: "loginFailed", cloud: "azure", exitCode: 7 } },
      { type: "runner-message", message: { type: "sessionClosed", ok: false } },
    ], state);
    expect(failed).toMatchObject({ outcome: "failed", error: { kind: "login-failed", cloud: "azure", exitCode: 7 } });
  });
});
