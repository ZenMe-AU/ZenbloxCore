/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ArmRole, CardResourceAccessRequest } from "../../types";
import { APP_SCOPES, ROLE_READ_SCOPES, readWrite } from "../../config/azureConfig";

const RESOURCE_PROVIDERS = [] as const;
const APP_CONSENT = [...APP_SCOPES, ...ROLE_READ_SCOPES];
const ARM_ROLES = [
  {
    scope: "subscription" as const,
    actions: [...readWrite("Microsoft.Authorization/roleAssignments"), "Microsoft.Authorization/roleDefinitions/read"] as const,
  },
] as const;

const ENTRA_ROLES = [
  "microsoft.directory/applications/create",
  "microsoft.directory/servicePrincipals/create",
  "microsoft.directory/applications/credentials/update",
] as const;

// Azure permissions this card needs to assign roles to the app's service principal.
export const azureAppRegistrationAccess = (): CardResourceAccessRequest => ({
  resourceProviders: RESOURCE_PROVIDERS,
  appConsent: APP_CONSENT,
  armRoles: ARM_ROLES,
  entraRoles: ENTRA_ROLES,
});
