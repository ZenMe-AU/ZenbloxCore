/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { Lifecycle as BaseCardLifecycle, BaseCardContext, BaseCardStateGraph } from "../../components/baseCard/basecardlifecycle";

export const cardId = "lockdown" as const;
export const cardTitle = "Lock down environment";

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: Record<never, never>;
  }
}

export const azureLoginCardId = "azure_login_v2" satisfies BaseCardContext["cardId"];
export const subscriptionCardId = "azure_subscription_v2" satisfies BaseCardContext["cardId"];
export const githubLoginCardId = "github_login_v2" satisfies BaseCardContext["cardId"];
// Its environment holds the names of what to lock.
export const repoCardId = "repo_v2" satisfies BaseCardContext["cardId"];
// Creates the frontend and backend.
export const coreInfraCardId = "core_infra_v2" satisfies BaseCardContext["cardId"];
// Creates the network they are left reachable from.
export const pawDeployCardId = "paw_deploy_v2" satisfies BaseCardContext["cardId"];
// Creates the policies this card turns on.
export const conditionalAccessCardId = "conditional_access_v2" satisfies BaseCardContext["cardId"];

// Harder to finish after the lock; they hold nothing back.
export const FINISH_FIRST: readonly { id: AppContextCardId; reason: string }[] = [
  { id: "create_admin_users_v2", reason: "Create your admin accounts before you limit how they sign in." },
  { id: "access_pass_v2", reason: "Admin accounts without a passkey may not be able to sign in afterwards." },
  { id: "private_zeninstaller_v2", reason: "You can't deploy from outside the PAW once public access is off." },
];

export const initialCardContext = {
  cardId,
  title: cardTitle,
  // The other cards only hold back the items that need them.
  prerequisiteIds: [azureLoginCardId, repoCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

export type Lifecycle = "blocked" | "checking" | "open" | "lockdown" | "error";

// Blocking from anywhere isn't drawn.
export const stateGraph = {
  blocked: {
    label: "Blocked",
    baseCardLifecycle: "blocked",
    transitions: ["checking"],
  },
  // Reads the security settings and access.
  checking: {
    label: "Checking",
    baseCardLifecycle: "loading",
    transitions: ["open", "lockdown", "error"],
  },
  // Some protection is off; each item shows its own progress.
  open: {
    label: "Open",
    baseCardLifecycle: "ready",
    transitions: ["lockdown", "error"],
  },
  // Every protection is on; one turned off in Entra reopens it.
  lockdown: {
    label: "Locked down",
    baseCardLifecycle: "complete",
    transitions: ["open", "error"],
  },
  // An item, read or access check failed.
  error: {
    label: "Error",
    baseCardLifecycle: "error",
    transitions: ["open", "lockdown"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export function toBaseCardLifecycle(state: Lifecycle): BaseCardLifecycle {
  return stateGraph[state].baseCardLifecycle;
}

export function canLifecycleTransition(from: Lifecycle, to: Lifecycle): boolean {
  return to === "blocked" || stateGraph[from].transitions.some((lifecycle) => lifecycle === to);
}

export type State = {
  firstCheckDone: boolean; // The first check since blocked has finished.
  runs: Record<string, Run>; // By item key: running, or failed the last time.
};

export type Run = { id: string; error: string | null }; // Null while it runs.

export type Event =
  | { type: "first-check-finished" }
  | { type: "blocked" }
  | { type: "item-started"; itemKey: string; id: string }
  | { type: "item-finished"; itemKey: string; id: string; error: string | null };

export const initialState: State = { firstCheckDone: false, runs: {} };

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "first-check-finished":
      return state.firstCheckDone ? state : { ...state, firstCheckDone: true };
    case "blocked":
      // Another account or tenant starts over.
      return initialState;
    case "item-started":
      return { ...state, runs: { ...state.runs, [event.itemKey]: { id: event.id, error: null } } };
    case "item-finished": {
      // Started before the card was blocked.
      if (state.runs[event.itemKey]?.id !== event.id) return state;
      const { [event.itemKey]: finished, ...others } = state.runs;
      return { ...state, runs: event.error === null ? others : { ...others, [event.itemKey]: { ...finished, error: event.error } } };
    }
  }
}

export type StatusInput = {
  prerequisitesMet: boolean;
  blockedSummary: string;
  checking: boolean; // Entra, Azure, the access check or a card it looks at hasn't answered yet.
  accessFailed: boolean; // The access check couldn't run.
  accessGap: boolean; // The access check found something to fix.
  readError: boolean; // Reading the settings failed, other than for missing consent.
  done: number | null; // Items ticked; null until read.
  total: number;
  hasBreakGlass: boolean;
  runningItems: string[]; // Their labels.
  failedItems: string[]; // Their labels.
};

export type Status = { lifecycle: Lifecycle; summary: string; firstCheckDone: boolean };

export function deriveStatus(state: State, input: StatusInput): Status {
  // The reducer latches it; checking until then.
  const firstCheckDone = input.prerequisitesMet && (state.firstCheckDone || !input.checking);
  const lifecycle: Lifecycle = !input.prerequisitesMet ? "blocked"
    : !state.firstCheckDone ? "checking"
    // A read denied for a known access gap is a prerequisite, not an error.
    : !!input.failedItems.length || (input.readError && !input.accessGap) || input.accessFailed ? "error"
    : input.done !== null && input.done === input.total ? "lockdown"
    : "open";
  const summary = ({
    blocked: input.blockedSummary,
    checking: "Checking protections...",
    open: input.runningItems.length ? (input.runningItems.length > 1 ? `Working on ${input.runningItems.length} items` : input.runningItems[0])
      : input.done === null ? (input.accessGap ? "Needs access to read the settings" : "Checking protections...")
      : !input.hasBreakGlass ? "Needs a break-glass account first"
      : `${input.done} of ${input.total} done`,
    lockdown: "Locked down",
    error: input.failedItems.length ? `Failed: ${input.failedItems.join(", ")}`
      : input.accessFailed ? "Insufficient permissions to continue"
      : "Couldn't read the settings",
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
