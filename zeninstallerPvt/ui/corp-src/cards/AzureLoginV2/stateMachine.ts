/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type {
  Lifecycle as BaseCardLifecycle,
  BaseCardContext,
  BaseCardStateGraph,
  BaseCardStateMachine,
} from "../../components/baseCard/basecardlifecycle";
import { tenantDisplayName } from "./tenant";
import type { AccountInfo } from "@azure/msal-browser";
import type { AzureLoginTenant } from "./types";

function assertNever(x: never): never {
  throw new Error(`Unexpected event: ${JSON.stringify(x)}`);
}

type AzureLoginIdentity = Pick<AccountInfo, "homeAccountId" | "environment" | "tenantId" | "localAccountId" | "username">;

export const cardId = "azure_login_v2" as const;
export const cardTitle = "Azure Login" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [cardId]: {
      azureAccount: Readonly<AzureLoginIdentity> | null;
      azureTenantId: string | null;
    };
  }
}

export const initialCardContext = {
  cardId,
  title: cardTitle,
  prerequisiteIds: [],
} satisfies Omit<BaseCardContext, "lifecycle">;

export type Lifecycle =
  | "loading"
  | "signed-out"
  | "signing-in"
  | "selecting-tenant"
  | "confirming-tenant"
  | "tenant-confirmed"
  | "consent-granted"
  | "consent-skipped"
  | "error";

