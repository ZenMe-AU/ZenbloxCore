/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer } from "react";
import { useQuery } from "@tanstack/react-query";
import { getArmResource, resourceGroupScope /* , storageAccountScope */ } from "../../api/azureArm";
import { ARM_SCOPES } from "../../config/azureConfig";
import type { AppContext } from "../../appContext";
import type { AzureTokenGetter } from "../../auth/msal";
import { useCardAppContext } from "../../components/baseCard/useBaseCard";
import { useAzureTokenV2 } from "../../hooks/useAzureTokenV2";
import { useGithubTargetV2, useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useCardResourceAccessV2, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import { unsavedSettingKeys, usePrivAvdDeployV2, usePrivAvdDone, type PrivAvdDeploy } from "../../hooks/util/usePrivAvdDeployV2";
import { DEFAULT_AZURE_LOCATION } from "../../logic/naming";
import { getAzureVmSizePickerUrl, getLatestGalleryImageVersion, listTrustedLaunchVmSizes, type AzureVmSize } from "./azure";
import { galleryImageVersion, /* packageStorageAccount, */ PRIVAVD_IMAGE_DIR, PRIVAVD_IMAGE_RESOURCES, /* packageStorageAccountName, */ pawImageAccess } from "./config";
import { canTransition, cardId, getBaseCardContext, initialCardContext, initialState, reducer, type Lifecycle, azureLoginCardId, githubLoginCardId, repoCardId } from "./stateMachine";
import { fetchDeployReports } from "./api";

export interface UsePawImageV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: {
    baseCardContext: UsePawImageV2["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    deployment: PrivAvdDeploy;
    variables: UseGithubVariablesV2;
    selectedEnv: ReturnType<typeof useGithubTargetV2>["selectedEnv"];
    fetchLog: ReturnType<typeof useGithubTargetV2>["fetchLog"];
    access: CardResourceAccessV2;
    deployAllowed: boolean;
    tenantId: string | undefined; // Portal links open in this tenant.
    getAzureToken: AzureTokenGetter; // Finds the deployed resources in Azure.
    vmSizes: AzureVmSize[]; // What the build VM can be in the PAW region; empty means the size is typed.
    vmSizesLoading: boolean;
    vmSizesError: string | null;
    vmSizePickerUrl: string | null; // The portal's size picker for the same subscription and region; null until both are known.
    latestImageVersion: string | null; // The version the last build published; null before the first one.
    // packageAccountName: string | null; // The storage account the build uploads its packages to; null until it is worked out.
    galleryLocationCheck: {
      status: "not-checked" | "checking" | "not-deployed" | "compliant" | "mismatch" | "error";
      configuredLocation: string;
      actualLocation: string | null;
      resourceGroupName: string;
      resourceGroupId: string | null;
      error: string | null;
      refresh: () => Promise<void>;
    };
  };
}

function deriveLifecycle(unmet: readonly string[], loading: boolean, deploying: boolean, variablesError: boolean, error: string | null, done: boolean, missingSettings: readonly string[]): Lifecycle {
  if (unmet.length > 0) return "blocked";
  if (deploying) return "action";
  if (loading) return "loading";
  if (variablesError || error) return "error";
  if (missingSettings.length > 0) return "configure"; // A removed setting undoes complete too.
  return done ? "complete" : "ready";
}

export function usePawImageV2(appStore: AppContext): UsePawImageV2 {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { appContext, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const { githubApi, githubSession, fetchLog, target, selectedEnv } = useGithubTargetV2(appContext, { githubLoginCardId, repoCardId }, unmet.length === 0);
  const { azureAccount, tenantId, getAzureToken } = useAzureTokenV2(appContext, azureLoginCardId, unmet.length === 0);
  const lastDeploy = usePrivAvdDeployV2({
    dir: PRIVAVD_IMAGE_DIR,
    account: target?.account ?? null,
    repoName: target?.repository.name ?? "",
    selectedEnv,
    githubSession,
    fetchDeployReports,
    getAzureToken,
  });
  const variables = useGithubVariablesV2({ target, api: githubApi });
  const { values } = variables;
  // Checked as Azure login 2's account against the subscription and gallery the workflow reads from the environment, once they are in.
  const subscriptionId = variables.loading ? "" : values.AZURE_SUBSCRIPTION_ID ?? "";
  // The build VM's sizes in the PAW region; when the list fails to load, the size is typed by hand.
  // Until PAW image gallery 2 saves the region, the one its Location starts at, so the list is there either way.
  const location = values.TF_VAR_PAW_LOCATION || DEFAULT_AZURE_LOCATION;
  const vmSizesQuery = useQuery({
    queryKey: ["paw_image_v2", "vm_sizes", azureAccount?.homeAccountId, subscriptionId, location, tenantId],
    enabled: !!azureAccount && !!subscriptionId && !!location,
    staleTime: Infinity,
    retry: false,
    queryFn: () => listTrustedLaunchVmSizes(azureAccount!, subscriptionId, location, tenantId),
  });
  const galleryGroup = values.TF_VAR_IMAGE_GALLERY_NAME ?? "";
  // Winget-Repo was removed; nothing uses this account.
  // const packageAccountQuery = useQuery({
  //   queryKey: ["paw_image_v2", "package_account", subscriptionId, galleryGroup],
  //   enabled: !!subscriptionId && !!galleryGroup,
  //   staleTime: Infinity,
  //   queryFn: () => packageStorageAccountName(subscriptionId, galleryGroup),
  // });
  const configuredLocation = values.TF_VAR_PAW_LOCATION ?? "";
  const galleryLocationCheckEnabled = !!azureAccount && !variables.loading && !!subscriptionId && !!galleryGroup && !!configuredLocation;
  const galleryLocationQuery = useQuery({
    queryKey: ["paw_image_v2", "gallery_location", azureAccount?.homeAccountId, tenantId, subscriptionId, galleryGroup, configuredLocation /* , packageAccountQuery.data */],
    enabled: galleryLocationCheckEnabled, // && !!packageAccountQuery.data
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const token = await getAzureToken(ARM_SCOPES);
      const resourceGroup = await getArmResource(token, `${resourceGroupScope(subscriptionId, galleryGroup)}?api-version=2021-04-01`);
      // const [resourceGroup, packageAccount] = await Promise.all([
      //   getArmResource(token, `${resourceGroupScope(subscriptionId, galleryGroup)}?api-version=2021-04-01`),
      //   getArmResource(token, `${storageAccountScope(subscriptionId, galleryGroup, packageAccountQuery.data!)}?api-version=2023-01-01`),
      // ]);
      const normalizeLocation = (value: string | undefined) => (value ?? "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      const expectedLocation = normalizeLocation(configuredLocation);
      const resourceGroupMismatch = !!resourceGroup && normalizeLocation(resourceGroup.location) !== expectedLocation;
      // const packageAccountMismatch = !!packageAccount && normalizeLocation(packageAccount.location) !== expectedLocation;
      const actualLocation = resourceGroup?.location ?? null;
      // const actualLocation = resourceGroupMismatch
      //   ? resourceGroup.location ?? null
      //   : packageAccountMismatch
      //     ? packageAccount.location ?? null
      //     : resourceGroup?.location ?? packageAccount?.location ?? null;
      return {
        resourceGroupExists: !!resourceGroup,
        mismatch: resourceGroupMismatch, // || packageAccountMismatch
        actualLocation,
      };
    },
  });
  const galleryLocationCheckStatus = !galleryLocationCheckEnabled
    ? "not-checked"
    : /* packageAccountQuery.isLoading || */ galleryLocationQuery.isFetching
      ? "checking"
      : /* packageAccountQuery.isError || */ galleryLocationQuery.isError
        ? "error"
        : !galleryLocationQuery.data?.resourceGroupExists
          ? "not-deployed"
          : galleryLocationQuery.data.mismatch
            ? "mismatch"
            : "compliant";
  const imageName = values.TF_VAR_IMAGE_NAME ?? "";
  // Looked up again after each build.
  const latestVersionQuery = useQuery({
    queryKey: ["paw_image_v2", "latest_version", azureAccount?.homeAccountId, subscriptionId, galleryGroup, imageName, tenantId, lastDeploy.report?.deployedAt],
    enabled: !!azureAccount && !!subscriptionId && !!galleryGroup && !!imageName,
    staleTime: Infinity,
    retry: false,
    queryFn: () => getLatestGalleryImageVersion(azureAccount!, subscriptionId, galleryGroup, imageName, tenantId),
  });
  // Check only after names are saved.
  const access = useCardResourceAccessV2(
    { azureAccount, subscriptionId: galleryGroup && imageName ? subscriptionId : "", tenantId },
    pawImageAccess(galleryGroup, imageName),
  );
  const builtResources = [...PRIVAVD_IMAGE_RESOURCES, galleryImageVersion(latestVersionQuery.data ?? null) /* , ...(packageAccountQuery.data ? [packageStorageAccount(packageAccountQuery.data)] : []) */];
  const deployment = usePrivAvdDone(lastDeploy, builtResources, variables.loading ? null : values, getAzureToken);
  const missingSettings = unsavedSettingKeys(PRIVAVD_IMAGE_RESOURCES, values);
  const lifecycle = deriveLifecycle(unmet, deployment.status === "loading" || variables.loading || access.status === "checking"
    || galleryLocationCheckStatus === "checking",
    deployment.deploying, variables.error, deployment.error
    ?? (galleryLocationCheckStatus === "error"
      ? galleryLocationQuery.error?.message /* ?? packageAccountQuery.error?.message */ ?? "Could not check the PAW gallery location."
      : null),
    deployment.done, missingSettings);
  const unmetChanged = state.baseCardContext.unmetCardPrerequisites.length !== unmet.length
    || state.baseCardContext.unmetCardPrerequisites.some((id, index) => id !== unmet[index]);
  if (state.lifecycle !== lifecycle || unmetChanged) dispatch({ type: "sync", lifecycle, unmetCardPrerequisites: unmet });

  const summary = lifecycle === "blocked"
    ? blockedSummary
    : lifecycle === "loading"
      ? "Loading image build status..."
      : lifecycle === "action"
        ? "Building image..."
        : lifecycle === "error"
          ? variables.error ? "Couldn't load GitHub variables"
            : galleryLocationCheckStatus === "error" ? `Couldn't check the PAW gallery location: ${galleryLocationQuery.error?.message /* ?? packageAccountQuery.error?.message */ ?? "unknown error"}`
              : deployment.error ?? "Image build failed"
          : lifecycle === "configure"
            ? `Set ${missingSettings.join(", ")}`
            : deployment.summary;
  const baseCardContext = getBaseCardContext(state, summary);
  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: state.lifecycle,
      permissions: { status: "partial", azure: { resourceAccess: pawImageAccess(galleryGroup, imageName) } },
    });
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, state.lifecycle, galleryGroup, imageName]);

  // Deploy is offered only where the graph lets the card move to action, once its Azure access check passed.
  const deployAllowed = state.lifecycle !== "configure" && canTransition(state, "action") && access.status === "ready"
    && galleryLocationCheckStatus !== "checking" && galleryLocationCheckStatus !== "mismatch" && galleryLocationCheckStatus !== "error";
  return { baseCardContext, privateContext: { baseCardContext, appContext, deployment, variables, selectedEnv, fetchLog, access, deployAllowed, tenantId, getAzureToken,
    vmSizes: vmSizesQuery.data ?? [], vmSizesLoading: vmSizesQuery.isLoading, vmSizesError: vmSizesQuery.error?.message ?? null,
    vmSizePickerUrl: subscriptionId && location ? getAzureVmSizePickerUrl(tenantId, subscriptionId, location, values.TF_VAR_BUILD_VM_SIZE ?? "") : null,
    latestImageVersion: latestVersionQuery.data ?? null,
    // packageAccountName: packageAccountQuery.data ?? null,
    galleryLocationCheck: {
      status: galleryLocationCheckStatus,
      configuredLocation,
      actualLocation: galleryLocationQuery.data?.actualLocation ?? null,
      resourceGroupName: galleryGroup,
      resourceGroupId: galleryLocationCheckEnabled ? resourceGroupScope(subscriptionId, galleryGroup) : null,
      error: galleryLocationQuery.error?.message /* ?? packageAccountQuery.error?.message */ ?? null,
      refresh: async () => { await galleryLocationQuery.refetch(); },
    } } };
}
