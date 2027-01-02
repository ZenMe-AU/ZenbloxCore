/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  resourceGroupExists,
  findStorageAccountGroup,
  getStaticWebsiteUrl,
} from "./azureArm";
import type { ProvisionModule } from "./provisioning";
import { STORAGE_NAME, frontendPart, useResourceName, type ResourceName, type InstallerAppOutput } from "./provisioningParts";
import {
  getPrivateLogAnalyticsName,
  getWebStorageAccountName,
} from "../../logic/naming";
import { createResultStorage } from "../../logic/resultStorage";
import type { ResettableHook, AzureTarget, CardHook } from "../../types";
import { verifyInstallerRedirects } from "./api";
import { coreInfraVerification, siteStorageOrigins } from "./verification";
import { logAccessFailure } from "./accessErrors";

export type PrivateFrontendInfraResult = {
  subscriptionId: string;
  resourceGroupName: string;
  siteStorageAccount: string;
  siteStorageGroup?: string; // An existing account can sit in another group; missing on results saved before it was recorded.
  tenantId: string;
  installerClientId: string;
  siteBaseUrl?: string; // The endpoint returned by the successful update, even if its subsequent verification fails.
};

export interface UseFrontendPartParams extends AzureTarget {
  location: string; // The card's region, shared by every part.
  corpName: string;
  resourceGroupName: string;
  variableValues: Record<string, string>;
}

