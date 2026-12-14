/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { SetupStep } from "../../types";
import type { AccessPassResult } from "./logic";

export type StepId = "policy" | "removeMethods" | "rotatePassword" | "tap";
export type Lifecycle = "ready" | "confirming" | StepId | "complete" | "error";
export type State = {
  lifecycle: Lifecycle;
  userId: string;
  photoIdConfirmed: boolean;
  steps: SetupStep[];
  pass: AccessPassResult | null;
  error: string | null;
};

export const stateGraph = {
  ready: { label: "Ready", transitions: ["confirming"] },
  confirming: { label: "Verify photo ID", transitions: ["ready", "complete", "policy"] },
  policy: { label: "Ensure TAP policy", transitions: ["removeMethods", "error"] },
  removeMethods: { label: "Remove existing login methods", transitions: ["rotatePassword", "error"] },
  rotatePassword: { label: "Randomize password", transitions: ["tap", "error"] },
  tap: { label: "Create temporary access pass", transitions: ["complete", "error"] },
  complete: { label: "Access pass created", transitions: ["confirming"] },
  error: { label: "Access pass creation failed", transitions: ["confirming"] },
} as const;

export function isRunning(lifecycle: Lifecycle): lifecycle is StepId {
  return lifecycle === "policy" || lifecycle === "removeMethods" || lifecycle === "rotatePassword" || lifecycle === "tap";
}

export function createInitialState(userId: string): State {
  if (!userId) throw new Error("Select a user before creating an access pass");
  return { lifecycle: "ready", userId, photoIdConfirmed: false, steps: [], pass: null, error: null };
}

export function canTransition(state: State, next: Lifecycle) {
  return stateGraph[state.lifecycle].transitions.some((target) => target === next)
    && (next !== "policy" || state.photoIdConfirmed);
}

function transition(state: State, lifecycle: Lifecycle, changes: Partial<State> = {}): State {
  if (!canTransition(state, lifecycle)) throw new Error(`Cannot transition from ${state.lifecycle} to ${lifecycle}`);
  return { ...state, ...changes, lifecycle };
}

export type Event =
  | { type: "confirm" }
  | { type: "photo-id"; confirmed: boolean }
  | { type: "start" }
  | { type: "step-finished"; stepId: Exclude<StepId, "tap">; status: "done" | "skipped"; detail: string }
  | { type: "pass-created"; result: AccessPassResult }
  | { type: "run-failed"; error: string }
  | { type: "cancel" }
  | { type: "ui-error"; error: string };

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "confirm":
      return transition(state, "confirming", { photoIdConfirmed: false, steps: [], error: null });
    case "photo-id":
      if (state.lifecycle !== "confirming") throw new Error("Photo ID can only be confirmed before starting the workflow");
      return { ...state, photoIdConfirmed: event.confirmed };
    case "start": {
      const steps: SetupStep[] = [
        { id: "policy", label: "Ensure Temporary Access Pass Is Enabled", status: "running" },
        { id: "removeMethods", label: "Remove Existing Login Methods", status: "pending" },
        { id: "rotatePassword", label: "Randomize User Password", status: "pending" },
        { id: "tap", label: "Create Temporary Access Pass", status: "pending" },
      ];
      return transition(state, "policy", { photoIdConfirmed: false, steps, pass: null, error: null });
    }
    case "step-finished": {
      if (state.lifecycle !== event.stepId) throw new Error(`Unexpected completion of step ${event.stepId}`);
      const next: StepId = event.stepId === "policy" ? "removeMethods" : event.stepId === "removeMethods" ? "rotatePassword" : "tap";
      const steps = state.steps.map((step) => step.id === event.stepId ? { ...step, status: event.status, detail: event.detail }
        : step.id === next ? { ...step, status: "running" as const } : step);
      return transition(state, next, { steps });
    }
    case "pass-created":
      if (state.lifecycle !== "tap") throw new Error("A pass can only be created after completing the preceding steps");
      if (event.result.targetUserId !== state.userId) throw new Error("The access pass does not match this user");
      return transition(state, "complete", {
        pass: event.result, error: null,
        steps: state.steps.map((step) => step.id === "tap" ? { ...step, status: "done", detail: "Temporary Access Pass created" } : step),
      });
    case "run-failed":
      return transition(state, "error", {
        error: event.error,
        steps: state.steps.map((step) => step.id === state.lifecycle ? { ...step, status: "error", detail: event.error } : step),
      });
    case "cancel":
      return transition(state, state.pass ? "complete" : "ready", { photoIdConfirmed: false, error: null, steps: [] });
    case "ui-error":
      return { ...state, error: event.error };
    default: {
      const unexpected: never = event;
      throw new Error(`Unexpected event: ${JSON.stringify(unexpected)}`);
    }
  }
}
