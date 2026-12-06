/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { StageDefinition, AzureAccount } from "./types";
import { useCardResourceAccess, type CardResourceAccess } from "../../hooks/util/useAzureCardAccess";
import { useServicePrincipalId } from "../../hooks/util/useAzurePermissions";
import { planAppAccess, stageAccess, stageProviders } from "./gaConfig";
import { useUnregisteredProviders, type UnregisteredProviders } from "../../hooks/util/useProviderRegistration";

export interface BaseGithubActionsAccessContext {
  managementAccess?: CardResourceAccess;
  planAccess?: CardResourceAccess;
  planAppError?: string;
  providers?: UnregisteredProviders;
}

export function useBaseGithubActionsAccess({
  stageDef,
  variableValues,
  azureAccount,
}: {
  stageDef: StageDefinition;
  variableValues: Record<string, string>;
  azureAccount: AzureAccount | null;
}): BaseGithubActionsAccessContext {
  const subscriptionId = variableValues.AZURE_SUBSCRIPTION_ID ?? "";
  const tenantId = variableValues.AZURE_TENANT_ID || undefined;

  // Check management access for the stage's resources
  const managementAccess = useCardResourceAccess(
    {
      azureAccount,
      subscriptionId,
      tenantId,
    },
    stageAccess(stageDef.dir),
  );

  // Check plan app service principal permissions
  const planApp = useServicePrincipalId(
    azureAccount,
    variableValues.AZURE_PLAN_CLIENT_ID ?? "",
    tenantId,
  );

  // Terraform state location
  const tfState = {
    resourceGroup: variableValues.TF_STATE_RESOURCE_GROUP ?? "",
    storageAccount: variableValues.TF_STATE_STORAGE_ACCOUNT ?? "",
  };

  // Check plan app access to terraform state
  // No subscription keeps the check idle, so a missing object id never falls back to checking the signed-in user.
  const planAccess = useCardResourceAccess(
    {
      azureAccount,
      subscriptionId: planApp.id && tfState.resourceGroup && tfState.storageAccount ? subscriptionId : "",
      tenantId,
    },
    planAppAccess(planApp.id ?? "", tfState),
  );

  // Check unregistered providers
  const providers = useUnregisteredProviders(
    {
      azureAccount,
      subscriptionId,
      tenantId,
    },
    stageProviders(stageDef.dir),
  );

  return { managementAccess, planAccess, planAppError: planApp.error, providers };
}
