/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { BaseCardContext, BaseCardState, BaseCardStateGraph, BaseCardStateMachine } from "../../components/basecardlifecycle";

declare module "../../appContext" {
  interface SharedCardDataById {
    access_pass_v2: Record<never, never>;
  }
}

export const cardId = "access_pass_v2";
export const cardTitle = "Access Pass" as const;
export const PAGE_SIZE = 200;
export type Lifecycle = "loading" | "blocked" | "ready" | "complete" | "error";

type PrivateContext = {
  identityKey: string | null;
  membership: "checking" | "member" | "non-member" | "external" | "error";
  usersChecked: boolean;
  currentPage: number;
  pageInput: string;
  usersError: string | null;
  error: string | null;
  consentRequired: boolean;
};

export type State = BaseCardState<Lifecycle> & {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & { unmetCardPrerequisites: AppContextCardId[] };
  privateContext: PrivateContext;
};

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
  privateContext: {
    identityKey: null, membership: "checking", usersChecked: false,
    currentPage: 1, pageInput: "1", usersError: null, error: null, consentRequired: false,
  },
};

export function createInitialState(identityKey: string | null): State {
  return {
    ...initialState,
    lifecycle: identityKey ? "loading" : "blocked",
    privateContext: { ...initialState.privateContext, identityKey },
  };
}

export function toBaseCardLifecycle(lifecycle: Lifecycle) { return stateGraph[lifecycle].baseCardLifecycle; }

export function canTransition(state: State, next: Lifecycle): boolean {
  if (!stateGraph[state.lifecycle].transitions.some((target) => target === next)) return false;
  if (next === "loading" || next === "blocked") return true;
  if (!state.privateContext.identityKey || state.baseCardContext.unmetCardPrerequisites.length > 0) return false;
  return next !== "complete" || state.privateContext.membership === "member";
}

function checkedLifecycle(context: PrivateContext): Lifecycle {
  return !context.usersChecked ? "loading" : context.membership === "member" ? "complete" : context.usersError ? "error" : "ready";
}

export type Event =
  | { type: "sync-prerequisites"; identityKey: string | null; unmet: AppContextCardId[] }
  | { type: "checked"; error: string | null; consentRequired: boolean }
  | { type: "membership-checked"; membership: PrivateContext["membership"] }
  | { type: "page"; page: number; totalPages: number }
  | { type: "page-input"; value: string }
  | { type: "ui-error"; error: string };

export function reducer(state: State, event: Event): State {
  const context = state.privateContext;
  switch (event.type) {
    case "sync-prerequisites": {
      const next = event.identityKey === context.identityKey ? state : createInitialState(event.identityKey);
      return {
        ...next,
        lifecycle: event.identityKey && event.unmet.length === 0 ? "loading" : "blocked",
        baseCardContext: { ...next.baseCardContext, unmetCardPrerequisites: [...event.unmet] },
        privateContext: { ...next.privateContext, usersChecked: false },
      };
    }
    case "membership-checked": {
      const privateContext = { ...context, membership: event.membership };
      return { ...state, lifecycle: state.lifecycle === "blocked" ? "blocked" : checkedLifecycle(privateContext), privateContext };
    }
    case "checked": {
      if (state.lifecycle === "blocked") return state;
      const privateContext = { ...context, usersChecked: true, usersError: event.error, consentRequired: event.consentRequired };
      return { ...state, lifecycle: checkedLifecycle(privateContext), privateContext };
    }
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

export function getBaseCardContext(state: State) {
  const lifecycle = toBaseCardLifecycle(state.lifecycle);
  const summary = state.privateContext.usersError ? "Unable to load Entra users"
    : lifecycle === "complete" ? "Internal privileged account validated"
    : lifecycle === "blocked" ? "Sign in with Azure login"
    : lifecycle === "loading" ? "Loading users..."
    : "Select a user and create an access pass";
  return {
    ...state.baseCardContext, lifecycle, summary,
    done: lifecycle === "complete" && state.baseCardContext.unmetCardPrerequisites.length === 0,
    stateMachine: { graph: stateGraph, currentState: state.lifecycle },
  };
}

export const stateMachine: BaseCardStateMachine<Lifecycle, State, Event> = {
  graph: stateGraph, initialState, canTransition, reducer, toBaseCardLifecycle,
};
