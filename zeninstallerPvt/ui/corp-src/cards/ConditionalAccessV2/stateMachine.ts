/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { Lifecycle as BaseCardLifecycle, BaseCardContext, BaseCardStateGraph } from "../../components/baseCard/basecardlifecycle";
import { POLICY_KEYS } from "./config";
import { needsWrite, type PolicyStatus } from "./logic";

export const cardId = "conditional_access_v2" as const;
export const cardTitle = "Conditional Access policies";

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: {
      conditionalAccessPolicies?: readonly Readonly<{ key: string; id: string; name: string }>[]; // The created ones.
      allowedAdminDevices?: number; // Devices the PAW block lets through.
    };
  }
}

export const azureLoginCardId = "azure_login_v2" satisfies BaseCardContext["cardId"];
export const repoCardId = "repo_v2" satisfies BaseCardContext["cardId"];
// The shared access check needs a subscription.
export const subscriptionCardId = "azure_subscription_v2" satisfies BaseCardContext["cardId"];
// Its token reads the host pool's name.
export const githubLoginCardId = "github_login_v2" satisfies BaseCardContext["cardId"];

export const initialCardContext = {
  cardId,
  title: cardTitle,
  prerequisiteIds: [azureLoginCardId, repoCardId, subscriptionCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

// Complete once every policy matches; On isn't required.
export type Lifecycle = "blocked" | "loading" | "ready" | "action" | "complete" | "error";

// Blocking from anywhere isn't drawn.
export const stateGraph = {
  blocked: {
    label: "Blocked",
    baseCardLifecycle: "blocked",
    transitions: ["loading"],
  },
  // Reads the groups, devices, policies and access.
  loading: {
    label: "Checking",
    baseCardLifecycle: "loading",
    transitions: ["ready", "complete", "error"],
  },
  // A policy is missing or differs.
  ready: {
    label: "Ready",
    baseCardLifecycle: "ready",
    transitions: ["action", "complete", "error"],
  },
  // The next read decides ready or complete.
  action: {
    label: "Writing policies",
    baseCardLifecycle: "action",
    transitions: ["ready", "complete", "error"],
  },
  // A new pick or drift reopens it; action sends only the sign-in logs.
  complete: {
    label: "Complete",
    baseCardLifecycle: "complete",
    transitions: ["ready", "action", "error"],
  },
  // A task, read or access check failed.
  error: {
    label: "Error",
    baseCardLifecycle: "error",
    transitions: ["ready", "action", "complete"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export function toBaseCardLifecycle(state: Lifecycle): BaseCardLifecycle {
  return stateGraph[state].baseCardLifecycle;
}

// Also guards the run command.
export function canLifecycleTransition(from: Lifecycle, to: Lifecycle): boolean {
  return to === "blocked" || stateGraph[from].transitions.some((lifecycle) => lifecycle === to);
}

// What only this card decides.
export type State = {
  firstCheckDone: boolean; // The first check since blocked has finished.
};

export type Event = { type: "first-check-finished" } | { type: "blocked" };

export const initialState: State = { firstCheckDone: false };

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "first-check-finished":
      return state.firstCheckDone ? state : { ...state, firstCheckDone: true };
    case "blocked":
      // Another account or tenant starts over.
      return initialState;
  }
}

export type StatusInput = {
  prerequisitesMet: boolean;
  blockedSummary: string;
  checking: boolean; // Entra or the access check hasn't answered yet.
  accessFailed: boolean; // The access check couldn't run.
  accessGap: boolean; // The access check found something to fix.
  readError: string | null; // Reading Entra failed, other than for missing consent.
  problem: string | null; // A group is missing.
  statuses: PolicyStatus[] | null; // Null until read, or with a problem.
  running: boolean;
  runningTask: string | null; // Its label.
  failedTask: string | null; // Its label.
};

export type Status = {
  lifecycle: Lifecycle;
  summary: string;
  firstCheckDone: boolean;
};

const count = (amount: number) => `${amount} ${amount === 1 ? "policy" : "policies"}`;

export function deriveStatus(state: State, input: StatusInput): Status {
  // The reducer latches it; loading until then.
  const firstCheckDone = input.prerequisitesMet && (state.firstCheckDone || !input.checking);
  const missing = input.statuses?.filter((status) => !status.policy).length ?? 0;
  const toWrite = input.statuses?.filter(needsWrite).length ?? 0;
  const notOn = input.statuses?.filter((status) => status.policy?.state !== "enabled").length ?? 0;
  const lifecycle: Lifecycle = !input.prerequisitesMet ? "blocked"
    : !state.firstCheckDone ? "loading"
    : input.running ? "action"
    // A read denied for a known access gap is a prerequisite, not an error.
    : !!input.failedTask || (!!input.readError && !input.accessGap) || input.accessFailed ? "error"
    : !!input.statuses && toWrite === 0 ? "complete"
    : "ready";
  const summary = ({
    blocked: input.blockedSummary,
    loading: "Checking policies...",
    ready: input.problem ? "Can't create the policies yet"
      : !input.statuses ? (input.accessGap ? "Needs access to read policies" : "Checking policies...")
      : missing ? `${missing} of ${POLICY_KEYS.length} policies to create`
      : `${count(toWrite)} to update`,
    action: input.runningTask ?? "Writing policies",
    complete: notOn ? `In Entra, ${count(notOn)} not turned on` : "Policies are on",
    error: input.failedTask ? `Failed: ${input.failedTask}`
      : input.accessFailed ? "Insufficient permissions to continue"
      : "Couldn't read policies",
  } satisfies Record<Lifecycle, string>)[lifecycle];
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
