/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ArmRole, GaCardDefinition, AzureAccount } from "./types";
import { useCardResourceAccess, type CardResourceAccess } from "../../hooks/util/useAzureCardAccess";
import { useServicePrincipalId } from "../../hooks/util/useAzurePermissions";
import { planAppAccess } from "./gaConfig";
import { useUnregisteredProviders, type UnregisteredProviders } from "../../hooks/util/useProviderRegistration";

export interface BaseGithubActionsAccessContext {
  managementAccess?: CardResourceAccess;
  planAccess?: CardResourceAccess;
  planAppError?: string;
  providers?: UnregisteredProviders;
}

// An empty objectId would check the signed-in user.
const checkable = (roles: readonly ArmRole[]) => roles.filter(({ scope, objectId }) =>
  objectId !== "" && (typeof scope === "string" || (!!scope.resourceGroup && !scope.resource?.endsWith("/"))));

export function useBaseGithubActionsAccess({
  cardDef,
  variableValues,
  azureAccount,
}: {
  cardDef: GaCardDefinition;
  variableValues: Record<string, string>;
  azureAccount: AzureAccount | null;
}): BaseGithubActionsAccessContext {
  const subscriptionId = variableValues.AZURE_SUBSCRIPTION_ID ?? "";
  const tenantId = variableValues.AZURE_TENANT_ID || undefined;

  // Check management access for the card's resources
  const managementAccess = useCardResourceAccess(
    {
      azureAccount,
      subscriptionId,
      tenantId,
    },
    cardDef.deployAccess(variableValues),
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

  // Check plan app access to terraform state, and the consent the plan checks need
  const planRequest = planAppAccess(planApp.id ?? "", tfState);
  const planAccess = useCardResourceAccess(
    {
      azureAccount,
      subscriptionId,
      tenantId,
    },
    { ...planRequest, appConsent: cardDef.planAccess.appConsent, armRoles: checkable(planRequest.armRoles) },
  );
  // Without consent, app lookups only fail.
  const consentUnsettled = planAccess.status === "checking" || !!planAccess.missingConsent.length;

  // Check unregistered providers
  const providers = useUnregisteredProviders(
    {
      azureAccount,
      subscriptionId,
      tenantId,
    },
    cardDef.planAccess.resourceProviders,
  );

  return { managementAccess, planAccess, planAppError: consentUnsettled ? undefined : planApp.error, providers };
}
