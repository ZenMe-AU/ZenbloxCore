/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { Lifecycle as BaseCardLifecycle, BaseCardContext, BaseCardStateGraph } from "../../components/basecardlifecycle";
import type { CardStatus, SetupStep } from "../../types";

export const cardId = "private_zeninstaller_v2" as const;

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
  title: "GA Private Zeninstaller 2",
  prerequisiteIds: [azureLoginCardId, repoCardId, subscriptionCardId, coreInfraCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

// One card over two parts, the backend and the frontend; each builds and deploys on its own, and both can run at once.
export type Lifecycle = "blocked" | "checking" | "configure" | "ready" | "building" | "deploying" | "complete" | "error";

// Losing a prerequisite blocks the card from anywhere; that move isn't drawn.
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
  // A part not yet on its latest build is missing a setting it builds with; the other part can still build or deploy.
  configure: {
    label: "Configure",
    baseCardLifecycle: "ready",
    transitions: ["ready", "building", "deploying", "error"],
  },
  // A part has a build to make or deploy.
  ready: {
    label: "Ready",
    baseCardLifecycle: "ready",
    transitions: ["configure", "building", "deploying", "complete", "error"],
  },
  // While one part builds, the other can deploy; deploying is shown first.
  building: {
    label: "Building",
    baseCardLifecycle: "action",
    transitions: ["configure", "ready", "deploying", "complete", "error"],
  },
  deploying: {
    label: "Deploying",
    baseCardLifecycle: "action",
    transitions: ["configure", "ready", "building", "complete", "error"],
  },
  // Both parts run their latest build. A new build makes it ready again.
  complete: {
    label: "Deployed",
    baseCardLifecycle: "complete",
    transitions: ["configure", "ready", "building", "deploying", "error"],
  },
  // A part's build or deploy failed, or a read or the Azure access check couldn't run. Either part can still build or deploy.
  error: {
    label: "Error",
    baseCardLifecycle: "error",
    transitions: ["configure", "ready", "building", "deploying", "complete"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export function toBaseCardLifecycle(state: Lifecycle): BaseCardLifecycle {
  return stateGraph[state].baseCardLifecycle;
}

export function canLifecycleTransition(from: Lifecycle, to: Lifecycle): boolean {
  return to === "blocked" || stateGraph[from].transitions.some((lifecycle) => lifecycle === to);
}

// ─── A part's state ───────────────────────────────────────────────────────────

// A failure as the part shows it: the detail in its body, the few words in its header.
export type PartError = { message: string; summary: string };

// What only the card decides for one part. Its builds and what is live are what GitHub and Azure say, never stored here.
export type PartState = {
  building: boolean;
  buildError: PartError | null; // The build couldn't start, or its report didn't come in time.
  deploying: boolean;
  steps: SetupStep[];
  deployError: string | null;
};

export type PartEvent =
  | { type: "build-started" }
  | { type: "build-finished"; error?: PartError }
  | { type: "deploy-started"; steps: SetupStep[] }
  | { type: "step-updated"; stepId: string; status: SetupStep["status"]; detail?: string; progress?: number }
  | { type: "deploy-finished"; error?: string }; // A failed deploy marks the step it was on.

export const initialPartState: PartState = { building: false, buildError: null, deploying: false, steps: [], deployError: null };

export function partReducer(state: PartState, event: PartEvent): PartState {
  switch (event.type) {
    case "build-started":
      return { ...state, building: true, buildError: null, deployError: null };
    case "build-finished":
      return { ...state, building: false, buildError: event.error ?? null };
    case "deploy-started":
      return { ...state, deploying: true, steps: event.steps, deployError: null, buildError: null };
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
        steps: error ? state.steps.map((step) => (step.status === "running" ? { ...step, status: "error", detail: error } : step)) : state.steps,
      };
    }
  }
}

// ─── Card state ───────────────────────────────────────────────────────────────

export type State = { firstCheckDone: boolean }; // The first check since the card was last blocked has finished.

export type Event = { type: "first-check-finished" } | { type: "blocked" };

export const initialState: State = { firstCheckDone: false };

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "first-check-finished":
      return state.firstCheckDone ? state : { firstCheckDone: true };
    case "blocked":
      return state.firstCheckDone ? initialState : state;
  }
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

export type Status = { lifecycle: Lifecycle; summary: string; firstCheckDone: boolean };

export function deriveStatus(state: State, input: StatusInput): Status {
  // Reported back to the reducer, which latches it; until then the card is checking.
  const firstCheckDone = input.prerequisitesMet && (state.firstCheckDone || !input.checking);
  const { parts } = input;
  const failed = parts.find((part) => part.status === "error");
  const unconfigured = parts.find((part) => part.needsConfiguration && !part.done);
  const lifecycle: Lifecycle = !input.prerequisitesMet ? "blocked"
    : !state.firstCheckDone ? "checking"
    : parts.some((part) => part.deploying) ? "deploying"
    : parts.some((part) => part.building) ? "building"
    : failed ? "error"
    : parts.every((part) => part.done) ? "complete"
    : unconfigured ? "configure"
    : "ready";
  // The header speaks for the part the lifecycle names: one deploying or building, else a failed one, else one missing a setting, else the first not yet deployed.
  const pending = parts.find((part) => part.deploying) ?? parts.find((part) => part.building) ?? failed ?? unconfigured ?? parts.find((part) => !part.done);
  const summary = lifecycle === "blocked" ? input.blockedSummary
    : lifecycle === "checking" ? "Checking build and deployment"
    : pending?.summary ?? "Deployed";
  return { lifecycle, summary, firstCheckDone };
}

export function getBaseCardContext({ lifecycle, summary }: Status, unmetCardPrerequisites: readonly AppContextCardId[]): BaseCardContext<Lifecycle> {
  return {
    ...initialCardContext,
    unmetCardPrerequisites,
    summary,
    lifecycle: toBaseCardLifecycle(lifecycle),
    stateMachine: { graph: stateGraph, currentState: lifecycle },
  };
}
