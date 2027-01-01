/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Cloud, RunnerMessage, TerminalStatus } from "../../logic/remoteTerminal";

export type DeviceCode = { cloud: Cloud; url: string; code?: string };

export type TerminalError =
  | { kind: "api-url-unavailable" | "connection-lost" | "invalid-relay-url" | "join-failed" | "connection-error" | "start-failed" | "session-failed" }
  | { kind: "login-failed"; cloud: Cloud; exitCode: number }
  | { kind: "terraform-failed"; exitCode: number };

export type State = {
  status: TerminalStatus;
  sessionId: string | null;
  stage: string | null;
  deviceCode: DeviceCode | null;
  hasOutput: boolean;
  loggedIn: Cloud[];
  runnerJoined: boolean;
  error: TerminalError | null;
  outcome: "completed" | "failed" | "stopped" | null;
};

export type Event =
  | { type: "reset" }
  | { type: "start"; sessionId: string }
  | { type: "rejoin"; sessionId: string } // Joins a session started in another browser, or before a reload.
  | { type: "registered" }
  | { type: "negotiate" }
  | { type: "connect" }
  | { type: "joined" }
  | { type: "connection-error" }
  | { type: "connection-lost" }
  | { type: "output" }
  | { type: "runner-message"; message: RunnerMessage }
  | { type: "stop" }
  | { type: "fail"; error: TerminalError };

export const initialState: State = {
  status: "idle",
  sessionId: null,
  stage: null,
  deviceCode: null,
  hasOutput: false,
  loggedIn: [],
  runnerJoined: false,
  error: null,
  outcome: null,
};

export const stateGraph: Record<TerminalStatus, readonly TerminalStatus[]> = {
  idle: ["registering", "negotiating", "error"],
  registering: ["dispatching", "closed", "error"],
  dispatching: ["negotiating", "closed", "error"],
  negotiating: ["connecting", "reconnecting", "closed", "error"],
  connecting: ["connected", "reconnecting", "closed", "error"],
  connected: ["reconnecting", "closed", "error"],
  reconnecting: ["negotiating", "closed", "error"],
  closed: ["idle"],
  error: ["idle"],
};

export function canTransition(state: State, next: TerminalStatus): boolean {
  return stateGraph[state.status].includes(next);
}

export function hasEnded(state: State): boolean {
  return state.status === "closed" || state.status === "error";
}

// Socket and request callbacks can arrive late, so a transition the graph doesn't allow is ignored.
function transition(state: State, status: TerminalStatus, changes: Partial<State> = {}): State {
  return canTransition(state, status) ? { ...state, ...changes, status } : state;
}

function applyRunnerMessage(state: State, message: RunnerMessage): State {
  switch (message.type) {
    case "terminal":
      return state;
    case "deviceCode":
      return { ...state, deviceCode: { cloud: message.cloud, url: message.url, code: message.code } };
    case "loginCompleted":
      return {
        ...state,
        loggedIn: state.loggedIn.includes(message.cloud) ? state.loggedIn : [...state.loggedIn, message.cloud],
        deviceCode: null,
      };
    case "loginFailed":
      return { ...state, stage: "error", error: { kind: "login-failed", cloud: message.cloud, exitCode: message.exitCode } };
    case "stage":
      return { ...state, stage: message.stage };
    case "sessionClosed":
      return transition(state, message.ok ? "closed" : "error", {
        deviceCode: null,
        outcome: message.ok ? "completed" : "failed",
        error: message.ok ? state.error : state.error ?? { kind: "session-failed" },
      });
    case "endSession":
      return transition(state, "closed", { deviceCode: null, outcome: "stopped" });
    case "terraformCompleted":
      return { ...state, stage: "done" };
    case "terraformFailed":
      return { ...state, stage: "error", error: { kind: "terraform-failed", exitCode: message.exitCode } };
  }
}

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "reset":
      return initialState;
    case "start":
      return transition(state, "registering", { sessionId: event.sessionId });
    case "rejoin":
      return transition(state, "negotiating", { sessionId: event.sessionId });
    case "registered":
      return transition(state, "dispatching");
    case "negotiate":
      return transition(state, "negotiating");
    case "connect":
      return transition(state, "connecting");
    case "joined":
      return transition(state, "connected", { error: null });
    case "connection-error":
      return hasEnded(state) ? state : { ...state, error: { kind: "connection-error" } };
    case "connection-lost":
      return transition(state, "reconnecting");
    case "output":
      return state.hasOutput ? state : { ...state, hasOutput: true };
    case "runner-message":
      return hasEnded(state) ? state : applyRunnerMessage(state.runnerJoined ? state : { ...state, runnerJoined: true }, event.message);
    case "stop":
      return transition(state, "closed", { deviceCode: null, outcome: "stopped" });
    case "fail":
      return transition(state, "error", { error: event.error, deviceCode: null, outcome: "failed" });
  }
}
