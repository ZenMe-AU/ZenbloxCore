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
} from "../../components/basecardlifecycle";
import type { AppContextCardId } from "../../appContext";
import { serializeContext } from "../../components/baseCard/serializeContext";

export const cardId = "proto_card" as const;
export const cardTitle = "ProtoCard Prototype Card" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: Record<never, never>;
  }
}

export type State = BaseCardContext<Lifecycle> & {
  /** Last action error; cleared on new action. Set by "ui-error" event in reducer. */
  error: string | null;
};

const defaultSummary = "Ready to proceed";

function summaryFor(lifecycle: Lifecycle, unmetCardPrerequisites: readonly AppContextCardId[]): string {
  return lifecycle === "loading"
    ? "Checking prerequisites..."
    : lifecycle === "blocked"
      ? `Blocked due to incomplete prerequisites: ${unmetCardPrerequisites.join(", ")}`
      : defaultSummary;
}

export type Event =
  | { type: "card-prerequisite"; index: 0 | 1; cardId: AppContextCardId | ""; correlationId: string }
  | { type: "sync-card-prerequisites"; unmet: AppContextCardId[] }
  | { type: "check-prerequisites" }
  | { type: "transition"; lifecycle: Lifecycle; correlationId: string }
  | { type: "ui-error"; error: string };

export const initialState: State = {
  cardId,
  title: cardTitle,
  lifecycle: "loading",
  prerequisiteIds: ["", ""],
  unmetCardPrerequisites: [],
  error: null,
};

export function getBaseCardContext(state: State) {
  return {
    ...state,
    stateMachine: { graph: stateGraph, currentState: state.lifecycle },
    summary: summaryFor(state.lifecycle, state.unmetCardPrerequisites),
    done: state.unmetCardPrerequisites.length === 0 && state.lifecycle === "complete",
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

export function canTransition(currentState: State, nextState: Lifecycle): boolean {
  const lifecycle = currentState.lifecycle;
  if (!canLifecycleTransition(lifecycle, nextState)) return false;
  if (lifecycle === "blocked" && nextState === "forceUnlocked") return true;
  if (lifecycle === "forceUnlocked" && nextState === "blocked") return true;
  return nextState !== "ready" && nextState !== "blocked"
    && currentState.unmetCardPrerequisites.length === 0;
}

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "card-prerequisite": {
      return {
        ...state,
        prerequisiteIds: state.prerequisiteIds.map((cardId, index) => index === event.index ? event.cardId : cardId),
        lifecycle: "loading",
        error: null,
      };
    }
    case "sync-card-prerequisites":
      return {
        ...state,
        unmetCardPrerequisites: event.unmet,
        lifecycle: "loading",
      };
    case "check-prerequisites": {
      if (state.lifecycle !== "loading") return state;
      const lifecycle = state.unmetCardPrerequisites.length === 0 ? "ready" : "blocked";
      if (!canLifecycleTransition(state.lifecycle, lifecycle)) return state;
      return {
        ...state,
        lifecycle,
        error: null,
      };
    }
    case "transition": {
      if (!canTransition(state, event.lifecycle)) {
        const errorMsg = `Cannot transition from ${state.lifecycle} to ${event.lifecycle} with the current prerequisites`;
        console.error("[ProtoCard]", errorMsg, { correlationId: event.correlationId, currentLifecycle: state.lifecycle });
        throw new Error(errorMsg);
      }
      return { ...state, lifecycle: event.lifecycle, error: null };
    }
    case "ui-error":
      console.error("[ProtoCard]", event.error);
      return { ...state, error: event.error };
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
