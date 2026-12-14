/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Dispatch } from "react";
import type { AccountInfo } from "@azure/msal-browser";
import type { AppContext, AppContextCardId } from "../../appContext";
import type { BaseCardContext, BaseCardState } from "../../components/basecardlifecycle";
import type { getBaseCardContext } from "./stateMachine";

// ─── Microsoft Graph ──────────────────────────────────────────────────────────

export type EntraUser = { id: string; displayName: string; userPrincipalName: string };
export type SignedInUserMembership = { userType?: string; userPrincipalName?: string };

export type TemporaryAccessPass = {
  id: string;
  temporaryAccessPass: string;
  startDateTime?: string;
  lifetimeInMinutes?: number;
  isUsableOnce?: boolean;
};

export type GraphAuthMethod = {
  id: string;
  "@odata.type"?: string;
};

export type AccessPassIdentity = { account: AccountInfo; tenantId: string; key: string };
export type AccessPassResult = { accessPassValue: string; tenantId: string; targetUserId: string; tapMethodId: string };

// ─── Card state machine ───────────────────────────────────────────────────────

export type Lifecycle = "loading" | "blocked" | "ready" | "complete" | "error";
export type Membership = "checking" | "member" | "non-member" | "external" | "error";

export type PrivateContext = {
  identityKey: string | null;
  currentPage: number;
  pageInput: string;
  error: string | null;
};

export type State = BaseCardState<Lifecycle> & {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & { unmetCardPrerequisites: AppContextCardId[] };
  privateContext: PrivateContext;
};

export type Event =
  | { type: "sync-prerequisites"; identityKey: string | null; unmet: AppContextCardId[] }
  | { type: "resolved"; lifecycle: Lifecycle }
  | { type: "page"; page: number; totalPages: number }
  | { type: "page-input"; value: string }
  | { type: "ui-error"; error: string };

// ─── Status resolution (facts → resolver) ─────────────────────────────────────

/** Why a check failed; raw errors are logged, never shown. */
export type Cause = "consent" | "role" | "other";
/** negative = the check succeeded with an unfavourable answer, e.g. not a member. */
export type Fact = { status: "checking" | "ok" | "negative" | "failed"; cause?: Cause };
export type FactSource = "membership" | "users" | "policy";
export type Facts = { signedIn: boolean } & Record<FactSource, Fact>;

export type IssueKind = "consent" | "role" | "failed" | "tapDisabled" | "notMember";
// `guidance` is plain developer/log text; the UI renders its own content per `kind`.
export type Issue = { kind: IssueKind; severity: "error" | "warning"; sources: FactSource[]; guidance: string };
export type Resolution = { lifecycle: Lifecycle; issue: Issue | null };

// ─── Per-user SetAccessPass state machine ─────────────────────────────────────

export type StepId = "policy" | "removeMethods" | "rotatePassword" | "tap";

export type AccessPassStep = {
  id: StepId;
  label: string;
  status: "pending" | "running" | "done" | "skipped" | "error";
  detail?: string;
};

export type SetAccessPassLifecycle = "ready" | "confirming" | StepId | "complete" | "error";

export type SetAccessPassState = {
  lifecycle: SetAccessPassLifecycle;
  userId: string;
  photoIdConfirmed: boolean;
  steps: AccessPassStep[];
  pass: AccessPassResult | null;
  error: string | null;
};

export type SetAccessPassEvent =
  | { type: "confirm" }
  | { type: "photo-id"; confirmed: boolean }
  | { type: "start" }
  | { type: "step-finished"; stepId: Exclude<StepId, "tap">; status: "done" | "skipped"; detail: string }
  | { type: "pass-created"; result: AccessPassResult }
  | { type: "run-failed"; error: string }
  | { type: "cancel" }
  | { type: "ui-error"; error: string };

// ─── Hooks and components ─────────────────────────────────────────────────────

export interface UseAccessPassV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: PrivateContext & {
    baseCardContext: UseAccessPassV2["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    dispatch: Dispatch<Event>;
    identity: AccessPassIdentity | null;
    users: EntraUser[];
    usersLoading: boolean;
    membership: Membership;
    facts: Facts;
    issue: Issue | null;
    canSetAccessPass: boolean;
    refreshing: boolean;
    totalPages: number;
    visiblePages: number[];
    refresh: (correlationId: string) => void;
    goToPage: () => void;
  };
}

export type UseSetAccessPassProps = {
  appStore: AppContext;
  identity: AccessPassIdentity;
  user: EntraUser;
  enabled: boolean;
};

export type SetAccessPassProps = UseSetAccessPassProps & UseAccessPassV2 & {
  visible: boolean;
};
