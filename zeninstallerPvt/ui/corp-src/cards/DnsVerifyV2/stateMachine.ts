/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { Lifecycle as BaseCardLifecycle, BaseCardContext, BaseCardStateGraph } from "../../components/baseCard/basecardlifecycle";

function assertNever(x: never): never {
  throw new Error(`Unexpected event: ${JSON.stringify(x)}`);
}

export const cardId = "dns_verify_v2" as const;
export const cardTitle = "Verify DNS domain" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: Record<never, never>;
  }
}

export const azureLoginCardId = "azure_login_v2" satisfies BaseCardContext["cardId"];
// The GitHub environment the DNS domain is read from.
export const repoCardId = "repo_v2" satisfies BaseCardContext["cardId"];
export const subscriptionCardId = "azure_subscription_v2" satisfies BaseCardContext["cardId"];
// Sets up the DNS zone and the Entra custom domain this card verifies.
export const coreInfraCardId = "core_infra_v2" satisfies BaseCardContext["cardId"];
export const githubLoginCardId = "github_login_v2" satisfies BaseCardContext["cardId"];

export const initialCardContext = {
  cardId,
  title: cardTitle,
  prerequisiteIds: [azureLoginCardId, repoCardId, subscriptionCardId, coreInfraCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

// Verifies the domain the hosting card set up once the registrar points at its Azure DNS zone. Setting it as the tenant's
// primary domain is optional, so it doesn't change the lifecycle: complete shows it in its own row.
export type Lifecycle = "blocked" | "checking" | "unverified" | "verifying" | "complete" | "error";

// Losing a prerequisite blocks the card from anywhere; that move isn't drawn.
export const stateGraph = {
  blocked: {
    label: "Blocked",
    baseCardLifecycle: "blocked",
    transitions: ["checking"],
  },
  // The DNS domain is read from GitHub, then Graph is asked whether it is already verified.
  checking: {
    label: "Checking the domain",
    baseCardLifecycle: "loading",
    transitions: ["unverified", "complete", "error"], // error: this app has no Azure registration.
  },
  // The registrar's name servers have to point at the Azure DNS zone; a check that couldn't run still lets Verify try.
  unverified: {
    label: "Point the domain at Azure DNS",
    baseCardLifecycle: "ready",
    transitions: ["verifying"],
  },
  verifying: {
    label: "Verifying the domain",
    baseCardLifecycle: "action",
    transitions: ["complete", "unverified"], // unverified: DNS hasn't propagated yet, or the verify failed.
  },
  complete: {
    label: "Verified",
    baseCardLifecycle: "complete",
    transitions: [],
  },
  error: {
    label: "Unavailable",
    baseCardLifecycle: "error",
    transitions: [],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export function toBaseCardLifecycle(state: Lifecycle): BaseCardLifecycle {
  return stateGraph[state].baseCardLifecycle;
}

// Also the guard for the commands: Verify asks it for → "verifying".
export function canLifecycleTransition(from: Lifecycle, to: Lifecycle): boolean {
  return to === "blocked" || stateGraph[from].transitions.some((lifecycle) => lifecycle === to);
}

// ─── Card state ───────────────────────────────────────────────────────────────

// What only this card decides. Whether the domain is verified or primary is what Graph says, never stored here.
export type State = {
  firstCheckDone: boolean; // The first check since the card was last blocked has finished.
  verifying: boolean;
  verifyError: string | null; // Why the last verify failed.
  awaitingPropagation: boolean; // Graph answered the last verify, but the domain is still unverified.
  settingPrimary: boolean;
  primaryError: string | null; // Why the last primary change failed; the verification still stands.
};

export type Event =
  | { type: "first-check-finished" }
  | { type: "blocked" }
  | { type: "verify-started" }
  | { type: "verify-finished"; verified: boolean }
  | { type: "verify-failed"; error: string }
  | { type: "primary-started" }
  | { type: "primary-finished" }
  | { type: "primary-failed"; error: string };

export const initialState: State = {
  firstCheckDone: false, verifying: false, verifyError: null, awaitingPropagation: false, settingPrimary: false, primaryError: null,
};

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "first-check-finished":
      return state.firstCheckDone ? state : { ...state, firstCheckDone: true };
    case "blocked":
      // Another account or domain starts over.
      return state === initialState ? state : initialState;
    case "verify-started":
      return { ...state, verifying: true, verifyError: null, awaitingPropagation: false };
    case "verify-finished":
      return { ...state, verifying: false, awaitingPropagation: !event.verified };
    case "verify-failed":
      return { ...state, verifying: false, verifyError: event.error };
    case "primary-started":
      return { ...state, settingPrimary: true, primaryError: null };
    case "primary-finished":
      return { ...state, settingPrimary: false };
    case "primary-failed":
      return { ...state, settingPrimary: false, primaryError: event.error };
    default:
      return assertNever(event);
  }
}

// ─── Lifecycle and messages ───────────────────────────────────────────────────

// Where each action stands, each shown beside its own button.
export type VerifyState = "idle" | "verifying" | "awaitingPropagation" | "verified" | "failed";
export type PrimaryState = "blocked" | "optional" | "setting" | "primary" | "failed";

export type StatusInput = {
  prerequisitesMet: boolean;
  blockedSummary: string;
  configured: boolean; // This app has an Azure registration.
  checking: boolean; // The GitHub variables are loading, or Graph hasn't answered whether the domain is verified yet.
  verified: boolean;
  isPrimary: boolean;
  dnsName: string;
};

export type Status = {
  lifecycle: Lifecycle;
  summary: string;
  verifyState: VerifyState;
  primaryState: PrimaryState;
  firstCheckDone: boolean;
};

export function deriveStatus(state: State, input: StatusInput): Status {
  // Reported back to the reducer, which latches it; until then the card is checking, however fast Graph answers.
  const firstCheckDone = input.prerequisitesMet && (state.firstCheckDone || !input.checking);
  const lifecycle: Lifecycle = !input.prerequisitesMet ? "blocked"
    : !state.firstCheckDone ? "checking"
    : !input.configured ? "error"
    : input.verified ? "complete"
    : state.verifying ? "verifying"
    : "unverified";
  const verifyState: VerifyState = input.verified ? "verified" : state.verifying ? "verifying" : state.verifyError ? "failed"
    : state.awaitingPropagation ? "awaitingPropagation" : "idle";
  const primaryState: PrimaryState = input.isPrimary ? "primary" : state.settingPrimary ? "setting" : state.primaryError ? "failed"
    : input.verified ? "optional" : "blocked";
  const summary = ({
    blocked: input.blockedSummary,
    checking: "Checking whether this domain is already verified",
    unverified: verifyState === "awaitingPropagation" ? "Awaiting DNS propagation" : verifyState === "failed" ? "Domain verification failed" : "Verification required",
    verifying: "Verifying domain…",
    // Setting primary is optional and reports in its own row.
    complete: input.isPrimary ? "Verified · Primary domain" : `Verified · ${input.dnsName}`,
    error: "Unavailable",
  } satisfies Record<Lifecycle, string>)[lifecycle];
  return { lifecycle, summary, verifyState, primaryState, firstCheckDone };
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
