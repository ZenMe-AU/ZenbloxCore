/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useMemo, useReducer } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createGithubApi } from "../../api/github";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext, type BaseCardContext } from "../../components/useBaseCard";
import { useCardResourceAccessV2, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import { useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { functionAppFromApiUrl, getFunctionAppName, getPrivateResourceGroupName, getWebStorageAccountName } from "../../logic/naming";
import { zeninstallerPvtAccess } from "./config";
import {
  azureLoginCardId,
  cardId,
  coreInfraCardId,
  deriveStatus,
  getBaseCardContext,
  githubLoginCardId,
  initialCardContext,
  initialState,
  reducer,
  repoCardId,
  sameIds,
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
  siteBaseUrl: string | undefined;
  access: CardResourceAccessV2; // Checked once for both parts; its retry also reads again what is live.
  backend: BackendPart;
  web: WebPart;
};

export interface UsePrivateZeninstallerV2 {
  baseCardContext: BaseCardContext<Lifecycle> & { done: boolean };
  privateContext: PrivateContext & { baseCardContext: UsePrivateZeninstallerV2["baseCardContext"] };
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
  const hosting = prerequisites?.[coreInfraCardId];
  const corpName = hosting?.corpName;
  const appName = functionAppFromApiUrl(variables.values.VITE_API_URL) || (corpName ? getFunctionAppName(corpName) : "");
  const storageAccountName = variables.values.SITE_STORAGE_ACCOUNT || (corpName ? getWebStorageAccountName(corpName) : "");
  const resourceGroup = corpName ? getPrivateResourceGroupName(corpName) : "";
  // The link must point to the same storage account that receives the deployment.
  const siteBaseUrl = hosting?.siteStorageAccount === storageAccountName ? hosting.siteBaseUrl : undefined;
  const [state, dispatch] = useReducer(reducer, initialState);

  const checkedAccess = useCardResourceAccessV2({ azureAccount, subscriptionId: resourceGroup ? subscriptionId : "", tenantId }, zeninstallerPvtAccess(storageAccountName, appName, resourceGroup));
  const access: CardResourceAccessV2 = {
    ...checkedAccess,
    retry: () => {
      checkedAccess.retry();
      void queryClient.invalidateQueries({ queryKey: [cardId, "deployed-backend"] });
      void queryClient.invalidateQueries({ queryKey: [cardId, "deployed-site"] });
    },
  };
  const target = { azureAccount, subscriptionId, tenantId, api, repository: githubRepository, access, resourceGroup };
  const backend = useBackendPart(target, appName);
  const web = useWebPart(target, storageAccountName, variables.values, siteBaseUrl);

  const { lifecycle, summary } = deriveStatus(state.lifecycle, {
    prerequisitesMet: !!prerequisites,
    blockedSummary,
    checking: variables.loading || [backend, web].some((part) => part.loadingLatest || part.loadingDeployed)
      || access.status === "checking" || access.status === "idle",
    parts: [backend, web],
  });
  if (state.lifecycle !== lifecycle || !sameIds(state.baseCardContext.unmetCardPrerequisites, unmet)) {
    dispatch({ type: "sync", lifecycle, unmetCardPrerequisites: unmet });
  }
  const baseCardContext = getBaseCardContext(state, summary);

  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
      permissions: { status: "partial", azure: { resourceAccess: zeninstallerPvtAccess(storageAccountName, appName, resourceGroup) } },
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, lifecycle, storageAccountName, appName, resourceGroup]);

  return {
    baseCardContext,
    privateContext: { baseCardContext, appContext, githubRepository, variables, appName, storageAccountName, siteBaseUrl, access, backend, web },
  };
}
