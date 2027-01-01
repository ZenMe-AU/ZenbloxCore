/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useLayoutEffect, useReducer } from "react";
import type { AppContext, AppContextCardId } from "../../appContext";
import { useCardAppContext } from "../../components/baseCard/useBaseCard";
import { cardId, getBaseCardContext, initialState, reducer } from "./stateMachine";
import type { UseProtoCard } from "./types";

export type { UseProtoCard } from "./types";

const prerequisiteUrlKeys = ["protoPrereq1", "protoPrereq2"] as const;

export function useProtoCard(appCtx: AppContext): UseProtoCard {
  const [state, dispatch] = useReducer(reducer, appCtx, (store) => {
    const { urlParams } = store.getSnapshot();
    const prerequisiteIds = prerequisiteUrlKeys.map((key) => (urlParams[key] ?? "") as AppContextCardId | "");
    return { ...initialState, baseCardContext: { ...initialState.baseCardContext, prerequisiteIds } };
  });
  const { appContext, unmet, pendingCardPrereqIds } = useCardAppContext(appCtx, getBaseCardContext(state));
  const waiting = pendingCardPrereqIds.length > 0;
  const { prerequisiteIds, unmetCardPrerequisites } = state.baseCardContext;
  const { pendingCheck } = state.privateContext;
  useLayoutEffect(() => {
    if (unmet.length !== unmetCardPrerequisites.length
      || unmet.some((id, index) => id !== unmetCardPrerequisites[index])
      || (state.lifecycle === "loading" && pendingCheck?.needsSync)
      || (waiting && state.lifecycle !== "loading")) {
      const cause = state.lifecycle === "loading" && pendingCheck?.needsSync
        ? { correlationId: pendingCheck.correlationId, systemInitiated: pendingCheck.systemInitiated }
        : { correlationId: crypto.randomUUID().replaceAll("-", ""), systemInitiated: true };
      dispatch({ type: "sync-card-prerequisites", unmet, ...cause });
    }
  }, [unmet, unmetCardPrerequisites, state.lifecycle, pendingCheck, waiting]);
  useEffect(() => {
    if (state.lifecycle !== "loading" || waiting) return;
    const cause = pendingCheck
      ? { correlationId: pendingCheck.correlationId, systemInitiated: pendingCheck.systemInitiated }
      : { correlationId: crypto.randomUUID().replaceAll("-", ""), systemInitiated: true };
    const timer = setTimeout(() => dispatch({ type: "check-prerequisites", ...cause }), 2000);
    return () => clearTimeout(timer);
  }, [state.lifecycle, pendingCheck, prerequisiteIds, unmetCardPrerequisites, waiting]);
  const baseCardContext = getBaseCardContext(state);
  useEffect(() => {
    appCtx.updateUrl(Object.fromEntries(prerequisiteUrlKeys.map((key, index) => [key, prerequisiteIds[index]])));
  }, [appCtx, prerequisiteIds]);
  useEffect(() => {
    appCtx.update(cardId, {
      title: baseCardContext.title,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: state.lifecycle,
      prerequisiteIds,
    });
  }, [appCtx, baseCardContext.title, baseCardContext.lifecycle, state.lifecycle, prerequisiteIds]);

  return { baseCardContext, appContext, dispatch };
}
