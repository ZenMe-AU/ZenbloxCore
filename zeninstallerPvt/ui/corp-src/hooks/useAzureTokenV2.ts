/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback } from "react";
import type { AppContext, SharedCardDataById } from "../appContext";
import { getToken, type AzureTokenGetter } from "../auth/msal";
import type { CardIdSharing } from "./useGithubVariablesV2";

export type AzureLoginCardId = CardIdSharing<Pick<SharedCardDataById["azure_login_v2"], "azureAccount" | "azureTenantId">>;

export function useAzureTokenV2(appContext: ReturnType<AppContext["getSnapshot"]>, azureLoginCardId: AzureLoginCardId, prerequisitesMet: boolean) {
  const azureLogin = appContext.cards[azureLoginCardId];
  const azureAccount = prerequisitesMet && azureLogin?.initialised ? azureLogin.azureAccount : null;
  const tenantId = (prerequisitesMet && azureLogin?.initialised ? azureLogin.azureTenantId : null) || undefined;
  const loginTitle = azureLogin?.initialised ? azureLogin.title : "Azure sign-in";
  const getAzureToken: AzureTokenGetter = useCallback(async (scopes: string[]) => {
    if (!azureAccount) throw new Error(`Sign in on the ${loginTitle} card first`);
    return getToken(azureAccount, scopes, tenantId);
  }, [azureAccount, tenantId, loginTitle]);
  return { azureAccount, tenantId, getAzureToken };
}
