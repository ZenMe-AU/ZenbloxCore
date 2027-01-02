/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type {
  Lifecycle as BaseCardLifecycle,
  BaseCardContext,
  BaseCardStateGraph,
} from "../../components/baseCard/basecardlifecycle";

function assertNever(x: never): never {
  throw new Error(`Unexpected event: ${JSON.stringify(x)}`);
}

export const cardId = "core_infra_v2" as const;
export const cardTitle = "Private Zeninstaller Environment" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: {
      corpName: string | null;
      dnsName: string | null;
      location: string | null;
      siteBaseUrl?: string;
      siteStorageAccount?: string;
      apiUrl?: string;
    };
  }
}

export const azureLoginCardId = "azure_login_v2" satisfies BaseCardContext["cardId"];
export const repoCardId = "repo_v2" satisfies BaseCardContext["cardId"];
export const subscriptionCardId = "azure_subscription_v2" satisfies BaseCardContext["cardId"];
export const appRegistrationCardId = "azure_app_registration_v2" satisfies BaseCardContext["cardId"];
export const githubLoginCardId = "github_login_v2" satisfies BaseCardContext["cardId"];

export const initialCardContext = {
  cardId,
  title: cardTitle,
  prerequisiteIds: [azureLoginCardId, repoCardId, subscriptionCardId, appRegistrationCardId],
} satisfies Omit<BaseCardContext, "lifecycle">;

// The card's steps in order: check the prerequisites and grant any access they found missing; configure the GitHub
// settings the names are built from and the resource names and region; ready to create; create the resources; done.
// When GitHub already holds a setup's results, its resources and roles are verified instead: complete, or ready to re-run.
export type Lifecycle = "checking" | "blocked" | "configure" | "permissions" | "ready" | "running" | "verifying" | "complete" | "error";

