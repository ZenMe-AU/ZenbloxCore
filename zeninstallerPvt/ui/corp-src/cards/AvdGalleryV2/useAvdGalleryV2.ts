/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer } from "react";
import { useQuery } from "@tanstack/react-query";
import { getArmResource, listLocations, resourceGroupScope, type AzureLocation } from "../../api/azureArm";
import type { AppContext } from "../../appContext";
import type { AzureTokenGetter } from "../../auth/msal";
import { useCardAppContext } from "../../components/baseCard/useBaseCard";
import { ARM_SCOPES } from "../../config/azureConfig";
import { useAzureTokenV2 } from "../../hooks/useAzureTokenV2";
import { useGithubTargetV2, useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useCardResourceAccessV2, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import { unsavedSettingKeys, usePrivAvdDeployV2, usePrivAvdDone, type PrivAvdDeploy } from "../../hooks/util/usePrivAvdDeployV2";
import {
  canTransition,
  cardId,
  getBaseCardContext,
  initialCardContext,
  initialState,
  reducer,
  type Lifecycle,
  azureLoginCardId,
  githubLoginCardId,
  repoCardId,
} from "./stateMachine";
import { avdGalleryAccess, GALLERY_GROUP_DEFAULT, LOCATION_SERVICES, PRIVAVD_GALLERY_DIR, PRIVAVD_GALLERY_RESOURCES, USER_READ_SCOPES } from "./config";
import { fetchDeployReports, getUsageLocation, listServiceLocations } from "./api";
import { keepSupportedLocations, suggestAzureLocation } from "./location";

export interface UseAvdGalleryV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: {
    baseCardContext: UseAvdGalleryV2["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    deployment: PrivAvdDeploy;
    variables: UseGithubVariablesV2;
    selectedEnv: ReturnType<typeof useGithubTargetV2>["selectedEnv"];
    fetchLog: ReturnType<typeof useGithubTargetV2>["fetchLog"];
    access: CardResourceAccessV2;
    deployAllowed: boolean;
    tenantId: string | undefined; // Portal links open in this tenant.
    getAzureToken: AzureTokenGetter; // Finds the deployed resources in Azure.
    locations: AzureLocation[]; // The subscription's regions for the PAW location; empty means the region is typed.
    locationsLoading: boolean;
    locationsError: string | null;
    suggestedLocation: string; // Filled in until a region is saved.
    locationMismatch: { galleryGroup: string; existing: string; configured: string } | null; // The existing gallery group is in another region.
    refreshGroupLocation: () => void;
  };
}

function deriveLifecycle({
  unmet,
  loading,
  deploying,
  error,
  variablesError,
  done,
  missingSettings,
}: {
  unmet: readonly string[];
  loading: boolean;
  deploying: boolean;
  error: string | null;
  variablesError: boolean;
  done: boolean;
  missingSettings: readonly string[];
}): Lifecycle {
  if (unmet.length > 0) return "blocked";
  if (deploying) return "action";
  if (loading) return "loading";
  if (variablesError) return "error";
  if (error) return "error";
  if (missingSettings.length > 0) return "configure"; // A removed setting undoes complete too.
  return done ? "complete" : "ready";
}

export function useAvdGalleryV2(appStore: AppContext): UseAvdGalleryV2 {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { appContext, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const { githubApi, githubSession, fetchLog, target, selectedEnv } = useGithubTargetV2(appContext, { githubLoginCardId, repoCardId }, unmet.length === 0);
  const { azureAccount, tenantId, getAzureToken } = useAzureTokenV2(appContext, azureLoginCardId, unmet.length === 0);
  const lastDeploy = usePrivAvdDeployV2({
    dir: PRIVAVD_GALLERY_DIR,
    account: target?.account ?? null,
    repoName: target?.repository.name ?? "",
    selectedEnv,
    githubSession,
    fetchDeployReports,
    getAzureToken,
  });
  const variables = useGithubVariablesV2({ target, api: githubApi });
  const { values } = variables;
  // Checked as Azure login 2's account against the subscription and names the workflow reads from the environment, once they are in.
  const subscriptionId = variables.loading ? "" : values.AZURE_SUBSCRIPTION_ID ?? "";
  const tfState = { resourceGroup: values.TF_STATE_RESOURCE_GROUP ?? "", storageAccount: values.TF_STATE_STORAGE_ACCOUNT ?? "" };
  // Check only after names are saved.
  const tfStateIn = !!tfState.resourceGroup && !!tfState.storageAccount;
  const access = useCardResourceAccessV2({ azureAccount, subscriptionId: tfStateIn ? subscriptionId : "", tenantId }, avdGalleryAccess(values.TF_VAR_IMAGE_GALLERY_NAME || GALLERY_GROUP_DEFAULT, tfState));
  // The subscription's regions for the PAW location; when the list fails to load, the region is typed by hand.
  const locationsQuery = useQuery({
    queryKey: ["avd_gallery_v2", "locations", azureAccount?.homeAccountId, subscriptionId, tenantId],
    enabled: !!azureAccount && !!subscriptionId,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const [locations, ...supported] = await Promise.all([
        listLocations(azureAccount!, subscriptionId, tenantId),
        ...LOCATION_SERVICES.map((service) => listServiceLocations(azureAccount!, subscriptionId, service, tenantId).catch((error: unknown) => {
          console.warn(`[${cardId}] couldn't read where a service is offered:`, service, error);
          return null;
        })),
      ]);
      return keepSupportedLocations(locations, supported);
    },
  });
  const countryQuery = useQuery({
    queryKey: ["avd_gallery_v2", "country", azureAccount?.homeAccountId, tenantId],
    enabled: !!azureAccount,
    staleTime: Infinity,
    retry: false,
    queryFn: () => getUsageLocation(azureAccount!, tenantId).catch((error: unknown) => {
      console.warn(`[${cardId}] couldn't read the signed-in user's country:`, error);
      return null;
    }),
  });
  // Defaults fill once, so wait for it.
  const suggestionLoading = !values.TF_VAR_PAW_LOCATION && (locationsQuery.isLoading || countryQuery.isLoading);
  const deployment = usePrivAvdDone(lastDeploy, PRIVAVD_GALLERY_RESOURCES, variables.loading ? null : values, getAzureToken);
  const missingSettings = unsavedSettingKeys(PRIVAVD_GALLERY_RESOURCES, values);
  const suggestedLocation = suggestAzureLocation(countryQuery.data, locationsQuery.data);
  const galleryGroup = values.TF_VAR_IMAGE_GALLERY_NAME || GALLERY_GROUP_DEFAULT;
  const groupLocationQuery = useQuery({
    queryKey: ["avd_gallery_v2", "group_location", azureAccount?.homeAccountId, subscriptionId, tenantId, galleryGroup, lastDeploy.report?.deployedAt],
    enabled: !!azureAccount && !!subscriptionId,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      try {
        const token = await getAzureToken(ARM_SCOPES);
        const group = await getArmResource(token, `${resourceGroupScope(subscriptionId, galleryGroup)}?api-version=2021-04-01`);
        return group?.location ?? null;
      } catch (error) {
        console.warn(`[${cardId}] couldn't read the region of ${galleryGroup}:`, error);
        return null;
      }
    },
  });
  // Typed regions can be display names.
  const configuredLocation = (values.TF_VAR_PAW_LOCATION || suggestedLocation).toLowerCase().replaceAll(" ", "");
  const groupLocation = groupLocationQuery.data;
  const locationMismatch = !variables.loading && !suggestionLoading && groupLocation && groupLocation !== configuredLocation
    ? { galleryGroup, existing: groupLocation, configured: configuredLocation }
    : null;
  const lifecycle = deriveLifecycle({
    unmet,
    loading: deployment.status === "loading" || variables.loading || access.status === "checking" || suggestionLoading,
    deploying: deployment.deploying,
    error: deployment.error,
    variablesError: variables.error,
    done: deployment.done,
    missingSettings,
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
      permissions: { status: "partial", azure: { tokenScopes: USER_READ_SCOPES, resourceAccess: avdGalleryAccess(values.TF_VAR_IMAGE_GALLERY_NAME || GALLERY_GROUP_DEFAULT, {
        resourceGroup: values.TF_STATE_RESOURCE_GROUP ?? "", storageAccount: values.TF_STATE_STORAGE_ACCOUNT ?? "",
      }) } },
    });
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, state.lifecycle,
    values.TF_VAR_IMAGE_GALLERY_NAME, values.TF_STATE_RESOURCE_GROUP, values.TF_STATE_STORAGE_ACCOUNT]);

  // Deploy is offered only where the graph lets the card move to action, once its Azure access check passed.
  const deployAllowed = state.lifecycle !== "configure" && canTransition(state, "action") && access.status === "ready";
  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext, deployment, variables, selectedEnv, fetchLog, access, deployAllowed, tenantId, getAzureToken,
      locations: locationsQuery.data ?? [], locationsLoading: locationsQuery.isLoading, locationsError: locationsQuery.error?.message ?? null,
      suggestedLocation, locationMismatch,
      refreshGroupLocation: () => void groupLocationQuery.refetch(),
    },
  };
}
