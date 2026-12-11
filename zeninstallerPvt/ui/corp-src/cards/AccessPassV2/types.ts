/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Dispatch } from "react";
import type { AppContext } from "../../appContext";
import type { listAccessPassUsers } from "./api";
import type { getAccessPassIdentity } from "./logic";
import type { Event, getBaseCardContext, initialState } from "./stateMachine";

export interface UseAccessPassV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: typeof initialState.privateContext & {
    baseCardContext: UseAccessPassV2["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    dispatch: Dispatch<Event>;
    identity: ReturnType<typeof getAccessPassIdentity>;
    users: Awaited<ReturnType<typeof listAccessPassUsers>>;
    usersLoading: boolean;
    usersError: string | null;
    canSetAccessPass: boolean;
    resetPrerequisiteWarning: string | null;
    resetPrerequisitesChecking: boolean;
    retryResetPrerequisites: () => void;
    membershipError: string | null;
    retryMembershipCheck: () => void;
    totalPages: number;
    visiblePages: number[];
    refresh: () => void;
    goToPage: () => void;
  };
}
