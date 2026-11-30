/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useMemo, useReducer, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createGithubApi } from "../../api/github";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext, type BaseCardContext } from "../../components/useBaseCard";
import { useCardResourceAccessV2, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import { useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { functionAppFromApiUrl, getFunctionAppName, getWebStorageAccountName } from "../../logic/naming";
import { zeninstallerPvtAccess } from "./config";
import {
  azureLoginCardId,
  canLifecycleTransition,
  cardId,
  deriveStatus,
  getBaseCardContext,
  githubLoginCardId,
  initialCardContext,
  initialState,
  reducer,
  repoCardId,
  subscriptionCardId,
  type Lifecycle,
} from "./stateMachine";
import type { GithubTarget } from "./useLatestBuild";
import { useBackendPart, type BackendPart } from "./useBackendPart";
import { useWebPart, type WebPart } from "./useWebPart";

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  githubRepository: GithubTarget | null;
  variables: UseGithubVariablesV2;
  appName: string;
  storageAccountName: string;
  access: CardResourceAccessV2; // Checked once for both parts; its retry also reads again what is live.
  backend: BackendPart;
  web: WebPart;
};

export interface UsePrivateZeninstallerV2 {
  baseCardContext: BaseCardContext<Lifecycle>;
  privateContext: PrivateContext;
}

// Checks Azure access for both parts up front, then each part only builds and deploys itself.
export function usePrivateZeninstallerV2(appStore: AppContext): UsePrivateZeninstallerV2 {
  const queryClient = useQueryClient();
  const { appContext, prerequisites, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const azureAccount = prerequisites?.[azureLoginCardId].azureAccount ?? null;
  const tenantId = prerequisites?.[azureLoginCardId].azureTenantId || undefined;
  const subscriptionId = prerequisites?.[subscriptionCardId].azureSubscription?.id ?? "";
  const githubRepository = prerequisites?.[repoCardId].githubRepository ?? null;
  // GitHub is called from the browser whichever way GitHub login 2 got its token.
  const githubLogin = appContext.cards[githubLoginCardId];
  const githubToken = prerequisites && githubLogin?.initialised ? githubLogin.githubToken : null;
  const api = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const variables = useGithubVariablesV2({ target: githubRepository, api });
  const appName = functionAppFromApiUrl(variables.values.VITE_API_URL) || getFunctionAppName(subscriptionId);
  const storageAccountName = variables.values.SITE_STORAGE_ACCOUNT || getWebStorageAccountName(subscriptionId);
  const [state, dispatch] = useReducer(reducer, initialState);

  const checkedAccess = useCardResourceAccessV2({ azureAccount, subscriptionId, tenantId }, zeninstallerPvtAccess(storageAccountName, appName));
  const access: CardResourceAccessV2 = {
    ...checkedAccess,
    retry: () => {
      checkedAccess.retry();
      void queryClient.invalidateQueries({ queryKey: [cardId, "deployed-backend"] });
      void queryClient.invalidateQueries({ queryKey: [cardId, "deployed-site"] });
    },
  };
  const target = { azureAccount, subscriptionId, tenantId, api, repository: githubRepository, access };
  const backend = useBackendPart(target, appName);
  const web = useWebPart(target, storageAccountName, variables.values);

  const prerequisitesMet = !!prerequisites;
  const status = deriveStatus(state, {
    prerequisitesMet,
    blockedSummary,
    checking: variables.loading || [backend, web].some((part) => part.loadingLatest || part.loadingDeployed)
      || access.status === "checking" || access.status === "idle",
    parts: [backend, web],
  });
  const { lifecycle, firstCheckDone } = status;
  const baseCardContext = getBaseCardContext(status, unmet);
  useEffect(() => {
    if (!prerequisitesMet) dispatch({ type: "blocked" });
    else if (firstCheckDone) dispatch({ type: "first-check-finished" });
  }, [prerequisitesMet, firstCheckDone]);
  // The graph documents the derived moves; flag one it doesn't list so the diagram gets fixed, not the card blocked.
  const previousLifecycleRef = useRef(lifecycle);
  useEffect(() => {
    const previous = previousLifecycleRef.current;
    previousLifecycleRef.current = lifecycle;
    if (import.meta.env.DEV && previous !== lifecycle && !canLifecycleTransition(previous, lifecycle)) {
      console.warn(`${cardId}: ${previous} → ${lifecycle} is not in stateGraph`);
    }
  }, [lifecycle]);

  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, lifecycle]);

  return {
    baseCardContext,
    privateContext: { appContext, githubRepository, variables, appName, storageAccountName, access, backend, web },
  };
}
