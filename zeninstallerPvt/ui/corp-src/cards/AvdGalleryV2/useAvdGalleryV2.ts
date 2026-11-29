/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer } from "react";
import type { AppContext } from "../../appContext";
import { useCardAppContext } from "../../components/useBaseCard";
import { usePrivAvdDeployV2 } from "../../hooks/util/usePrivAvdDeployV2";
import {
  cardId,
  getBaseCardContext,
  initialCardContext,
  initialState,
  reducer,
  type Lifecycle,
} from "./stateMachine";
import { PRIVAVD_GALLERY_DIR } from "./config";

export interface UseAvdGalleryV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: {
    appContext: ReturnType<AppContext["getSnapshot"]>;
    deployment: ReturnType<typeof usePrivAvdDeployV2>["deployment"];
    variables: ReturnType<typeof usePrivAvdDeployV2>["variables"];
    selectedEnv: ReturnType<typeof usePrivAvdDeployV2>["selectedEnv"];
    fetchLog: ReturnType<typeof usePrivAvdDeployV2>["fetchLog"];
  };
}

function deriveLifecycle({
  unmet,
  loading,
  deploying,
  error,
  variablesError,
  done,
}: {
  unmet: readonly string[];
  loading: boolean;
  deploying: boolean;
  error: string | null;
  variablesError: boolean;
  done: boolean;
}): Lifecycle {
  if (unmet.length > 0) return "blocked";
  if (deploying) return "action";
  if (loading) return "loading";
  if (variablesError) return "error";
  if (error) return "error";
  return done ? "complete" : "ready";
}

export function useAvdGalleryV2(appStore: AppContext): UseAvdGalleryV2 {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { appContext, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const runtime = usePrivAvdDeployV2(appContext, PRIVAVD_GALLERY_DIR);
  const { deployment, variables } = runtime;
  const lifecycle = deriveLifecycle({
    unmet,
    loading: deployment.status === "loading" || variables.loading,
    deploying: deployment.deploying,
    error: deployment.error,
    variablesError: variables.error,
    done: deployment.done,
  });

  const unmetChanged = state.baseCardContext.unmetCardPrerequisites.length !== unmet.length
    || state.baseCardContext.unmetCardPrerequisites.some((id, index) => id !== unmet[index]);
  if (state.lifecycle !== lifecycle || unmetChanged) {
    dispatch({ type: "sync", lifecycle, unmetCardPrerequisites: unmet });
  }

  const summary = lifecycle === "blocked"
    ? blockedSummary
    : lifecycle === "loading"
      ? "Loading deployment status..."
      : lifecycle === "action"
        ? "Deploying..."
        : lifecycle === "error"
          ? variables.error
            ? "Couldn't load GitHub variables"
            : deployment.error ?? "Deployment failed"
        : deployment.summary;
  const baseCardContext = getBaseCardContext(state, summary);

  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: state.lifecycle,
    });
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, state.lifecycle]);

  return {
    baseCardContext,
    privateContext: { appContext, ...runtime },
  };
}
