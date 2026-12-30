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
import type { CardStatus, SetupStep } from "../../types";

function assertNever(x: never): never {
  throw new Error(`Unhandled case: ${x}`);
}

export const cardId = "private_zeninstaller_v2" as const;
export const cardTitle = "Private ZenInstaller Deployment" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: Record<never, never>;
  }
}

export const azureLoginCardId = "azure_login_v2" satisfies BaseCardContext["cardId"];
export const repoCardId = "repo_v2" satisfies BaseCardContext["cardId"];
export const subscriptionCardId = "azure_subscription_v2" satisfies BaseCardContext["cardId"];
export const coreInfraCardId = "core_infra_v2" satisfies BaseCardContext["cardId"];
export const githubLoginCardId = "github_login_v2" satisfies BaseCardContext["cardId"];

export const initialCardContext = {
  cardId,
  title: cardTitle,
  prerequisiteIds: [azureLoginCardId, repoCardId, subscriptionCardId, coreInfraCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

// One card over two parts, the backend and the frontend; each builds and deploys on its own, and both can run at once.
export type Lifecycle = "blocked" | "checking" | "configure" | "ready" | "building" | "deploying" | "switch-site" | "complete" | "error";

// The card shows whichever part leads; only leaving blocked is guarded here.
export const stateGraph = {
  blocked: {
    label: "Blocked",
    baseCardLifecycle: "blocked",
    transitions: ["checking"],
  },
  // Both parts' latest builds, what is live and the Azure access are read.
  checking: {
    label: "Checking",
    baseCardLifecycle: "loading",
    transitions: ["configure", "ready", "switch-site", "complete", "error"],
  },
  // A part is missing a setting it builds with, even if what is live was built before it went missing.
  configure: {
    label: "Configure",
    baseCardLifecycle: "ready",
    transitions: ["ready", "switch-site", "complete"],
  },
  // A part has a build to make or deploy.
  ready: {
    label: "Ready",
    baseCardLifecycle: "ready",
    transitions: ["building", "deploying", "switch-site"],
  },
  building: {
    label: "Building",
    baseCardLifecycle: "action",
    transitions: ["deploying", "ready", "switch-site", "error"],
  },
  deploying: {
    label: "Deploying",
    baseCardLifecycle: "action",
    transitions: ["building", "switch-site", "complete", "error"],
  },
  // Both parts are deployed, but the current site is not the private installer.
  "switch-site": {
    label: "Switch to private ZenInstaller site",
    baseCardLifecycle: "ready",
    transitions: ["building", "deploying", "complete", "ready", "configure", "error"],
  },
  // Both parts run their latest build, and the user is on the private site.
  complete: {
    label: "Deployed",
    baseCardLifecycle: "complete",
    transitions: ["building", "deploying", "switch-site", "ready", "configure"],
  },
  // A part's build or deploy failed, or a read or the Azure access check couldn't run. Building or deploying again retries it.
  error: {
    label: "Error",
    baseCardLifecycle: "error",
    transitions: ["building", "deploying"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export function toBaseCardLifecycle(state: Lifecycle): BaseCardLifecycle {
  return stateGraph[state].baseCardLifecycle;
}

// ─── A part's state ───────────────────────────────────────────────────────────

// A failure as the part shows it: the detail in its body, the few words in its header.
export type PartError = { message: string; summary: string };

// Build configuration and commands are independent of what GitHub and Azure report.
export type PartState = {
  configured: boolean;
  building: boolean;
  deploying: boolean;
  buildError: PartError | null; // The build couldn't start, or its report didn't come in time.
  steps: SetupStep[];
  deployError: string | null;
};

export type PartEvent =
  | { type: "build-started"; correlationId: string }
  | { type: "build-finished"; correlationId: string; error?: PartError }
  | { type: "deploy-started"; correlationId: string; steps: SetupStep[] }
  | { type: "step-updated"; correlationId: string; stepId: string; status: SetupStep["status"]; detail?: string; progress?: number }
  | { type: "deploy-finished"; correlationId: string; error?: string } // A failed deploy marks the step it was on.
  | { type: "configuration-missing" }
  | { type: "configuration-set" };

export const initialPartState: PartState = { configured: false, building: false, deploying: false, buildError: null, steps: [], deployError: null };

// The Build and Deploy buttons ask this too, so a disabled button isn't the only guard.
export function canPartTransition(state: PartState, event: PartEvent["type"]): boolean {
  switch (event) {
    case "configuration-missing": return state.configured;
    case "configuration-set": return !state.configured;
    case "build-started": return state.configured && !state.building;
    case "build-finished": return state.building;
    case "deploy-started": return !state.deploying;
    case "step-updated":
    case "deploy-finished": return state.deploying;
    default: return assertNever(event);
  }
}

export function partReducer(state: PartState, event: PartEvent): PartState {
  if (!canPartTransition(state, event.type)) throw new Error(`${cardId}: a part cannot take ${event.type} in its current state`);
  switch (event.type) {
    case "configuration-missing": return { ...state, configured: false };
    case "configuration-set": return { ...state, configured: true };
    case "build-started":
      return { ...state, building: true, buildError: null };
    case "build-finished":
      return { ...state, building: false, buildError: event.error ?? null };
    case "deploy-started":
      return { ...state, deploying: true, steps: event.steps, deployError: null };
    case "step-updated":
      return {
        ...state,
        steps: state.steps.map((step) => (step.id === event.stepId ? { ...step, status: event.status, detail: event.detail, progress: event.progress } : step)),
      };
    case "deploy-finished": {
      const { error } = event;
      return {
        ...state,
        deploying: false,
        deployError: error ?? null,
        steps: error ? state.steps.map((step) => (step.status === "running" ? { ...step, status: "error" } : step)) : state.steps,
      };
    }
    default:
      return assertNever(event as never);
  }
}

// ─── Card state ───────────────────────────────────────────────────────────────

// The lifecycle is what GitHub, Azure and the parts' runs say; the hook syncs it here each render.
export type State = BaseCardState<Lifecycle> & {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & {
    unmetCardPrerequisites: AppContextCardId[];
  };
};

export type Event = { type: "sync"; lifecycle: Lifecycle; unmetCardPrerequisites: readonly AppContextCardId[] };

export const initialState: State = {
  lifecycle: "blocked",
  baseCardContext: {
    ...initialCardContext,
    unmetCardPrerequisites: [...initialCardContext.prerequisiteIds],
  },
};

export const sameIds = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length && left.every((id, index) => id === right[index]);

// The card's lifecycle follows its parts, so the one rule it keeps is not leaving blocked while a prerequisite is unmet.
export function canTransition(state: State, lifecycle: Lifecycle): boolean {
  return lifecycle === "blocked" || state.baseCardContext.unmetCardPrerequisites.length === 0;
}

export function reducer(state: State, event: Event): State {
  const baseCardContext = sameIds(state.baseCardContext.unmetCardPrerequisites, event.unmetCardPrerequisites)
    ? state.baseCardContext
    : { ...state.baseCardContext, unmetCardPrerequisites: [...event.unmetCardPrerequisites] };
  if (!canTransition({ ...state, baseCardContext }, event.lifecycle)) {
    throw new Error(`${cardId}: cannot move to ${event.lifecycle} with unmet prerequisites ${event.unmetCardPrerequisites.join(", ")}`);
  }
  if (state.lifecycle === event.lifecycle && baseCardContext === state.baseCardContext) return state;
  return { lifecycle: event.lifecycle, baseCardContext };
}

// ─── Lifecycle and messages ───────────────────────────────────────────────────

// A part as the card's header weighs it.
export type PartStatus = { status: CardStatus; summary: string; done: boolean; building: boolean; deploying: boolean; needsConfiguration: boolean };

export type StatusInput = {
  prerequisitesMet: boolean;
  blockedSummary: string;
  checking: boolean; // A build report, what is live, or the Azure access hasn't been read yet.
  onPrivateSite: boolean;
  hasSiteUrl: boolean;
  parts: readonly PartStatus[];
};

export type Status = { lifecycle: Lifecycle; summary: string };

// Checking only until the first reads since the card was blocked are in; a later reread keeps the card where it is.
export function deriveStatus(previous: Lifecycle, input: StatusInput): Status {
  const { parts } = input;
  const failed = parts.find((part) => part.status === "error");
  const unconfigured = parts.find((part) => part.needsConfiguration);
  const lifecycle: Lifecycle = !input.prerequisitesMet ? "blocked"
    : (previous === "blocked" || previous === "checking") && input.checking ? "checking"
    : parts.some((part) => part.deploying) ? "deploying"
    : parts.some((part) => part.building) ? "building"
    : failed ? "error"
    : unconfigured ? "configure"
    : parts.every((part) => part.done) ? input.onPrivateSite ? "complete" : "switch-site"
    : "ready";
  // The header speaks for the part the lifecycle names: one deploying or building, else a failed one, else one missing a setting, else the first not yet deployed.
  const pending = parts.find((part) => part.deploying) ?? parts.find((part) => part.building) ?? failed ?? unconfigured ?? parts.find((part) => !part.done);
  const summary = lifecycle === "blocked" ? input.blockedSummary
    : lifecycle === "checking" ? "Checking build and deployment"
    : lifecycle === "switch-site" ? input.hasSiteUrl ? "Switch to private ZenInstaller site to continue" : "Private site URL unavailable"
    : pending?.summary ?? "Deployed";
  return { lifecycle, summary };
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