// The graph draws the main line, the few ways back and the main causes of error. canLifecycleTransition adds
// the moves that apply everywhere, which aren't drawn:
// - losing a prerequisite blocks the card;
// - a step that is already satisfied is skipped: the card moves ahead along the main line, but never into running,
//   which only a click starts;
// - a check that couldn't run sends the card to error, and once it is fixed the card goes back to its step.
// A prerequisite card that changes its data (e.g. another subscription) leaves complete first, so the card comes back
// through blocked and checking.
export const stateGraph = {
  // A prerequisite card isn't complete.
  blocked: {
    label: "Blocked",
    baseCardLifecycle: "blocked",
    transitions: ["checking"],
  },
  // The first look once the prerequisites are complete, which has to pass before any other step: Azure access and
  // the GitHub variables. Where it goes depends on what it found.
  checking: {
    label: "Checking prerequisites",
    baseCardLifecycle: "loading",
    // configure: nothing missing to grant, the most common way on. running: a run was still going while the card was blocked.
    transitions: ["permissions", "configure", "verifying", "running", "error"],
  },
  // What the first check found missing: a role, a resource provider or a consent. Registering, consenting or a Recheck
  // moves on. New names can need more access later, which comes back here from configure.
  permissions: {
    label: "Grant the missing access",
    baseCardLifecycle: "ready",
    transitions: ["configure"],
  },
  // What the run is built from isn't settled: the company code or domain isn't saved to GitHub, or a resource name
  // or the region is being edited or checked, Azure would reject a name, or the access check is running for them.
  // Every later step comes back here when a GitHub setting is removed or changed, or a name or region is changed.
  configure: {
    label: "Configure the setup",
    baseCardLifecycle: "ready",
    transitions: ["ready", "permissions", "verifying"], // permissions: new names need more access; verifying: a setting made a saved setup whole again.
  },
  // Everything is in place: create, or re-run a saved setup that lost some of its resources.
  ready: {
    label: "Ready to create",
    baseCardLifecycle: "ready",
    transitions: ["running", "configure", "permissions", "verifying"], // verifying: Start over looks a saved setup up again.
  },
  running: {
    label: "Creating resources",
    baseCardLifecycle: "action",
    transitions: ["complete", "error"], // Successful updates complete even when their read-only checks need manual verification.
  },
  // GitHub already holds a setup's results: Azure is asked for its resources, and once they are all there, for the roles
  // it granted. All there is complete; anything missing is ready to re-run. A run never comes here.
  // Start over, or a setting that makes the saved setup whole again, verifies it again.
  verifying: {
    label: "Verifying",
    baseCardLifecycle: "ready",
    transitions: ["complete", "ready", "error"],
  },
  // Re-running is allowed. Start over looks the resources up again (verifying); a removed setting, or another domain
  // in GitHub checked again, goes back to configure.
  complete: {
    label: "Complete",
    baseCardLifecycle: "complete",
    transitions: ["running", "verifying", "ready", "configure", "permissions"],
  },
  // A task failed or waits on the user, an access or role check couldn't run, the results couldn't be saved to GitHub,
  // or this app has no Azure registration. Running again continues the same run; Start over or a Recheck moves on;
  // saving the results by hand completes it.
  error: {
    label: "Error",
    baseCardLifecycle: "error",
    transitions: ["running", "ready"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

export function toBaseCardLifecycle(state: Lifecycle): BaseCardLifecycle {
  return stateGraph[state].baseCardLifecycle;
}

// Also the guard for the run command: the button and the hook's run both ask it for → "running".
export function canLifecycleTransition(from: Lifecycle, to: Lifecycle): boolean {
  if (stateGraph[from].transitions.some((lifecycle) => lifecycle === to) || to === "blocked") return true;
  if (from === "blocked") return false; // Back from blocked, the first checks come first.
  const skipsAhead = mainLine.indexOf(to) > mainLine.indexOf(from) && mainLine.includes(from) && to !== "running";
  const returnsFromError = from === "error" && to !== "checking";
  return to === "error" || skipsAhead || returnsFromError;
}

// The order skipping ahead follows. verifying sits right after checking: a saved setup that isn't whole goes on to
// whichever step it needs.
const mainLine: readonly Lifecycle[] = ["blocked", "checking", "verifying", "permissions", "configure", "ready", "running", "complete"];

// ─── Card state ───────────────────────────────────────────────────────────────

// What only this card decides. The lifecycle isn't stored: it is derived from this and from what the queries and the run report.
export type State = {
  firstCheckDone: boolean; // The first checks since the card was last blocked have finished.
  runLocation: string | null; // Kept until Start over.
  editingName: string | null; // The resource row whose name is open for editing: a draft until confirmed or undone.
  autoSaveFailed: boolean; // The last run's results couldn't be saved to GitHub on their own.
};

export type Event =
  | { type: "first-check-finished" }
  | { type: "blocked" }
  | { type: "name-editing-changed"; rowKey: string | null }
  | { type: "run-started"; location: string }
  | { type: "run-reset" }
  | { type: "auto-save-failed" };

export const initialState: State = { firstCheckDone: false, runLocation: null, editingName: null, autoSaveFailed: false };

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "first-check-finished":
      return state.firstCheckDone ? state : { ...state, firstCheckDone: true };
    case "blocked":
      return state.firstCheckDone ? { ...state, firstCheckDone: false } : state;
    case "name-editing-changed":
      return state.editingName === event.rowKey ? state : { ...state, editingName: event.rowKey };
    case "run-started":
      return { ...state, runLocation: event.location, autoSaveFailed: false };
    case "run-reset":
      return state.runLocation === null ? state : { ...state, runLocation: null };
    case "auto-save-failed":
      return state.autoSaveFailed ? state : { ...state, autoSaveFailed: true };
    default:
      return assertNever(event);
  }
}

// ─── Lifecycle and messages ───────────────────────────────────────────────────

// What the hook's queries and the run report.
export type StatusInput = {
  prerequisitesMet: boolean; // Prerequisite data is available and the settled blockers permit checks or force-unlock is active.
  pendingCardPrereqIds: readonly AppContextCardId[]; // Unregistered/loading prerequisites cannot be force-unlocked.
  blockedSummary: string;
  runningTask: string | null; // The task running now; null while nothing runs.
  waitingTask: string | null; // A task that waits on the user.
  failedTask: string | null;
  configured: boolean; // This app has an Azure registration.
  accessStatus: string; // What the run will create: idle, checking, warning (something missing), error or ready.
  registeringProviders: boolean;
  variablesLoading: boolean;
  rolesError: boolean; // The check of those roles couldn't run.
  verificationError?: boolean;
  verificationPending?: boolean;
  missingSettings: readonly string[];
  nameProblem: string | null; // A name Azure would reject.
  nameChecking: boolean; // A confirmed name is being checked against Azure.
  locationChecking: boolean; // The suggested region is still loading.
  setupMissing: boolean; // A saved setup lost some of its resources, roles or the identities they are granted to.
  runFinished: boolean; // Every update completed, whether verified or awaiting manual verification.
  resultsSaved?: boolean; // Required output variables are saved, independent of Azure verification.
  manualVerification?: boolean; // Successful updates whose read-only checks still need confirmation.
  verifying: boolean; // GitHub holds a setup's results, not ones a run here just made, and Azure is being asked for them.
  done: boolean; // A successful current run, or a saved setup whose resources and grants are confirmed.
};

export type Status = {
  lifecycle: Lifecycle;
  summary: string; // The card header.
  buttonMessage: string | null; // Why the run can't start now, said on the button so it doesn't just look disabled.
  buttonBusy: boolean; // That reason is a check or a write in progress.
  runLabel: string; // What the button says when nothing holds the run back.
  firstCheckDone: boolean;
};

// The card's lifecycle and every message it shows about it, in one place.
// Only the first checks for settled prerequisites are loading; a later recheck shows on the button instead.
export function deriveStatus(state: State, input: StatusInput): Status {
  const checking = input.accessStatus === "checking" ? "Checking Azure resource access"
    : input.variablesLoading ? "Loading GitHub variables" : null;
  // Reported back to the reducer, which latches it; until then the card is checking, however fast the checks are.
  const firstCheckDone = input.prerequisitesMet && input.pendingCardPrereqIds.length === 0 && (state.firstCheckDone || !checking);
  // The run itself, or the app, is what failed.
  const runError = input.waitingTask ? `Action required: ${input.waitingTask}`
    : input.failedTask ? `Failed: ${input.failedTask}`
    : !input.configured ? "Unavailable" : null;
  // A check couldn't run, as opposed to finding something missing.
  const checkError = input.accessStatus === "error" ? "Couldn't check Azure access"
    : input.verificationError ? "Couldn't verify the private hosting configuration"
    : input.rolesError ? "Couldn't check the roles the setup granted" : null;
  // Why the setup isn't settled yet, and whether that is a check in progress. Without the settings there are no names.
  const unsettled: [string, boolean] | null = input.missingSettings.length > 0 ? ["Set the GitHub settings first", false]
    : input.nameChecking ? ["Checking a resource name", true]
    : checking ? [checking, true]
    : state.editingName ? ["Confirm or undo the open edit first", false]
    : input.locationChecking ? ["Checking the Azure region", true]
    : input.nameProblem ? ["Fix the resource name first", false] : null;
  // Saving them by hand afterwards is what done reads, so it completes the card.
  const saveError = input.runFinished && state.autoSaveFailed && !(input.resultsSaved ?? input.done) ? "Couldn't save the results to GitHub — save them below" : null;
  // Coming back from blocked, the first checks come before anything else; then the steps in the main line's order.
  const lifecycle: Lifecycle = input.pendingCardPrereqIds.length > 0 ? "checking"
    : !input.prerequisitesMet ? "blocked"
    : !state.firstCheckDone ? "checking"
    : input.runningTask !== null ? "running"
    : runError ? "error"
    : input.runFinished && input.missingSettings.length === 0 ? saveError ? "error" : "complete"
    : checkError ? "error"
    // A removed setting undoes complete; missing access still comes first, as on the main line.
    : input.missingSettings.length > 0 ? input.accessStatus === "warning" ? "permissions" : "configure"
    : input.done ? "complete"
    : saveError ? "error"
    : input.verifying ? "verifying"
    : input.accessStatus === "warning" ? "permissions"
    : unsettled ? "configure"
    : "ready";
  const [buttonMessage, buttonBusy] = lifecycle === "verifying" ? ["Checking the saved setup", true]
    : lifecycle === "permissions" ? input.registeringProviders ? ["Registering resource providers", true] : ["Grant the missing access first", false]
    // Complete re-runs too, so an open edit or a recheck says why it can't right now.
    : lifecycle === "configure" || lifecycle === "complete" ? unsettled ?? [null, false]
    : [null, false];
  const summary = ({
    checking: checking ?? "Checking prerequisites",
    blocked: input.blockedSummary,
    permissions: buttonBusy && buttonMessage ? buttonMessage : "Missing Azure permissions to continue",
    configure: input.missingSettings.length > 0 ? `Set ${input.missingSettings.join(", ")}`
      : input.nameProblem ?? buttonMessage ?? "Review the resource names and region",
    ready: input.setupMissing ? "Some of the setup is missing — re-run" : "Ready to create",
    running: input.runningTask || "Creating resources",
    verifying: "Checking the saved setup",
    complete: input.manualVerification ? "Complete — verify manually" : "Complete",
    error: runError ?? checkError ?? saveError ?? "Error",
  } satisfies Record<Lifecycle, string>)[lifecycle];
  // A saved setup that is whole or lost something is run again; anything else is created.
  const runLabel = lifecycle === "complete" || (lifecycle === "ready" && input.setupMissing) ? "Re-run" : "Create private hosting environment";
  return { lifecycle, summary, buttonMessage, buttonBusy, runLabel, firstCheckDone };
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
