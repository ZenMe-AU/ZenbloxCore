/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { BaseCardStateGraph, BaseCardStateMachine } from "../../components/baseCard/basecardlifecycle";
import type { Event, Lifecycle, State } from "./types";

declare module "../../appContext" {
  interface SharedCardDataById {
    access_pass_v2: Record<never, never>;
  }
}

export const cardId = "access_pass_v2";
export const cardTitle = "Access Pass" as const;
export const PAGE_SIZE = 200;

export const stateGraph = {
  loading: { label: "Checking prerequisites", baseCardLifecycle: "loading", transitions: ["blocked", "ready", "complete", "error"] },
  blocked: { label: "Waiting for Azure login", baseCardLifecycle: "blocked", transitions: ["loading"] },
  ready: { label: "Prerequisites checked", baseCardLifecycle: "ready", transitions: ["complete", "error", "loading", "blocked"] },
  complete: { label: "Internal privileged account validated", baseCardLifecycle: "complete", transitions: ["ready", "error", "loading", "blocked"] },
  error: { label: "Prerequisite check failed", baseCardLifecycle: "error", transitions: ["ready", "complete", "loading", "blocked"] },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export const initialState: State = {
  lifecycle: "loading",
  baseCardContext: { cardId, title: cardTitle, prerequisiteIds: ["azure_login_v2"], unmetCardPrerequisites: ["azure_login_v2"] },
  privateContext: { identityKey: null, currentPage: 1, pageInput: "1", error: null },
};

export function createInitialState(identityKey: string | null): State {
  return {
    ...initialState,
    lifecycle: identityKey ? "loading" : "blocked",
    privateContext: { ...initialState.privateContext, identityKey },
  };
}

export function toBaseCardLifecycle(lifecycle: Lifecycle) { return stateGraph[lifecycle].baseCardLifecycle; }

// Guards the graph and prerequisites only; which lifecycle is correct is decided by status.ts.
export function canTransition(state: State, next: Lifecycle): boolean {
  if (!stateGraph[state.lifecycle].transitions.some((target) => target === next)) return false;
  if (next === "loading" || next === "blocked") return true;
  return !!state.privateContext.identityKey && state.baseCardContext.unmetCardPrerequisites.length === 0;
}

export function reducer(state: State, event: Event): State {
  const context = state.privateContext;
  switch (event.type) {
    case "sync-prerequisites": {
      const next = event.identityKey === context.identityKey ? state : createInitialState(event.identityKey);
      return {
        ...next,
        lifecycle: event.identityKey && event.unmet.length === 0 ? "loading" : "blocked",
        baseCardContext: { ...next.baseCardContext, unmetCardPrerequisites: [...event.unmet] },
      };
    }
    case "resolved":
      return canTransition(state, event.lifecycle) ? { ...state, lifecycle: event.lifecycle } : state;
    case "page": {
      if (!Number.isInteger(event.page) || !Number.isInteger(event.totalPages) || event.totalPages < 1) throw new Error("Enter a valid page number");
      const currentPage = Math.max(1, Math.min(event.page, event.totalPages));
      return { ...state, privateContext: { ...context, currentPage, pageInput: String(currentPage) } };
    }
    case "page-input":
      return { ...state, privateContext: { ...context, pageInput: event.value.replace(/[^0-9]/g, "") } };
    case "ui-error":
      return { ...state, privateContext: { ...context, error: event.error } };
    default: {
      const unexpected: never = event;
      throw new Error(`Unexpected event: ${JSON.stringify(unexpected)}`);
    }
  }
}

const SUMMARY: Record<Lifecycle, string> = {
  loading: "Checking access...",
  blocked: "Sign in with Azure login",
  ready: "Select a user and create an access pass",
  complete: "Internal privileged account validated",
  error: "Check prerequisites",
};

export function getBaseCardContext(state: State) {
  const lifecycle = toBaseCardLifecycle(state.lifecycle);
  return {
    ...state.baseCardContext, lifecycle, summary: SUMMARY[state.lifecycle],
    done: lifecycle === "complete" && state.baseCardContext.unmetCardPrerequisites.length === 0,
    stateMachine: { graph: stateGraph, currentState: state.lifecycle },
  };
}

export const stateMachine: BaseCardStateMachine<Lifecycle, State, Event> = {
  graph: stateGraph, initialState, canTransition, reducer, toBaseCardLifecycle,
};
