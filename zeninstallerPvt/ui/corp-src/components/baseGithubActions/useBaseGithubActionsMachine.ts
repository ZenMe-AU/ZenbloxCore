/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer, type Dispatch } from "react";
import type { CardChrome, StageDefinition } from "./types";
import type { Lifecycle } from "../../components/basecardlifecycle";
import { canTransition, createInitialState, getBaseCardContext, reducer, type Event } from "./stateMachine";

export interface UseBaseGithubActionsMachine {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  dispatch: Dispatch<Event>;
}

export function useBaseGithubActionsMachine(
  card: CardChrome,
  stageDef: StageDefinition,
  accessError: boolean
): UseBaseGithubActionsMachine {
  const initialState = createInitialState(card.cardId, stageDef.label);
  const [state, dispatch] = useReducer(reducer, {
    ...initialState,
    baseCardContext: {
      ...initialState.baseCardContext,
      stage: card.status,
    },
  });

  useEffect(() => {
    if (state.lifecycle !== "loading") return;
    const timer = setTimeout(() => dispatch({ type: "check-status" }), 1000);
    return () => clearTimeout(timer);
  }, [state.lifecycle, card.status]);

  useEffect(() => {
    let targetLifecycle: Lifecycle | null = null;

    if (card.locked) {
      targetLifecycle = "blocked";
    } else if (accessError || card.status === "error" || card.status === "unavailable") {
      targetLifecycle = "error";
    } else if (card.status === "loading") {
      targetLifecycle = "loading";
    } else if (card.status === "complete") {
      targetLifecycle = "complete";
    } else if (card.status === "warning") {
      targetLifecycle = "action";
    } else {
      targetLifecycle = "ready";
    }

    if (targetLifecycle && state.lifecycle !== targetLifecycle && canTransition(state, targetLifecycle)) {
      dispatch({ type: "transition", lifecycle: targetLifecycle });
    }
  }, [card.locked, card.status, accessError, state.lifecycle]);

  const baseCardContext = getBaseCardContext(state);

  return {
    baseCardContext,
    dispatch,
  };
}
