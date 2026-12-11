/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type {
  Lifecycle as BaseCardLifecycle,
  BaseCardContext,
  BaseCardStateGraph,
  BaseCardStateMachine,
} from "../../components/basecardlifecycle";
import { tenantDisplayName } from "./tenant";
import type { AzureAccount, AzureTenant } from "../../types";

function assertNever(x: never): never {
  throw new Error(`Unexpected event: ${JSON.stringify(x)}`);
}

type AzureLoginIdentity = Pick<AzureAccount, "homeAccountId" | "environment" | "tenantId" | "localAccountId" | "username">;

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
  | "unconfigured"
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
    transitions: ["unconfigured", "signed-out", "selecting-tenant", "tenant-confirmed"],
  },
  unconfigured: {
    label: "Not configured",
    baseCardLifecycle: "error",
    transitions: [],
  },
  "signed-out": {
    label: "Signed out",
    baseCardLifecycle: "ready",
    transitions: ["signing-in", "error"],
  },
  "signing-in": {
    label: "Signing in",
    baseCardLifecycle: "action",
    transitions: ["error"],
  },
  "selecting-tenant": {
    label: "Select a tenant",
    baseCardLifecycle: "action",
    transitions: ["confirming-tenant", "tenant-confirmed", "error", "signed-out"],
  },
  "confirming-tenant": {
    label: "Confirming tenant",
    baseCardLifecycle: "commit",
    transitions: ["selecting-tenant", "tenant-confirmed", "error"],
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
    transitions: ["signing-in", "confirming-tenant", "selecting-tenant", "tenant-confirmed", "signed-out"],
  },
} as const satisfies BaseCardStateGraph<Lifecycle>;

type PrivateContext = {
  account: AzureAccount | null;
  manualTenantId: string;
  confirmedTenantId: string | null;
  tenantConfirmationVersion: number;
  consentSkipped: boolean;
  loginError: string | null;
  tenantIdError: string | null;
};
type TransitionPrivateContext = PrivateContext & { consentClientId: string | null };

export type State = {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle" | "summary" | "stateMachine">;
} & (
  | { lifecycle: "consent-granted"; privateContext: PrivateContext & { account: AzureAccount; confirmedTenantId: string; consentClientId: string } }
  | { lifecycle: Exclude<Lifecycle, "consent-granted">; privateContext: PrivateContext & { consentClientId: null } }
);

export type Event =
  | { type: "unconfigured" }
  | { type: "session-empty" }
  | { type: "session-restored"; account: AzureAccount; prefilledTenantId: string; confirmedTenantId: string | null }
  | { type: "login-requested" }
  | { type: "login-failed"; error: string }
  | { type: "manual-tenant-changed"; tenantId: string }
  | { type: "tenant-confirmation-started"; tenantId: string }
  | { type: "tenant-confirmed"; tenantId: string; account: AzureAccount }
  | { type: "tenant-confirmation-failed"; error: string }
  | { type: "consent-granted"; clientId: string; tenantId: string }
  | { type: "consent-skipped" }
  | { type: "consent-skip-cleared" }
  | { type: "consent-unconfirmed" }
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
    confirmedTenantId: null,
    consentClientId: null,
    tenantConfirmationVersion: 0,
    consentSkipped: false,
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
    const { account, confirmedTenantId, consentClientId } = privateContext;
    if (!account || !confirmedTenantId?.trim() || !consentClientId?.trim()) {
      throw new Error("Granted consent requires a confirmed account, tenant and Azure client ID");
    }
    return { ...state, lifecycle, privateContext: { ...privateContext, account, confirmedTenantId, consentClientId } };
  }
  return { ...state, lifecycle, privateContext: { ...privateContext, consentClientId: null } };
}

export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "unconfigured":
      return transition(state, "unconfigured");
    case "session-empty":
      return transition(state, "signed-out", {
        privateContext: { ...state.privateContext, account: null, confirmedTenantId: null, consentSkipped: false, loginError: null },
      });
    case "session-restored":
      return transition(state, event.confirmedTenantId ? "tenant-confirmed" : "selecting-tenant", {
        privateContext: {
          ...state.privateContext,
          account: event.account,
          manualTenantId: event.prefilledTenantId,
          confirmedTenantId: event.confirmedTenantId,
          consentSkipped: false,
          tenantConfirmationVersion: state.privateContext.tenantConfirmationVersion + (event.confirmedTenantId ? 1 : 0),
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
      return transition(state, state.lifecycle, { privateContext: { ...state.privateContext, manualTenantId: event.tenantId, tenantIdError: null } });
    case "tenant-confirmation-started":
      return transition(state, "confirming-tenant", {
        privateContext: { ...state.privateContext, manualTenantId: event.tenantId, confirmedTenantId: null, consentSkipped: false, tenantIdError: null },
      });
    case "tenant-confirmed":
      return transition(state, "tenant-confirmed", {
        privateContext: {
          ...state.privateContext,
          account: event.account,
          manualTenantId: event.tenantId,
          confirmedTenantId: event.tenantId,
          consentSkipped: false,
          tenantConfirmationVersion: state.privateContext.tenantConfirmationVersion + 1,
          tenantIdError: null,
        },
      });
    case "tenant-confirmation-failed":
      return transition(state, "error", { privateContext: { ...state.privateContext, confirmedTenantId: null, consentSkipped: false, tenantIdError: event.error } });
    case "consent-granted":
      if (event.tenantId !== state.privateContext.confirmedTenantId) throw new Error("Granted consent requires the confirmed tenant");
      return transition(state, "consent-granted", {
        privateContext: { ...state.privateContext, consentClientId: event.clientId },
      });
    case "consent-skipped":
      if (!state.privateContext.account || !state.privateContext.confirmedTenantId) throw new Error("Confirm the Azure account and tenant before continuing without consent");
      return transition(state, "consent-skipped", { privateContext: { ...state.privateContext, consentSkipped: true } });
    case "consent-skip-cleared":
      return transition(state, state.lifecycle === "consent-granted" ? "consent-granted" : "tenant-confirmed", {
        privateContext: { ...state.privateContext, consentSkipped: false },
      });
    case "consent-unconfirmed":
      return transition(state, state.privateContext.consentSkipped ? "consent-skipped" : "tenant-confirmed");
    case "tenant-consent-redirected":
      return transition(state, "selecting-tenant");
    case "logout-completed":
      return transition(state, "signed-out", {
        privateContext: {
          account: null,
          manualTenantId: "",
          confirmedTenantId: null,
          consentClientId: null,
          tenantConfirmationVersion: state.privateContext.tenantConfirmationVersion,
          consentSkipped: false,
          loginError: null,
          tenantIdError: null,
        },
      });
    default:
      return assertNever(event);
  }
}

export function getBaseCardContext(state: State, tenants: AzureTenant[] = []) {
  const summary = ({
    loading: "Checking session...",
    unconfigured: "Unavailable",
    "signed-out": "Sign in to Azure",
    "signing-in": "Connecting...",
    "selecting-tenant": "Select a tenant",
    "confirming-tenant": "Confirming tenant...",
    "tenant-confirmed": [state.privateContext.account?.username, tenantDisplayName(tenants, state.privateContext.confirmedTenantId)].filter(Boolean).join(" · ") || "Signed in",
    "consent-granted": [state.privateContext.account?.username, tenantDisplayName(tenants, state.privateContext.confirmedTenantId)].filter(Boolean).join(" · ") || "Signed in",
    "consent-skipped": [state.privateContext.account?.username, tenantDisplayName(tenants, state.privateContext.confirmedTenantId)].filter(Boolean).join(" · "),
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
