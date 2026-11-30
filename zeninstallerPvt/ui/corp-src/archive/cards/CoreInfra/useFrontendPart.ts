/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  resourceGroupExists,
  findStorageAccountGroup,
} from "../../../api/azureArm";
import type { ProvisionModule } from "../../../logic/provisioning";
import { STORAGE_NAME, frontendPart, useResourceName, type ResourceName } from "./provisioningParts";
import {
  PRIVATE_LOG_ANALYTICS,
  PRIVATE_RESOURCE_GROUP,
  getWebStorageAccountName,
} from "../../../logic/naming";
import { createResultStorage } from "../../../logic/resultStorage";
import type { ResettableHook, AzureTarget, CardHook } from "../../../types";

export type PrivateFrontendInfraResult = {
  subscriptionId: string;
  siteStorageAccount: string;
  siteStorageGroup?: string; // An existing account can sit in another group; missing on results saved before it was recorded.
  tenantId: string;
  installerClientId: string;
};

export interface UseFrontendPartParams extends AzureTarget {
  location: string; // The card's region, shared by every part.
  variableValues: Record<string, string>;
  // Origins the browser calls /register and /negotiate from; without them every session fails on CORS.
  allowedOrigins: string[];
}

export interface UseFrontendPart extends Pick<CardHook, "done">, ResettableHook {
  provisioning: ProvisionModule; // This part's tasks, for a card that runs several parts as one graph.
  siteStorage: ResourceName; // The account that serves the site.
  checking: boolean; // Azure hasn't said yet whether the group and the site storage are there.
  resourceGroupName: string;
  lawName: string;
  result: PrivateFrontendInfraResult | null;
  resultMatches: boolean;
  runNonce: number;
}

const RESULT_KEY = "zeninstaller_private_env_result";
const { save: saveResult, load: loadResult } = createResultStorage<PrivateFrontendInfraResult>(RESULT_KEY);

// What the private installer site needs before its upload: group, workspace, site storage and sign-in app, built from the browser.
export function useFrontendPart({
  azureAccount,
  subscriptionId,
  tenantId,
  location,
  allowedOrigins,
  variableValues,
}: UseFrontendPartParams): UseFrontendPart {
  const [result, setResult] = useState<PrivateFrontendInfraResult | null>(loadResult);
  const [runNonce, setRunNonce] = useState(0);

  const resourceGroupName = PRIVATE_RESOURCE_GROUP;
  const lawName = PRIVATE_LOG_ANALYTICS;
  // Derived from the subscription so re-runs reuse it; editable because the name is global to Azure.
  const siteStorage = useResourceName({ azureAccount, subscriptionId, tenantId, location }, STORAGE_NAME, variableValues.SITE_STORAGE_ACCOUNT || getWebStorageAccountName(subscriptionId));
  const webStorageAccountName = siteStorage.name;

  const resultMatches = !!result && result.subscriptionId === subscriptionId;

  // Completion is read back from Azure and the GitHub environment, never from this browser's record.
  // Keyed by the names it reads, so an answer for an old site storage name never counts for a new one.
  const existsKey = azureAccount && subscriptionId ? [azureAccount.homeAccountId, subscriptionId, tenantId, resourceGroupName, webStorageAccountName, runNonce].join("|") : null;
  const [exists, setExists] = useState<{ key: string; found: boolean }>();
  useEffect(() => {
    if (!existsKey || !azureAccount) return;
    let cancelled = false;
    void Promise.all([
      resourceGroupExists(azureAccount, subscriptionId, resourceGroupName, tenantId).catch(() => false),
      findStorageAccountGroup(azureAccount, subscriptionId, webStorageAccountName, tenantId).catch(() => null),
    ]).then(([rg, storage]) => {
      if (!cancelled) setExists({ key: existsKey, found: rg && !!storage });
    });
    return () => {
      cancelled = true;
    };
  }, [existsKey, azureAccount, subscriptionId, tenantId, resourceGroupName, webStorageAccountName]);
  const currentExists = exists?.key === existsKey ? exists : undefined;
  const done = currentExists?.found === true && !!variableValues.VITE_AZURE_CLIENT_ID;

  const provisioning = useMemo<ProvisionModule>(() => ({
    id: "private_frontend_infra",
    label: "Frontend hosting",
    onComplete: (output) => {
      const finished: PrivateFrontendInfraResult = {
        subscriptionId,
        siteStorageAccount: webStorageAccountName,
        siteStorageGroup: output<{ group: string }>("webStorage").group,
        tenantId: tenantId || (azureAccount?.tenantId ?? ""),
        installerClientId: output<string>("installerApp"),
      };
      setResult(finished);
      saveResult(finished);
      setRunNonce((n) => n + 1);
    },
    tasks: frontendPart({ azureAccount, subscriptionId, tenantId, location, resourceGroupName, lawName, webStorageAccountName, allowedOrigins }),
  }), [allowedOrigins, lawName, resourceGroupName, azureAccount, location, subscriptionId, tenantId, webStorageAccountName]);

  const reset = useCallback(() => {
    setResult(null);
    saveResult(null);
  }, []);

  return {
    siteStorage,
    checking: !!existsKey && !currentExists,
    provisioning,
    done,
    reset,
    result,
    resultMatches,
    runNonce,
    resourceGroupName,
    lawName,
  };
}
