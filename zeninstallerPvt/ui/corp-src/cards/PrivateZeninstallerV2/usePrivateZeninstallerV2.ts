/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useMemo, useReducer, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createGithubApi } from "./github";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext } from "../../components/baseCard/useBaseCard";
import { useCardResourceAccessV2 } from "./useAzureCardAccessV2";
import { useGithubVariablesV2 } from "./useGithubVariablesV2";
import { functionAppFromApiUrl, getFunctionAppName, getPrivateResourceGroupName, getWebStorageAccountName } from "../../logic/naming";
import { backendDeployAccess, webDeployAccess, zeninstallerPvtAccess } from "./config";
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
} from "./stateMachine";
import { useBackendPart } from "./useBackendPart";
import { useWebPart } from "./useWebPart";
import { accessErrorMessage, reportError } from "./errors";
import type { UsePrivateZeninstallerV2 } from "./types";

const backendAccessErrors = { formatCheckError: accessErrorMessage, onCheckError: (error: unknown, id: string) => reportError("check backend access", error, id, true) };
const webAccessErrors = { formatCheckError: accessErrorMessage, onCheckError: (error: unknown, id: string) => reportError("check frontend access", error, id, true) };

// Checks Azure access for both parts up front, then each part only builds and deploys itself.
export function usePrivateZeninstallerV2(appStore: AppContext): UsePrivateZeninstallerV2 {
  const queryClient = useQueryClient();
  const [forceUnlocked, setForceUnlocked] = useState(false);
  const { appContext, prerequisites, unmet, actualUnmet, blockedSummary } = useCardAppContext(appStore, initialCardContext, forceUnlocked);
  const azureAccount = prerequisites?.[azureLoginCardId]?.azureAccount ?? null;
  const tenantId = prerequisites?.[azureLoginCardId]?.azureTenantId || undefined;
  const subscriptionId = prerequisites?.[subscriptionCardId]?.azureSubscription?.id ?? "";
  const githubRepository = prerequisites?.[repoCardId]?.githubRepository ?? null;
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
  const onPrivateSite = !!siteBaseUrl && new URL(siteBaseUrl).href === new URL(import.meta.env.BASE_URL, window.location.origin).href; // Check that we are on the base URL for private zeninstaller
  const [state, dispatch] = useReducer(reducer, initialState);

  const accessTarget = { azureAccount, subscriptionId: resourceGroup ? subscriptionId : "", tenantId };
  const checkedBackendAccess = useCardResourceAccessV2(accessTarget, backendDeployAccess(appName, resourceGroup), backendAccessErrors);
  const checkedWebAccess = useCardResourceAccessV2(accessTarget, webDeployAccess(storageAccountName, resourceGroup), webAccessErrors);
  const backendAccess = { ...checkedBackendAccess, retry: () => {
    checkedBackendAccess.retry();
    void queryClient.invalidateQueries({ queryKey: [cardId, "deployed-backend"] });
  } };
  const webAccess = { ...checkedWebAccess, retry: () => {
    checkedWebAccess.retry();
    void queryClient.invalidateQueries({ queryKey: [cardId, "deployed-site"] });
  } };
  const target = { azureAccount, subscriptionId, tenantId, api, repository: githubRepository, resourceGroup };
  const backend = useBackendPart({ ...target, access: backendAccess }, appName);
  const web = useWebPart({ ...target, access: webAccess }, storageAccountName, variables.values, siteBaseUrl);

  const { lifecycle, summary } = deriveStatus(state.lifecycle, {
    prerequisitesMet: !!prerequisites,
    blockedSummary,
    checking: variables.loading || [backend, web].some((part) => part.loadingLatest || part.loadingDeployed),
    onPrivateSite,
    hasSiteUrl: !!siteBaseUrl,
    parts: [backend, web],
  });
  if (state.lifecycle !== lifecycle || !sameIds(state.baseCardContext.unmetCardPrerequisites, unmet)) {
    dispatch({ type: "sync", lifecycle, unmetCardPrerequisites: unmet });
  }
  const baseCardContext = { ...getBaseCardContext(state, summary), unmetCardPrerequisites: actualUnmet, forceUnlocked, setForceUnlocked };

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
    privateContext: { baseCardContext, appContext, githubRepository, variables, appName, storageAccountName, siteBaseUrl, onPrivateSite, backendAccess, webAccess, backend, web },
  };
}