export const stateGraph = {
  loading: {
    label: "Checking session",
    baseCardLifecycle: "loading",
    transitions: ["signed-out", "selecting-tenant", "tenant-confirmed", "error"],
  },
  "signed-out": {
    label: "Signed out",
    baseCardLifecycle: "ready",
    transitions: ["signing-in", "error"],
  },
  "signing-in": {
    label: "Signing in",
    baseCardLifecycle: "action",
    transitions: ["selecting-tenant", "error"],
  },
  "selecting-tenant": {
    label: "Select a tenant",
    baseCardLifecycle: "action",
    transitions: ["confirming-tenant", "tenant-confirmed", "consent-skipped", "error", "signed-out"],
  },
  "confirming-tenant": {
    label: "Confirming tenant",
    baseCardLifecycle: "commit",
    transitions: ["selecting-tenant", "tenant-confirmed", "error", "signed-out"],
  },
  "tenant-confirmed": {
    label: "Tenant confirmed",
    baseCardLifecycle: "action",
    transitions: ["consent-granted", "consent-skipped", "confirming-tenant", "selecting-tenant", "error", "signed-out"],
  },
  "consent-granted": {
    label: "Consent granted",
    baseCardLifecycle: "complete",
    transitions: ["tenant-confirmed", "consent-skipped", "confirming-tenant", "selecting-tenant", "error", "signed-out"],
  },
  "consent-skipped": {
    label: "Continuing without consent",
    baseCardLifecycle: "complete",
    transitions: ["tenant-confirmed", "consent-granted", "confirming-tenant", "selecting-tenant", "error", "signed-out"],
  },
  error: {
    label: "Error",
    baseCardLifecycle: "error",
    transitions: ["signing-in", "confirming-tenant", "selecting-tenant", "tenant-confirmed", "consent-skipped", "signed-out"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

type PrivateContext = {
  account: AccountInfo | null;
  manualTenantId: string;
  selectedTenantId: string | null;
  tenantConfirmationVersion: number;
  consentSkipped: boolean;
  consentFailed: boolean;
  loginError: string | null;
  tenantIdError: string | null;
};
type TransitionPrivateContext = PrivateContext & { consentClientId: string | null };

export type State = {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle" | "summary" | "stateMachine">;
} & (
  | { lifecycle: "consent-granted"; privateContext: PrivateContext & { account: AccountInfo; selectedTenantId: string; consentClientId: string } }
  | { lifecycle: Exclude<Lifecycle, "consent-granted">; privateContext: PrivateContext & { consentClientId: null } }
);

export type IssueKind = "configuration" | "session" | "tenant" | "consent-check" | "consent-request" | "continuation";

type ResolutionFacts = {
  state: State;
  tenantId: string | null;
  consentGranted: boolean;
  sessionExpired: boolean;
  consentCheckFailed: boolean;
  consentRequestFailed: boolean;
};

const lifecycleRules: readonly [Lifecycle, (facts: ResolutionFacts) => boolean][] = [
  ["loading", ({ state }) => state.lifecycle === "loading"],
  ["error", ({ state }) => state.lifecycle === "error"],
  ["signing-in", ({ state }) => state.lifecycle === "signing-in"],
  ["signed-out", ({ state }) => !state.privateContext.account],
  ["confirming-tenant", ({ state }) => state.lifecycle === "confirming-tenant"],
  ["selecting-tenant", ({ tenantId }) => !tenantId],
  ["consent-granted", ({ consentGranted }) => consentGranted],
  ["consent-skipped", ({ state }) => state.privateContext.consentSkipped],
  ["tenant-confirmed", () => true],
];

const issueRules: readonly [IssueKind, (facts: ResolutionFacts) => boolean][] = [
  ["session", ({ state, sessionExpired }) => sessionExpired || !!state.privateContext.loginError],
  ["tenant", ({ state }) => !!state.privateContext.tenantIdError],
  ["consent-check", ({ consentCheckFailed }) => consentCheckFailed],
  ["consent-request", ({ consentRequestFailed }) => consentRequestFailed],
  ["continuation", ({ state, consentGranted }) => state.privateContext.consentSkipped && !consentGranted],
];

export function resolveStatus(facts: ResolutionFacts): { lifecycle: Lifecycle; issue: IssueKind | null } {
  const lifecycle = lifecycleRules.find(([, matches]) => matches(facts));
  if (!lifecycle) throw new Error("Azure Login lifecycle has no matching rule");
  return { lifecycle: lifecycle[0], issue: issueRules.find(([, matches]) => matches(facts))?.[0] ?? null };
}

export type Event =
  | { type: "session-empty" }
  | { type: "session-failed"; error?: string }
  | { type: "session-restored"; account: AccountInfo; prefilledTenantId: string; selectedTenantId: string | null; consentFailed?: boolean; consentSkipped?: boolean }
  | { type: "login-requested" }
  | { type: "login-failed"; error: string }
  | { type: "manual-tenant-changed"; tenantId: string }
  | { type: "tenant-confirmation-started"; tenantId: string }
  | { type: "tenant-confirmed"; tenantId: string; account: AccountInfo }
  | { type: "tenant-confirmation-failed"; error: string; consentFailed?: boolean }
  | { type: "consent-granted"; clientId: string; tenantId: string }
  | { type: "consent-skipped" }
  | { type: "consent-failed" }
  | { type: "consent-skip-cleared" }
  | { type: "consent-unconfirmed"; suspendSkip?: boolean }
  | { type: "tenant-consent-redirected" }
  | { type: "logout-completed" };

export const initialState: State = {
  lifecycle: "loading",
  baseCardContext: {
    ...initialCardContext,
    unmetCardPrerequisites: [],
  },
  privateContext: {
    account: null,
    manualTenantId: "",
    selectedTenantId: null,
    consentClientId: null,
    tenantConfirmationVersion: 0,
    consentSkipped: false,
    consentFailed: false,
    loginError: null,
    tenantIdError: null,
  },
};

export function toBaseCardLifecycle(state: Lifecycle): BaseCardLifecycle {
  return stateGraph[state].baseCardLifecycle;
}

export function canTransition(currentState: State, nextState: Lifecycle): boolean {
  return currentState.lifecycle === nextState
    || stateGraph[currentState.lifecycle].transitions.some((lifecycle) => lifecycle === nextState);
}

function transition(state: State, lifecycle: Lifecycle, changes: { privateContext?: TransitionPrivateContext } = {}): State {
  if (!canTransition(state, lifecycle)) throw new Error(`Cannot transition from ${state.lifecycle} to ${lifecycle}`);
  const privateContext = changes.privateContext ?? state.privateContext;
  if (lifecycle === "consent-granted") {
    const { account, selectedTenantId, consentClientId } = privateContext;
    if (!account || !selectedTenantId?.trim() || !consentClientId?.trim()) {
      throw new Error("Granted consent requires a confirmed account, tenant and Azure client ID");
    }
    return { ...state, lifecycle, privateContext: { ...privateContext, account, selectedTenantId, consentClientId } };
  }
  return { ...state, lifecycle, privateContext: { ...privateContext, consentClientId: null } };
}

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "session-empty":
      return transition(state, "signed-out", {
        privateContext: { ...state.privateContext, account: null, selectedTenantId: null, consentSkipped: false, consentFailed: false, loginError: null },
      });
    case "session-failed":
      return transition(state, "error", {
        privateContext: { ...state.privateContext, account: null, selectedTenantId: null, consentSkipped: false, consentFailed: false, loginError: event.error ?? "Couldn't restore the Azure session. Sign in again." },
      });
    case "session-restored":
      return transition(state, event.selectedTenantId ? "tenant-confirmed" : "selecting-tenant", {
        privateContext: {
          ...state.privateContext,
          account: event.account,
          manualTenantId: event.prefilledTenantId,
          selectedTenantId: event.selectedTenantId,
          consentSkipped: !!event.selectedTenantId && !!event.consentSkipped,
          consentFailed: event.consentFailed ?? false,
          tenantConfirmationVersion: state.privateContext.tenantConfirmationVersion + (event.selectedTenantId ? 1 : 0),
          loginError: null,
          tenantIdError: null,
        },
      });
    case "login-requested":
      return transition(state, "signing-in", {
        privateContext: { ...state.privateContext, loginError: null },
      });
    case "login-failed":
      return transition(state, "error", { privateContext: { ...state.privateContext, loginError: event.error } });
    case "manual-tenant-changed":
      return transition(state, state.lifecycle, {
        privateContext: {
          ...state.privateContext, manualTenantId: event.tenantId, tenantIdError: null,
          consentFailed: event.tenantId.trim() === state.privateContext.manualTenantId.trim() && state.privateContext.consentFailed,
        },
      });
    case "tenant-confirmation-started":
      return transition(state, "confirming-tenant", {
        privateContext: { ...state.privateContext, manualTenantId: event.tenantId, selectedTenantId: null, consentSkipped: false, consentFailed: false, tenantIdError: null },
      });
    case "tenant-confirmed":
      return transition(state, "tenant-confirmed", {
        privateContext: {
          ...state.privateContext,
          account: event.account,
          manualTenantId: event.tenantId,
          selectedTenantId: event.tenantId,
          consentSkipped: false,
          tenantConfirmationVersion: state.privateContext.tenantConfirmationVersion + 1,
          tenantIdError: null,
        },
      });
    case "tenant-confirmation-failed":
      return transition(state, "error", { privateContext: { ...state.privateContext, selectedTenantId: null, consentSkipped: false, consentFailed: event.consentFailed ?? false, tenantIdError: event.error } });
    case "consent-granted":
      if (event.tenantId !== state.privateContext.selectedTenantId) throw new Error("Granted consent requires the confirmed tenant");
      return transition(state, "consent-granted", {
        privateContext: { ...state.privateContext, consentClientId: event.clientId },
      });
    case "consent-skipped":
      if (!state.privateContext.account || !state.privateContext.manualTenantId.trim() || !state.privateContext.consentFailed) throw new Error("Sign in, select a tenant and attempt consent before continuing without consent");
      return transition(state, "consent-skipped", {
        privateContext: {
          ...state.privateContext, selectedTenantId: state.privateContext.manualTenantId.trim(),
          consentSkipped: true, tenantIdError: null,
        },
      });
    case "consent-failed":
      return transition(state, state.lifecycle, { privateContext: { ...state.privateContext, consentFailed: true } });
    case "consent-skip-cleared":
      return transition(state, state.lifecycle === "consent-granted" ? "consent-granted" : "tenant-confirmed", {
        privateContext: { ...state.privateContext, consentSkipped: false },
      });
    case "consent-unconfirmed":
      return transition(state, state.privateContext.consentSkipped && !event.suspendSkip ? "consent-skipped" : "tenant-confirmed");
    case "tenant-consent-redirected":
      return transition(state, "selecting-tenant");
    case "logout-completed":
      return transition(state, "signed-out", {
        privateContext: {
          account: null,
          manualTenantId: "",
          selectedTenantId: null,
          consentClientId: null,
          tenantConfirmationVersion: state.privateContext.tenantConfirmationVersion,
          consentSkipped: false,
          consentFailed: false,
          loginError: null,
          tenantIdError: null,
        },
      });
    default:
      return assertNever(event);
  }
}

export function getBaseCardContext(state: State, tenants: AzureLoginTenant[] = []) {
  const summary = ({
    loading: "Checking session...",
    "signed-out": "Sign in to Azure",
    "signing-in": "Connecting...",
    "selecting-tenant": "Select a tenant",
    "confirming-tenant": "Confirming tenant...",
    "tenant-confirmed": [state.privateContext.account?.username, tenantDisplayName(tenants, state.privateContext.selectedTenantId)].filter(Boolean).join(" · ") || "Signed in",
    "consent-granted": [state.privateContext.account?.username, tenantDisplayName(tenants, state.privateContext.selectedTenantId)].filter(Boolean).join(" · ") || "Signed in",
    "consent-skipped": [state.privateContext.account?.username, tenantDisplayName(tenants, state.privateContext.selectedTenantId)].filter(Boolean).join(" · "),
    error: state.privateContext.loginError ?? state.privateContext.tenantIdError ?? "Error",
  } satisfies Record<Lifecycle, string>)[state.lifecycle];
  return {
    ...state.baseCardContext,
    summary,
    lifecycle: toBaseCardLifecycle(state.lifecycle),
    stateMachine: { graph: stateGraph, currentState: state.lifecycle },
  } as const;
}

export const stateMachine: BaseCardStateMachine<Lifecycle, State, Event> = {
  graph: stateGraph,
  initialState,
  canTransition,
  reducer,
  toBaseCardLifecycle,
};
