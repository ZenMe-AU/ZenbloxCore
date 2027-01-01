/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Cloud, RunnerMessage, TerminalStatus } from "../../logic/remoteTerminal";

export type DeviceCode = { cloud: Cloud; url: string; code?: string };

export type State = {
  status: TerminalStatus;
  sessionId: string | null;
  stage: string | null;
  deviceCode: DeviceCode | null;
  loggedIn: Cloud[];
  runnerJoined: boolean;
  error: string | null;
};

export type Event =
  | { type: "reset" }
  | { type: "start"; sessionId: string }
  | { type: "registered" }
  | { type: "negotiate" }
  | { type: "connect" }
  | { type: "joined" }
  | { type: "connection-error"; error: string }
  | { type: "connection-lost" }
  | { type: "runner-message"; message: RunnerMessage }
  | { type: "stop" }
  | { type: "fail"; error: string };

export const initialState: State = {
  status: "idle",
  sessionId: null,
  stage: null,
  deviceCode: null,
  loggedIn: [],
  runnerJoined: false,
  error: null,
};

export const stateGraph: Record<TerminalStatus, readonly TerminalStatus[]> = {
  idle: ["registering", "error"],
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
      return { ...state, stage: "error", error: `${message.cloud === "aws" ? "AWS" : "Azure"} login failed (exit ${message.exitCode})` };
    case "stage":
      return { ...state, stage: message.stage };
    case "sessionClosed":
      return transition(state, message.ok ? "closed" : "error", { deviceCode: null });
    case "terraformCompleted":
      return { ...state, stage: "done" };
    case "terraformFailed":
      return { ...state, stage: "error", error: `Terraform failed (exit ${message.exitCode})` };
  }
}

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "reset":
      return initialState;
    case "start":
      return transition(state, "registering", { sessionId: event.sessionId });
    case "registered":
      return transition(state, "dispatching");
    case "negotiate":
      return transition(state, "negotiating");
    case "connect":
      return transition(state, "connecting");
    case "joined":
      return transition(state, "connected", { error: null });
    case "connection-error":
      return { ...state, error: event.error };
    case "connection-lost":
      return transition(state, "reconnecting");
    case "runner-message":
      return applyRunnerMessage(state.runnerJoined ? state : { ...state, runnerJoined: true }, event.message);
    case "stop":
      return transition(state, "closed", { deviceCode: null });
    case "fail":
      return transition(state, "error", { error: event.error, deviceCode: null });
  }
}