export interface UseFrontendPart extends Pick<CardHook, "done">, ResettableHook {
  provisioning: ProvisionModule; // This part's tasks, for a card that runs several parts as one graph.
  siteStorage: ResourceName; // The account that serves the site.
  checking: boolean; // Azure hasn't said yet whether the group and the site storage are there.
  resourceCheckError: boolean; // A group or storage lookup failed; not-found is reported separately.
  retryResourceCheck: () => void;
  siteBaseUrl: string | undefined;
  siteUrlError: boolean;
  retrySiteUrl: () => void;
  siteStorageMismatch: boolean;
  siteStorageCheckError: boolean;
  retrySiteStorageCheck: () => void;
  installerMismatch: boolean;
  installerCheckError: boolean;
  retryInstallerCheck: () => void;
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
  corpName,
  resourceGroupName,
  variableValues,
}: UseFrontendPartParams): UseFrontendPart {
  const [result, setResult] = useState<PrivateFrontendInfraResult | null>(loadResult);
  const [runNonce, setRunNonce] = useState(0);

  const lawName = corpName ? getPrivateLogAnalyticsName(corpName) : "";
  // Editable because the name is global to Azure.
  const siteStorage = useResourceName({ azureAccount: resourceGroupName ? azureAccount : null, subscriptionId, tenantId, location, resourceGroupName }, STORAGE_NAME, variableValues.SITE_STORAGE_ACCOUNT || (corpName ? getWebStorageAccountName(corpName) : ""));
  const webStorageAccountName = siteStorage.name;

  const resultMatches = !!result && result.subscriptionId === subscriptionId && result.resourceGroupName === resourceGroupName;

  // Completion is read back from Azure and the GitHub environment, never from this browser's record.
  const existsQuery = useQuery({
    queryKey: ["core_infra_v2", "frontend-exists", azureAccount?.homeAccountId, subscriptionId, tenantId, resourceGroupName, webStorageAccountName, runNonce],
    enabled: !!azureAccount && !!subscriptionId && !!resourceGroupName,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const [rg, storage] = await Promise.all([
        resourceGroupExists(azureAccount!, subscriptionId, resourceGroupName, tenantId),
        findStorageAccountGroup(azureAccount!, subscriptionId, webStorageAccountName, tenantId),
      ]);
      return { groupExists: rg, storageGroup: storage };
    },
  });
  const siteUrlQuery = useQuery({
    queryKey: ["core_infra_v2", "site-url", azureAccount?.homeAccountId, subscriptionId, tenantId, webStorageAccountName, runNonce],
    enabled: !!azureAccount && !!subscriptionId && !!existsQuery.data?.storageGroup && !existsQuery.isError,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const siteUrl = await getStaticWebsiteUrl(azureAccount!, subscriptionId, webStorageAccountName, tenantId);
      if (!siteUrl) throw new Error("The static website endpoint is not available");
      return new URL(import.meta.env.BASE_URL, siteUrl).href;
    },
  });
  useEffect(() => {
    if (siteUrlQuery.error) logAccessFailure(siteUrlQuery.error, "check", crypto.randomUUID().replaceAll("-", ""));
  }, [siteUrlQuery.error]);
  const siteStorageQuery = useQuery({
    queryKey: ["core_infra_v2", "site-storage-config", azureAccount?.homeAccountId, subscriptionId, tenantId, existsQuery.data?.storageGroup, webStorageAccountName, siteUrlQuery.data, runNonce],
    enabled: !!azureAccount && !!subscriptionId && !!existsQuery.data?.storageGroup && !!siteUrlQuery.data && !existsQuery.isError,
    staleTime: Infinity,
    retry: false,
    queryFn: () => coreInfraVerification({ subscriptionId, tenantId, location }, () => azureAccount!).staticWebsite(
      { output: () => { throw new Error("No task output available"); } },
      existsQuery.data!.storageGroup!, webStorageAccountName, siteStorageOrigins(siteUrlQuery.data!),
    ),
  });
  useEffect(() => {
    if (siteStorageQuery.error) logAccessFailure(siteStorageQuery.error, "check", crypto.randomUUID().replaceAll("-", ""));
  }, [siteStorageQuery.error]);
  const installerClientId = variableValues.VITE_AZURE_CLIENT_ID || "";
  const installerQuery = useQuery({
    queryKey: ["core_infra_v2", "installer-redirects", azureAccount?.homeAccountId, tenantId, installerClientId, siteUrlQuery.data, runNonce],
    enabled: !!azureAccount && !!installerClientId && !!siteUrlQuery.data,
    staleTime: Infinity,
    retry: false,
    queryFn: () => verifyInstallerRedirects(azureAccount!, tenantId || "", installerClientId, siteUrlQuery.data!),
  });
  useEffect(() => {
    if (installerQuery.error) logAccessFailure(installerQuery.error, "check", crypto.randomUUID().replaceAll("-", ""));
  }, [installerQuery.error]);
  const done = !existsQuery.isError && !!existsQuery.data?.groupExists && existsQuery.data.storageGroup?.toLowerCase() === resourceGroupName.toLowerCase()
    && siteStorageQuery.data === true && !siteStorageQuery.isFetching && !siteStorageQuery.isError
    && installerQuery.data === true && !installerQuery.isFetching && !installerQuery.isError;

  const provisioning = useMemo<ProvisionModule>(() => ({
    id: "private_frontend_infra",
    label: "Frontend hosting",
    onComplete: (output) => {
      const installer = output<InstallerAppOutput>("installerApp");
      const finished: PrivateFrontendInfraResult = {
        subscriptionId,
        resourceGroupName,
        siteStorageAccount: webStorageAccountName,
        siteStorageGroup: output<{ group: string }>("webStorage").group,
        tenantId: tenantId || (azureAccount?.tenantId ?? ""),
        installerClientId: installer.clientId,
        siteBaseUrl: installer.siteBaseUrl,
      };
      setResult(finished);
      saveResult(finished);
      setRunNonce((n) => n + 1);
    },
    tasks: frontendPart({ azureAccount, subscriptionId, tenantId, location, resourceGroupName, lawName, webStorageAccountName }),
  }), [lawName, resourceGroupName, azureAccount, location, subscriptionId, tenantId, webStorageAccountName]);

  const reset = useCallback(() => {
    setResult(null);
    saveResult(null);
  }, []);

  return {
    siteStorage,
    checking: existsQuery.isFetching || siteUrlQuery.isFetching || siteStorageQuery.isFetching || installerQuery.isFetching,
    resourceCheckError: existsQuery.isError,
    retryResourceCheck: () => { void existsQuery.refetch(); },
    siteBaseUrl: !existsQuery.isError && !siteUrlQuery.isError
      ? (existsQuery.data?.storageGroup ? siteUrlQuery.data : undefined)
        ?? (runNonce > 0 && resultMatches && result?.siteStorageAccount === webStorageAccountName ? result.siteBaseUrl : undefined)
      : undefined,
    siteUrlError: siteUrlQuery.isError,
    retrySiteUrl: () => { void siteUrlQuery.refetch(); },
    siteStorageMismatch: !siteStorageQuery.isFetching && !siteStorageQuery.isError && siteStorageQuery.data === false,
    siteStorageCheckError: siteStorageQuery.isError,
    retrySiteStorageCheck: () => { void siteStorageQuery.refetch(); },
    installerMismatch: !installerQuery.isFetching && !installerQuery.isError && installerQuery.data === false,
    installerCheckError: installerQuery.isError,
    retryInstallerCheck: () => { void installerQuery.refetch(); },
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
