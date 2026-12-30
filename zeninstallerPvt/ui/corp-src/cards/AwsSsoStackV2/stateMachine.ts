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
  Lifecycle as BaseCardLifecycle,
} from "../../components/baseCard/basecardlifecycle";
import { AWS_SSO_STACK_V2_TITLE } from "./config";

export const cardId = "aws_sso_stack_v2" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: {
      roleArn: string | null;
    };
  }
}

export const awsSsoCardId = "aws_sso_v2" satisfies BaseCardContext["cardId"];
export const repoCardId = "repo_v2" satisfies BaseCardContext["cardId"];

export const initialCardContext = {
  cardId,
  title: AWS_SSO_STACK_V2_TITLE,
  prerequisiteIds: [awsSsoCardId, repoCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

export type Lifecycle = "blocked" | "loading" | "ready" | "action" | "complete" | "error";

export type State = BaseCardState<Lifecycle> & {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & {
    unmetCardPrerequisites: AppContextCardId[];
  };
};

export type Event = {
  type: "sync";
  lifecycle: Lifecycle;
  unmetCardPrerequisites: AppContextCardId[];
};

export const stateGraph = {
  blocked: {
    label: "Waiting for AWS App Registration 2 and Repository & environment 2",
    baseCardLifecycle: "blocked",
    transitions: ["loading", "ready", "action", "complete", "error"],
  },
  loading: {
    label: "Reading the signing certificate and saved variables",
    baseCardLifecycle: "loading",
    transitions: ["blocked", "ready", "action", "complete", "error"],
  },
  ready: {
    label: "AWS SSO setup needs a signing certificate",
    baseCardLifecycle: "ready",
    transitions: ["blocked", "loading", "action", "complete", "error"],
  },
  action: {
    label: "Create or update the AWS SSO stack",
    baseCardLifecycle: "action",
    transitions: ["blocked", "loading", "ready", "complete", "error"],
  },
  complete: {
    label: "AWS SSO stack output saved",
    baseCardLifecycle: "complete",
    transitions: ["blocked", "loading", "ready", "action", "error"],
  },
  error: {
    label: "AWS SSO stack setup failed",
    baseCardLifecycle: "error",
    transitions: ["blocked", "loading", "ready", "action", "complete"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export const initialState: State = {
  lifecycle: "blocked",
  baseCardContext: {
    ...initialCardContext,
    unmetCardPrerequisites: [...initialCardContext.prerequisiteIds],
  },
};

export function toBaseCardLifecycle(lifecycle: Lifecycle): BaseCardLifecycle {
  return stateGraph[lifecycle].baseCardLifecycle;
}

export function deriveLifecycle({
  unmet,
  loading,
  error,
  template,
  done,
}: {
  unmet: readonly AppContextCardId[];
  loading: boolean;
  error: string | null;
  template: string | null;
  done: boolean;
}): Lifecycle {
  if (unmet.length > 0) return "blocked";
  if (loading) return "loading";
  if (error) return "error";
  if (done) return "complete";
  return template ? "action" : "ready";
}

export function canTransition(state: State, lifecycle: Lifecycle): boolean {
  return state.lifecycle === lifecycle || stateGraph[state.lifecycle].transitions.some((target) => target === lifecycle);
}

export function reducer(state: State, event: Event): State {
  if (!canTransition(state, event.lifecycle)) {
    throw new Error(`Cannot transition from ${state.lifecycle} to ${event.lifecycle}`);
  }
  const samePrerequisites = state.baseCardContext.unmetCardPrerequisites.length === event.unmetCardPrerequisites.length
    && state.baseCardContext.unmetCardPrerequisites.every((id, index) => id === event.unmetCardPrerequisites[index]);
  if (state.lifecycle === event.lifecycle && samePrerequisites) return state;
  return {
    ...state,
    lifecycle: event.lifecycle,
    baseCardContext: {
      ...state.baseCardContext,
      unmetCardPrerequisites: [...event.unmetCardPrerequisites],
    },
  };
}

export function getBaseCardContext(state: State, summary: string): BaseCardContext<Lifecycle> & { done: boolean } {
  return {
    ...state.baseCardContext,
    lifecycle: toBaseCardLifecycle(state.lifecycle),
    summary,
    done: state.lifecycle === "complete" && state.baseCardContext.unmetCardPrerequisites.length === 0,
    stateMachine: { graph: stateGraph, currentState: state.lifecycle },
  };
}

export const stateMachine: BaseCardStateMachine<Lifecycle, State, Event> = {
  graph: stateGraph,
  initialState,
  reducer,
  canTransition,
  toBaseCardLifecycle,
};
