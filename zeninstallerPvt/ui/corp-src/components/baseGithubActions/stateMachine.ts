/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type {
  BaseCardContext,
  BaseCardState,
  BaseCardStateGraph,
  BaseCardStateMachine,
  Lifecycle,
} from "../../components/basecardlifecycle";

export type State = BaseCardState<Lifecycle> & {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & {
    cardId: AppContextCardId;
    deploymentDir: string;
    workflow?: string;
  };
  privateContext: PrivateContext;
};

type PrivateContext = Record<never, never>;
const defaultSummary = "Ready to deploy";

function summaryFor(lifecycle: Lifecycle, deploymentDir: string): string {
  return lifecycle === "loading"
    ? "Checking deployment status..."
    : lifecycle === "blocked"
      ? `Deployment blocked: ${deploymentDir}`
      : lifecycle === "action"
      ? "Deployment in progress..."
      : lifecycle === "complete"
      ? "Deployment complete"
      : lifecycle === "error"
      ? "Deployment failed"
      : lifecycle === "commit"
      ? "Committing deployment..."
      : defaultSummary;
}

export type Event =
  | { type: "check-status" }
  | { type: "start-deploy" }
  | { type: "deploy-complete" }
  | { type: "deploy-failed"; error?: string }
  | { type: "transition"; lifecycle: Lifecycle };

export function createInitialState(cardId: AppContextCardId, cardTitle: string): State {
  return {
    lifecycle: "loading",
    baseCardContext: {
      cardId,
      title: cardTitle,
      prerequisiteIds: [],
      deploymentDir: "",
    },
    privateContext: {},
  };
}

// Placeholder for type compatibility with BaseCardStateMachine
// This is not used in practice since useBaseGithubActionsMachine creates its own initial state
const placeholderInitialState: State = {
  lifecycle: "loading",
  baseCardContext: {
    cardId: "proto_card" as any,
    title: "Placeholder",
    prerequisiteIds: [],
    deploymentDir: "",
  },
  privateContext: {},
};

export function getBaseCardContext(state: State) {
  const lifecycle = state.lifecycle;
  const deploymentDir = state.baseCardContext.deploymentDir;
  return {
    ...state.baseCardContext,
    lifecycle,
    stateMachine: { graph: stateGraph, currentState: lifecycle },
    summary: summaryFor(lifecycle, deploymentDir),
    done: lifecycle === "complete",
  } as const;
}

// The hook derives the lifecycle from the report each render, so any derived state must reach any other.
const derivedLifecycles: Lifecycle[] = ["blocked", "loading", "ready", "action", "complete", "error"];

export const stateGraph: BaseCardStateGraph<Lifecycle> = {
  blocked: { label: "Blocked", baseCardLifecycle: "blocked", transitions: [...derivedLifecycles, "forceUnlocked"] },
  loading: { label: "Loading", baseCardLifecycle: "loading", transitions: derivedLifecycles },
  ready: { label: "Ready", baseCardLifecycle: "ready", transitions: derivedLifecycles },
  action: { label: "Deploying", baseCardLifecycle: "action", transitions: [...derivedLifecycles, "commit"] },
  commit: { label: "Committing", baseCardLifecycle: "commit", transitions: ["commit", "complete", "error"] },
  complete: { label: "Complete", baseCardLifecycle: "complete", transitions: derivedLifecycles },
  error: { label: "Error", baseCardLifecycle: "error", transitions: derivedLifecycles },
  forceUnlocked: { label: "Force unlocked", baseCardLifecycle: "forceUnlocked", transitions: ["forceUnlocked", "blocked"] },
};

export function canLifecycleTransition(from: Lifecycle, to: Lifecycle): boolean {
  return stateGraph[from].transitions.includes(to);
}

export function canTransition(currentState: Pick<State, "lifecycle">, nextState: Lifecycle): boolean {
  return canLifecycleTransition(currentState.lifecycle, nextState);
}

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "check-status": {
      if (state.lifecycle !== "loading") return state;
      return { ...state };
    }
    case "start-deploy": {
      if (!canTransition(state, "action")) return state;
      return { ...state, lifecycle: "action" };
    }
    case "deploy-complete": {
      if (!canTransition(state, "complete")) return state;
      return { ...state, lifecycle: "complete" };
    }
    case "deploy-failed": {
      if (!canTransition(state, "error")) return state;
      return { ...state, lifecycle: "error" };
    }
    case "transition":
      if (!canTransition(state, event.lifecycle)) {
        throw new Error(`Cannot transition from ${state.lifecycle} to ${event.lifecycle}`);
      }
      return { ...state, lifecycle: event.lifecycle };
  }
}

export function toBaseCardLifecycle(state: Lifecycle): Lifecycle {
  return stateGraph[state].baseCardLifecycle;
}

export const stateMachine: BaseCardStateMachine<Lifecycle, State, Event> = {
  graph: stateGraph,
  initialState: placeholderInitialState,
  canTransition,
  reducer,
  toBaseCardLifecycle,
};
