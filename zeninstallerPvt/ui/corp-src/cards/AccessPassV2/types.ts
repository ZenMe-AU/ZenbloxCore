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
  membership: Membership;
  usersChecked: boolean;
  currentPage: number;
  pageInput: string;
  usersError: string | null;
  error: string | null;
  consentRequired: boolean;
};

export type State = BaseCardState<Lifecycle> & {
  baseCardContext: Omit<BaseCardContext<Lifecycle>, "lifecycle"> & { unmetCardPrerequisites: AppContextCardId[] };
  privateContext: PrivateContext;
};

export type Event =
  | { type: "sync-prerequisites"; identityKey: string | null; unmet: AppContextCardId[] }
  | { type: "checked"; error: string | null; consentRequired: boolean }
  | { type: "membership-checked"; membership: Membership }
  | { type: "page"; page: number; totalPages: number }
  | { type: "page-input"; value: string }
  | { type: "ui-error"; error: string };

// ─── Per-user SetAccessPass state machine ─────────────────────────────────────

export type StepId = "policy" | "removeMethods" | "rotatePassword" | "tap";
/** Operations whose errors are translated by `toTapErrorMessage`. */
export type ErrorSource = StepId | "users" | "membership" | "prerequisites";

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
    usersError: string | null;
    canSetAccessPass: boolean;
    resetPrerequisiteWarning: string | null;
    resetPrerequisitesChecking: boolean;
    membershipError: string | null;
    refreshing: boolean;
    totalPages: number;
    visiblePages: number[];
    refresh: () => void;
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
