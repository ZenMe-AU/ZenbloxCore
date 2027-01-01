/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { Lifecycle as BaseCardLifecycle, BaseCardContext, BaseCardStateGraph } from "../../components/baseCard/basecardlifecycle";
import type { SetupStep } from "../../types";
import { ADMIN_GROUPS } from "./config";
import { waitingReducer, type CreatedAdmin, type WaitingAdmin } from "./logic";

function assertNever(x: never): never {
  throw new Error(`Unexpected event: ${JSON.stringify(x)}`);
}

export const cardId = "create_admin_users_v2" as const;
export const cardTitle = "Create admin users" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: Record<never, never>;
  }
}

export const azureLoginCardId = "azure_login_v2" satisfies BaseCardContext["cardId"];
export const subscriptionCardId = "azure_subscription_v2" satisfies BaseCardContext["cardId"];
// Not prerequisites: once GitHub holds the corp domain (DNS) and Entra lists it as verified, new accounts use it.
export const repoCardId = "repo_v2" satisfies BaseCardContext["cardId"];
export const githubLoginCardId = "github_login_v2" satisfies BaseCardContext["cardId"];

export const initialCardContext = {
  cardId,
  title: cardTitle,
  prerequisiteIds: [azureLoginCardId, subscriptionCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

// Complete once every admin group is in Entra and no user account is waiting to be added; a new one makes it ready again.
export type Lifecycle = "blocked" | "checking" | "ready" | "running" | "complete" | "error";

// Losing a prerequisite blocks the card from anywhere; that move isn't drawn.
export const stateGraph = {
  blocked: {
    label: "Blocked",
    baseCardLifecycle: "blocked",
    transitions: ["checking"],
  },
  // The groups, the admins already in Entra, the licence and the Azure access are read.
  checking: {
    label: "Checking",
    baseCardLifecycle: "loading",
    transitions: ["ready", "complete", "error"],
  },
  // Some groups are missing, or a user account was started. A read after a run can find nothing left (complete), or fail (error).
  ready: {
    label: "Ready to create",
    baseCardLifecycle: "ready",
    transitions: ["running", "complete", "error"],
  },
  // The groups Entra lists next decide ready or complete.
  running: {
    label: "Creating",
    baseCardLifecycle: "action",
    transitions: ["ready", "complete", "error"],
  },
  // Every group is in Entra and nothing is left to add. Starting a user account, or a read that finds a group gone, makes it ready.
  complete: {
    label: "Complete",
    baseCardLifecycle: "complete",
    transitions: ["running", "ready", "error"],
  },
  // A step failed, a read failed, the Azure access check failed, or this app has no Azure registration.
  // Start over or a read that succeeds leaves it; it never runs from here.
  error: {
    label: "Error",
    baseCardLifecycle: "error",
    transitions: ["ready", "complete"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export function toBaseCardLifecycle(state: Lifecycle): BaseCardLifecycle {
  return stateGraph[state].baseCardLifecycle;
}

// Also the guard for the run command: the button and the hook's run both ask it for → "running".
export function canLifecycleTransition(from: Lifecycle, to: Lifecycle): boolean {
  return to === "blocked" || stateGraph[from].transitions.some((lifecycle) => lifecycle === to);
}

// ─── Card state ───────────────────────────────────────────────────────────────

// What only this card decides. The groups and admins are what Entra says, never stored here; the rows are the user's input.
export type State = {
  firstCheckDone: boolean; // The first check since the card was last blocked has finished.
  running: boolean;
  steps: SetupStep[];
  runNeedsConsent: boolean; // A step failed for missing consent.
  created: WaitingAdmin[]; // Every admin the runs finished; the hook hides the ones Entra lists.
};

export type Event =
  | { type: "first-check-finished" }
  | { type: "blocked" }
  | { type: "run-started"; steps: SetupStep[] }
  | { type: "step-updated"; stepId: string; status: SetupStep["status"]; detail?: string }
  | { type: "consent-needed" }
  | { type: "run-finished"; created: CreatedAdmin[] }
  | { type: "entra-timed-out" } // The last read after a run still doesn't list some created admins.
  | { type: "reset" };

export const initialState: State = { firstCheckDone: false, running: false, steps: [], runNeedsConsent: false, created: [] };

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "first-check-finished":
      return state.firstCheckDone ? state : { ...state, firstCheckDone: true };
    case "blocked":
      // Another account or subscription starts over.
      return state === initialState ? state : initialState;
    case "run-started":
      return { ...state, running: true, steps: event.steps, runNeedsConsent: false };
    case "step-updated":
      return { ...state, steps: state.steps.map((step) => (step.id === event.stepId ? { ...step, status: event.status, detail: event.detail } : step)) };
    case "consent-needed":
      return state.runNeedsConsent ? state : { ...state, runNeedsConsent: true };
    case "run-finished":
      return { ...state, running: false, created: waitingReducer(state.created, { type: "created", admins: event.created }) };
    case "entra-timed-out":
      return { ...state, created: waitingReducer(state.created, { type: "timedOut" }) };
    case "reset":
      return { ...state, steps: [], runNeedsConsent: false };
    default:
      return assertNever(event);
  }
}

// ─── Lifecycle and messages ───────────────────────────────────────────────────

export type StatusInput = {
  prerequisitesMet: boolean;
  blockedSummary: string;
  configured: boolean; // This app has an Azure registration.
  checking: boolean; // Entra or the Azure access check hasn't answered yet.
  accessFailed: boolean; // The Azure access check couldn't run, or Azure denied a call.
  accessGap: boolean; // The access check found something to fix.
  readError: string | null; // Reading the groups or admins failed, other than for missing consent.
  missingGroups: string[] | null; // Null until Entra was read.
  stateRoleMissing: boolean; // PrivilegedAccounts lacks its role on the Terraform state.
  adminsToAdd: number; // The user accounts something was typed in.
};

export type Status = {
  lifecycle: Lifecycle;
  summary: string;
  firstCheckDone: boolean;
};

export function deriveStatus(state: State, input: StatusInput): Status {
  // Reported back to the reducer, which latches it; until then the card is checking, however fast Entra answers.
  const firstCheckDone = input.prerequisitesMet && (state.firstCheckDone || !input.checking);
  const failedStep = state.steps.find((step) => step.status === "error");
  const done = !!input.missingGroups && input.missingGroups.length === 0 && !input.stateRoleMissing && input.adminsToAdd === 0;
  const lifecycle: Lifecycle = !input.prerequisitesMet ? "blocked"
    : !state.firstCheckDone ? "checking"
    : state.running ? "running"
    // A read denied for a known access gap is a prerequisite, not an error.
    : !input.configured || !!failedStep || (!!input.readError && !input.accessGap) || input.accessFailed ? "error"
    : done ? "complete"
    : "ready";
  const summary = ({
    blocked: input.blockedSummary,
    checking: "Checking groups...",
    ready: !input.missingGroups ? (input.accessGap ? "Can't create the groups yet" : "Checking groups...")
      : input.missingGroups.length ? `${input.missingGroups.length} of ${ADMIN_GROUPS.length} groups missing`
      : input.stateRoleMissing ? "PrivilegedAccounts is missing a role"
      : `${input.adminsToAdd} user account${input.adminsToAdd === 1 ? "" : "s"} to add`,
    running: state.steps.find((step) => step.status === "running")?.label ?? "Creating groups and admin accounts",
    complete: "Admin groups are in Entra",
    error: !input.configured ? "Unavailable"
      : failedStep ? `Failed: ${failedStep.label}`
      : input.accessFailed ? "Insufficient permissions to continue"
      : "Couldn't read Entra",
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
