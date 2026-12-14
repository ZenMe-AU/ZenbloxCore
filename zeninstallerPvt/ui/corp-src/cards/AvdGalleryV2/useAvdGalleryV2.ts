/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer } from "react";
import { useQuery } from "@tanstack/react-query";
import { armResourceId, getArmResource, listLocations, resourceGroupScope, type AzureLocation } from "../../api/azureArm";
import type { AppContext } from "../../appContext";
import type { AzureTokenGetter } from "../../auth/msal";
import { useCardAppContext } from "../../components/useBaseCard";
import { ARM_SCOPES } from "../../config/azureConfig";
import { useAzureTokenV2 } from "../../hooks/useAzureTokenV2";
import { useGithubTargetV2, useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useCardResourceAccessV2, type CardResourceAccessV2 } from "../../hooks/util/useAzureCardAccessV2";
import { privAvdValue, unsavedSettingKeys, usePrivAvdDeployV2, usePrivAvdDone, type PrivAvdDeploy } from "../../hooks/util/usePrivAvdDeployV2";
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
import { avdGalleryAccess, galleryTerraformDifferences, GALLERY_GROUP_DEFAULT, PRIVAVD_GALLERY_DIR, PRIVAVD_GALLERY_RESOURCES } from "./config";
import { fetchDeployReports } from "./api";

export interface UseAvdGalleryV2 {
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  privateContext: {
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
    galleryCompliance: {
      status: "not-checked" | "checking" | "not-deployed" | "compliant" | "noncompliant" | "error";
      differences: string[];
      error: string | null;
      resourceGroupId: string | null;
      refresh: () => Promise<void>;
    };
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
  const galleryValue = privAvdValue(PRIVAVD_GALLERY_RESOURCES, values);
  const galleryGroup = galleryValue("TF_VAR_GALLERY_RG") || GALLERY_GROUP_DEFAULT;
  const galleryName = galleryValue("TF_VAR_IMAGE_NAME");
  const galleryLocation = galleryValue("TF_VAR_PAW_LOCATION");
  const missingSettings = unsavedSettingKeys(PRIVAVD_GALLERY_RESOURCES, values);
  const tfState = { resourceGroup: values.TF_STATE_RESOURCE_GROUP ?? "", storageAccount: values.TF_STATE_STORAGE_ACCOUNT ?? "" };
  // Check only after names are saved.
  const tfStateIn = !!tfState.resourceGroup && !!tfState.storageAccount;
  const access = useCardResourceAccessV2({ azureAccount, subscriptionId: tfStateIn ? subscriptionId : "", tenantId }, avdGalleryAccess(galleryGroup, tfState));
  // The subscription's regions for the PAW location; when the list fails to load, the region is typed by hand.
  const locationsQuery = useQuery({
    queryKey: ["avd_gallery_v2", "locations", azureAccount?.homeAccountId, subscriptionId, tenantId],
    enabled: !!azureAccount && !!subscriptionId,
    staleTime: Infinity,
    retry: false,
    queryFn: () => listLocations(azureAccount!, subscriptionId, tenantId),
  });
  const deployment = usePrivAvdDone(lastDeploy, PRIVAVD_GALLERY_RESOURCES, variables.loading ? null : values, getAzureToken);
  const galleryComplianceEnabled = !!azureAccount && !variables.loading && missingSettings.length === 0
    && !!subscriptionId && !!galleryGroup && !!galleryName && !!galleryLocation;
  const galleryComplianceQuery = useQuery({
    queryKey: ["avd_gallery_v2", "terraform_compliance", azureAccount?.homeAccountId, tenantId, subscriptionId, galleryGroup, galleryName, galleryLocation],
    enabled: galleryComplianceEnabled,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const token = await getAzureToken(ARM_SCOPES);
      const group = await getArmResource(token, `${resourceGroupScope(subscriptionId, galleryGroup)}?api-version=2021-04-01`);
      if (!group) return { resourceGroupExists: false, differences: [] as string[] };

      const [gallery, image] = await Promise.all([
        getArmResource(token, `${armResourceId(subscriptionId, galleryGroup, "Microsoft.Compute/galleries", galleryGroup)}?api-version=2023-07-03`),
        getArmResource(token, `${armResourceId(subscriptionId, galleryGroup, "Microsoft.Compute/galleries", `${galleryGroup}/images/${galleryName}`)}?api-version=2023-07-03`),
      ]);
      return {
        resourceGroupExists: true,
        differences: galleryTerraformDifferences(
          { resourceGroup: group, gallery, image },
          {
            location: galleryLocation,
            publisher: galleryValue("TF_VAR_IMAGE_PUBLISHER"),
            offer: galleryValue("TF_VAR_IMAGE_OFFER"),
            sku: galleryValue("TF_VAR_IMAGE_SKU"),
          },
        ),
      };
    },
  });
  const galleryComplianceStatus = !galleryComplianceEnabled
    ? "not-checked"
    : galleryComplianceQuery.isFetching
      ? "checking"
      : galleryComplianceQuery.isError
        ? "error"
        : !galleryComplianceQuery.data?.resourceGroupExists
          ? "not-deployed"
          : galleryComplianceQuery.data.differences.length > 0
            ? "noncompliant"
            : "compliant";
  const lifecycle = deriveLifecycle({
    unmet,
    loading: deployment.status === "loading" || variables.loading || access.status === "checking" || galleryComplianceStatus === "checking",
    deploying: deployment.deploying,
    error: deployment.error ?? (galleryComplianceStatus === "error" ? galleryComplianceQuery.error?.message ?? "Could not check the Terraform configuration." : null),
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
            : galleryComplianceStatus === "error"
              ? `Couldn't check the gallery configuration: ${galleryComplianceQuery.error?.message ?? "unknown error"}`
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
      permissions: { status: "partial", azure: { resourceAccess: avdGalleryAccess(galleryGroup, {
        resourceGroup: values.TF_STATE_RESOURCE_GROUP ?? "", storageAccount: values.TF_STATE_STORAGE_ACCOUNT ?? "",
      }) } },
    });
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, state.lifecycle,
    galleryGroup, values.TF_STATE_RESOURCE_GROUP, values.TF_STATE_STORAGE_ACCOUNT]);

  // Deploy is offered only where the graph lets the card move to action, once its Azure access check passed.
  const deployAllowed = canTransition(state, "action") && access.status === "ready"
    && (galleryComplianceStatus === "not-checked" || galleryComplianceStatus === "not-deployed" || galleryComplianceStatus === "compliant");
  return {
    baseCardContext,
    privateContext: {
      appContext, deployment, variables, selectedEnv, fetchLog, access, deployAllowed, tenantId, getAzureToken,
      locations: locationsQuery.data ?? [], locationsLoading: locationsQuery.isLoading, locationsError: locationsQuery.error?.message ?? null,
      galleryCompliance: {
        status: galleryComplianceStatus,
        differences: galleryComplianceQuery.data?.differences ?? [],
        error: galleryComplianceQuery.error?.message ?? null,
        resourceGroupId: galleryComplianceEnabled ? resourceGroupScope(subscriptionId, galleryGroup) : null,
        refresh: async () => { await galleryComplianceQuery.refetch(); },
      },
    },
  };
}
