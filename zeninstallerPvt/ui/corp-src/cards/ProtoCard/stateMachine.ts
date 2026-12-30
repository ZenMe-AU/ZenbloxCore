/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type {
  BaseCardContext,
  BaseCardState,
  BaseCardStateGraph,
  BaseCardStateMachine,
  Lifecycle,
} from "../../components/baseCard/basecardlifecycle";
import type { AppContextCardId } from "../../appContext";
import { serializeContext } from "../../components/baseCard/serializeContext";

export const cardId = "proto_card" as const;
export const cardTitle = "ProtoCard Prototype Card" as const;

export class InvalidTransitionError extends Error {
  constructor(from: Lifecycle, to: Lifecycle, readonly correlationId: string) {
    super(`Cannot transition from ${from} to ${to} with the current prerequisites`);
    this.name = "InvalidTransitionError";
  }
}

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: Record<never, never>;
  }
}

export type State = BaseCardState<Lifecycle> & {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & {
    unmetCardPrerequisites: AppContextCardId[];
  };
  privateContext: {
    pendingCheck: { correlationId: string; systemInitiated: boolean; needsSync: boolean } | null;
  };
};

const defaultSummary = "Ready to proceed";

function summaryFor(lifecycle: Lifecycle): string {
  return lifecycle === "loading"
    ? "Checking prerequisites..."
    : lifecycle === "blocked"
      ? "Blocked due to incomplete prerequisites"
      : defaultSummary;
}

export type Event =
  | { type: "card-prerequisite"; index: 0 | 1; cardId: AppContextCardId | ""; correlationId: string }
  | { type: "sync-card-prerequisites"; unmet: AppContextCardId[]; correlationId: string; systemInitiated: boolean }
  | { type: "check-prerequisites"; correlationId: string; systemInitiated: boolean }
  | { type: "transition"; lifecycle: Lifecycle; correlationId: string };

export const initialState: State = {
  lifecycle: "loading",
  baseCardContext: {
    cardId,
    title: cardTitle,
    prerequisiteIds: ["", ""],
    unmetCardPrerequisites: [],
  },
  privateContext: { pendingCheck: null },
};

export function getBaseCardContext(state: State) {
  return {
    ...state.baseCardContext,
    lifecycle: state.lifecycle,
    stateMachine: { graph: stateGraph, currentState: state.lifecycle },
    summary: summaryFor(state.lifecycle),
    done: state.baseCardContext.unmetCardPrerequisites.length === 0 && state.lifecycle === "complete",
    getHookContextJson: () => getHookContextJson(state),
  } as const;
}

export const stateGraph: BaseCardStateGraph<Lifecycle> = {
  blocked: { label: "Blocked", baseCardLifecycle: "blocked", transitions: ["loading", "forceUnlocked"] },
  loading: { label: "Loading", baseCardLifecycle: "loading", transitions: ["ready", "action", "commit", "blocked"] },
  ready: { label: "Ready", baseCardLifecycle: "ready", transitions: ["action", "error"] },
  action: { label: "Action", baseCardLifecycle: "action", transitions: ["commit", "error"] },
  commit: { label: "Commit", baseCardLifecycle: "commit", transitions: ["complete", "error"] },
  complete: { label: "Complete", baseCardLifecycle: "complete", transitions: ["loading"] },
  error: { label: "Error", baseCardLifecycle: "error", transitions: ["loading"] },
  forceUnlocked: { label: "Force unlocked", baseCardLifecycle: "forceUnlocked", transitions: ["blocked"] },
};

export function canLifecycleTransition(from: Lifecycle, to: Lifecycle): boolean {
  return stateGraph[from].transitions.includes(to);
}

export function canTransition(currentState: Pick<State, "lifecycle" | "baseCardContext">, nextState: Lifecycle): boolean {
  const lifecycle = currentState.lifecycle;
  if (!canLifecycleTransition(lifecycle, nextState)) return false;
  if (lifecycle === "blocked" && nextState === "forceUnlocked") return true;
  if (lifecycle === "forceUnlocked" && nextState === "blocked") return true;
  return nextState !== "ready" && nextState !== "blocked"
    && currentState.baseCardContext.unmetCardPrerequisites.length === 0;
}

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "card-prerequisite": {
      return {
        ...state,
        baseCardContext: {
          ...state.baseCardContext,
          prerequisiteIds: state.baseCardContext.prerequisiteIds.map((id, index) => index === event.index ? event.cardId : id),
        },
        lifecycle: "loading",
        privateContext: { pendingCheck: { correlationId: event.correlationId, systemInitiated: false, needsSync: true } },
      };
    }
    case "sync-card-prerequisites":
      return {
        ...state,
        baseCardContext: { ...state.baseCardContext, unmetCardPrerequisites: event.unmet },
        lifecycle: "loading",
        privateContext: { pendingCheck: { correlationId: event.correlationId, systemInitiated: event.systemInitiated, needsSync: false } },
      };
    case "check-prerequisites": {
      if (state.lifecycle !== "loading") return state;
      const lifecycle = state.baseCardContext.unmetCardPrerequisites.length === 0 ? "ready" : "blocked";
      if (!canLifecycleTransition(state.lifecycle, lifecycle)) return state;
      return {
        ...state,
        lifecycle,
        privateContext: { pendingCheck: null },
      };
    }
    case "transition": {
      if (!canTransition(state, event.lifecycle)) {
        throw new InvalidTransitionError(state.lifecycle, event.lifecycle, event.correlationId);
      }
      return { ...state, lifecycle: event.lifecycle, privateContext: { pendingCheck: null } };
    }
  }
}

export function toBaseCardLifecycle(state: Lifecycle): Lifecycle {
  return stateGraph[state].baseCardLifecycle;
}

export const stateMachine: BaseCardStateMachine<Lifecycle, State, Event> = {
  graph: stateGraph,
  initialState,
  canTransition,
  reducer,
  toBaseCardLifecycle,
};

export function getHookContextJson(state: State) {
  return serializeContext(state);
}
