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
import { AWS_SSO_V2_TITLE } from "./config";

export const cardId = "aws_sso_v2" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: Record<never, never>;
  }
}

export const azureLoginCardId = "azure_login_v2" satisfies BaseCardContext["cardId"];
export const repoCardId = "repo_v2" satisfies BaseCardContext["cardId"];
export const createAdminUsersCardId = "create_admin_users_v2" satisfies BaseCardContext["cardId"];

export const initialCardContext = {
  cardId,
  title: AWS_SSO_V2_TITLE,
  prerequisiteIds: [azureLoginCardId, repoCardId, createAdminUsersCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

export type Lifecycle =
  | "blocked"
  | "loading"
  | "configure"
  | "needs-consent"
  | "needs-group"
  | "running"
  | "complete"
  | "error";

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
    label: "Waiting for Azure login 2, Repository & environment 2 and Create admin users 2",
    baseCardLifecycle: "blocked",
    transitions: ["loading", "configure", "needs-consent", "needs-group", "complete", "error"],
  },
  loading: {
    label: "Checking AWS SSO prerequisites",
    baseCardLifecycle: "loading",
    transitions: ["blocked", "configure", "needs-consent", "needs-group", "complete", "error"],
  },
  configure: {
    label: "Configure the AWS sign-in app",
    baseCardLifecycle: "ready",
    transitions: ["blocked", "loading", "needs-consent", "needs-group", "running", "complete", "error"],
  },
  "needs-consent": {
    label: "Microsoft Graph consent is required",
    baseCardLifecycle: "action",
    transitions: ["blocked", "loading", "configure", "needs-group", "complete", "error"],
  },
  "needs-group": {
    label: "The AWS admin group is required",
    baseCardLifecycle: "action",
    transitions: ["blocked", "loading", "configure", "needs-consent", "complete", "error"],
  },
  running: {
    label: "Configuring AWS sign-in",
    baseCardLifecycle: "action",
    transitions: ["blocked", "configure", "complete", "error"],
  },
  complete: {
    label: "AWS sign-in app is configured",
    baseCardLifecycle: "complete",
    transitions: ["blocked", "loading", "configure", "needs-consent", "needs-group", "running", "error"],
  },
  error: {
    label: "AWS sign-in configuration failed",
    baseCardLifecycle: "error",
    transitions: ["blocked", "loading", "configure", "needs-consent", "needs-group", "running", "complete"],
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
  running,
  error,
  precheck,
  done,
}: {
  unmet: readonly AppContextCardId[];
  loading: boolean;
  running: boolean;
  error: string | null;
  precheck: "checking" | "needs-consent" | "needs-group" | "ready";
  done: boolean;
}): Lifecycle {
  if (unmet.length > 0) return "blocked";
  if (running) return "running";
  if (loading) return "loading";
  if (error) return "error";
  if (done) return "complete";
  if (precheck === "needs-consent") return "needs-consent";
  if (precheck === "needs-group") return "needs-group";
  return "configure";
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
