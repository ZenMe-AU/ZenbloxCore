/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Dispatch } from "react";
import type { AccountInfo } from "@azure/msal-browser";
import type { AppContext, AppContextCardId } from "../../appContext";
import type { BaseCardContext } from "../../components/baseCard/basecardlifecycle";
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

export type State = {
  lifecycle: Lifecycle;
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & { unmetCardPrerequisites: AppContextCardId[] };
  privateContext: Pick<UseAccessPassV2, "identityKey" | "currentPage" | "pageInput" | "error">;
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

export type UseAccessPassV2 = {
  /** Set in state machine on prerequisite sync; identifies which user signed in. */
  identityKey: string | null;
  /** UI state: current page number. Set by "page" event in reducer. */
  currentPage: number;
  /** UI state: user input for page navigation. Set by "page-input" event in reducer. */
  pageInput: string;
  /** UI state: last action error message. Set by "ui-error" event in reducer. */
  error: string | null;
  /** Card lifecycle and metadata from state machine; includes prerequisites tracking. */
  baseCardContext: BaseCardContext<Lifecycle>;
  /** Current app context snapshot; includes card registry and other card states. */
  appContext: ReturnType<AppContext["getSnapshot"]>;
  /** State machine dispatch; use for page, page-input, ui-error events. */
  dispatch: Dispatch<any>;
  /** Signed-in identity from MSAL; null if prerequisites unmet. Fetched in hook via getAccessPassIdentity. */
  identity: AccessPassIdentity | null;
  /** List of users eligible for access pass. Fetched from Graph via listAccessPassUsers query. */
  users: EntraUser[];
  /** Loading state for users query. True while usersQuery.isFetching. */
  usersLoading: boolean;
  /** User's membership status in privileged group: checking|member|non-member|external|error. Computed from internalQuery + membershipQuery results. */
  membership: Membership;
  /** Computed status facts from queries: signedIn, membership, users, policy. Used by resolver to determine lifecycle and issue. */
  facts: Facts;
  /** True if user can create access pass: identity ready, users exist, users+policy queries ok. */
  canSetAccessPass: boolean;
  /** True while any fact query is in-flight (membership, users, policy). Used to show loading state. */
  refreshing: boolean;
  /** Total pages of users at PAGE_SIZE; computed from users.length. */
  totalPages: number;
  /** Array of 5 visible page numbers around currentPage; used to render pagination buttons. */
  visiblePages: number[];
  /** Privileged group ID from Graph; fetched via getUniqueAccessPassGroupId query. Null until query completes. */
  privilegedGroupId: string | null;
  /** @see getIssue from useAccessPassV2.ts */
  getIssue: (facts: Facts) => Issue | null;
  /** Trigger manual refresh of all queries (membership, users, policy, group ID). Pass correlation ID for logging. */
  /** @see refresh function in useAccessPassV2.ts hook return */
  refresh: (correlationId: string) => void;
  /** Dispatch page event to router; validates pageInput and updates currentPage. */
  /** @see goToPage function in useAccessPassV2.ts hook return */
  goToPage: () => void;
};

// ─── Hooks and components (see useAccessPassV2.ts for public API) ────────────────

export type UseSetAccessPassProps = {
  appStore: AppContext;
  identity: AccessPassIdentity;
  user: EntraUser;
  enabled: boolean;
};

export type SetAccessPassProps = UseSetAccessPassProps & {
  privateContext: UseAccessPassV2;
  visible: boolean;
};
