/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Dispatch } from "react";
import type { AppContext } from "../../appContext";
import type { Event, getBaseCardContext } from "./stateMachine";

/** Card-local model returned by {@link useProtoCard}. */
export interface UseProtoCard {
  /** Current BaseCard projection, derived by {@link getBaseCardContext}. */
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  /** Current AppContext snapshot, subscribed to by {@link useProtoCard}. */
  appContext: ReturnType<AppContext["getSnapshot"]>;
  /** Sends a workflow event to the ProtoCard reducer. */
  dispatch: Dispatch<Event>;
}
