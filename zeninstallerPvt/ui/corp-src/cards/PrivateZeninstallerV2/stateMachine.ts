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
} from "../../components/basecardlifecycle";
import type { CardStatus, SetupStep } from "../../types";

function assertNever(x: never): never {
  throw new Error(`Unhandled case: ${x}`);
}

export const cardId = "private_zeninstaller_v2" as const;
export const cardTitle = "Private Zeninstaller GA" as const;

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
export type Lifecycle = "blocked" | "checking" | "configure" | "ready" | "building" | "deploying" | "complete" | "error";

// The path one part takes. The card shows whichever part leads, so with both running it can jump between any of these after checking;
// those moves aren't drawn, and only leaving blocked is guarded. The parts' own commands are guarded by partGraph.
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
    transitions: ["configure", "ready", "complete", "error"],
  },
  // A part is missing a setting it builds with, even if what is live was built before it went missing.
  configure: {
    label: "Configure",
    baseCardLifecycle: "ready",
    transitions: ["ready", "complete"],
  },
  // A part has a build to make or deploy.
  ready: {
    label: "Ready",
    baseCardLifecycle: "ready",
    transitions: ["building", "deploying"],
  },
  building: {
    label: "Building",
    baseCardLifecycle: "action",
    transitions: ["ready", "error"],
  },
  deploying: {
    label: "Deploying",
    baseCardLifecycle: "action",
    transitions: ["complete", "error"],
  },
  // Both parts run their latest build. A new build makes it ready again.
  complete: {
    label: "Deployed",
    baseCardLifecycle: "complete",
    transitions: ["building", "ready", "configure"],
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

// What the card is running on one part. A part starts in configure and leaves it once its build settings are set;
// the backend has none, so it passes straight through. Its builds and what is live are what GitHub and Azure say, never stored or guarded here.
export type PartLifecycle = "configure" | "idle" | "building" | "deploying";

// What only the card decides for one part.
export type PartState = {
  lifecycle: PartLifecycle;
  buildError: PartError | null; // The build couldn't start, or its report didn't come in time.
  steps: SetupStep[];
  deployError: string | null;
};

export type PartEvent =
  | { type: "build-started" }
  | { type: "build-finished"; error?: PartError }
  | { type: "deploy-started"; steps: SetupStep[] }
  | { type: "step-updated"; stepId: string; status: SetupStep["status"]; detail?: string; progress?: number }
  | { type: "deploy-finished"; error?: string } // A failed deploy marks the step it was on.
  | { type: "configuration-missing" }
  | { type: "configuration-set" };

export const initialPartState: PartState = { lifecycle: "configure", buildError: null, steps: [], deployError: null };

// A part runs one command at a time: build or deploy starts only when idle, and a command's progress and end come only while it runs.
// A missing setting holds the part in configure; one that goes missing mid-run takes effect once the run ends.
export const partGraph = {
  "configuration-missing": { from: "idle", to: "configure" },
  "configuration-set": { from: "configure", to: "idle" },
  "build-started": { from: "idle", to: "building" },
  "build-finished": { from: "building", to: "idle" },
  "deploy-started": { from: "idle", to: "deploying" },
  "step-updated": { from: "deploying", to: "deploying" },
  "deploy-finished": { from: "deploying", to: "idle" },
} as const satisfies Record<PartEvent["type"], { from: PartLifecycle; to: PartLifecycle }>;

// The Build and Deploy buttons ask this too, so a disabled button isn't the only guard.
export function canPartTransition(state: PartState, event: PartEvent["type"]): boolean {
  return state.lifecycle === partGraph[event].from;
}

export function partReducer(state: PartState, event: PartEvent): PartState {
  if (!canPartTransition(state, event.type)) throw new Error(`${cardId}: a part cannot take ${event.type} while ${state.lifecycle}`);
  const lifecycle = partGraph[event.type].to;
  switch (event.type) {
    case "configuration-missing":
    case "configuration-set":
      return { ...state, lifecycle };
    case "build-started":
      return { ...state, lifecycle, buildError: null, deployError: null };
    case "build-finished":
      return { ...state, lifecycle, buildError: event.error ?? null };
    case "deploy-started":
      return { ...state, lifecycle, steps: event.steps, deployError: null, buildError: null };
    case "step-updated":
      return {
        ...state,
        steps: state.steps.map((step) => (step.id === event.stepId ? { ...step, status: event.status, detail: event.detail, progress: event.progress } : step)),
      };
    case "deploy-finished": {
      const { error } = event;
      return {
        ...state,
        lifecycle,
        deployError: error ?? null,
        steps: error ? state.steps.map((step) => (step.status === "running" ? { ...step, status: "error", detail: error } : step)) : state.steps,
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
    : parts.every((part) => part.done) ? "complete"
    : "ready";
  // The header speaks for the part the lifecycle names: one deploying or building, else a failed one, else one missing a setting, else the first not yet deployed.
  const pending = parts.find((part) => part.deploying) ?? parts.find((part) => part.building) ?? failed ?? unconfigured ?? parts.find((part) => !part.done);
  const summary = lifecycle === "blocked" ? input.blockedSummary
    : lifecycle === "checking" ? "Checking build and deployment"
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
