/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer, useRef, type Dispatch } from "react";
import type { AppContext } from "../../appContext";
import { serializeContext } from "../../components/baseCard/serializeContext";
import { useCardAppContext } from "../../components/useBaseCard";
import { cardId, getBaseCardContext, initialState, reducer, type Event } from "./stateMachine";

export interface UseProtoCard {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: {
    baseCardContext: UseProtoCard["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    dispatch: Dispatch<Event>;
    error: string | null;
    correlationId: string;
  };
}

export function useProtoCard(appCtx: AppContext): UseProtoCard {
  const [state, dispatch] = useReducer(reducer, initialState);
  const correlationId = useRef(crypto.randomUUID());
  const { appContext, unmet } = useCardAppContext(appCtx, getBaseCardContext(state));
  if (unmet.length !== state.unmetCardPrerequisites.length
    || unmet.some((id, index) => id !== state.unmetCardPrerequisites[index])) {
    dispatch({ type: "sync-card-prerequisites", unmet });
  }
  useEffect(() => {
    if (state.lifecycle !== "loading") return;
    const timer = setTimeout(() => dispatch({ type: "check-prerequisites" }), 2000);
    return () => clearTimeout(timer);
  }, [state.lifecycle, state.prerequisiteIds, state.unmetCardPrerequisites]);
  const baseCardContext = getBaseCardContext(state);
  useEffect(() => {
    appCtx.update(cardId, {
      title: baseCardContext.title,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: state.lifecycle,
    });
  }, [appCtx, cardId, baseCardContext.title, baseCardContext.lifecycle, state.lifecycle]);

  const dispatchWithCorrelation = (event: Omit<Event, "correlationId"> & { correlationId?: string }) => {
    if ("correlationId" in event && event.correlationId === undefined) {
      (event as any).correlationId = correlationId.current;
    }
    dispatch(event as Event);
  };

  return {
    baseCardContext,
    privateContext: { baseCardContext, appContext, dispatch: dispatchWithCorrelation, error: state.error, correlationId: correlationId.current },
  };
}
