/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { awsConsoleRoleName, awsSamlProviderName } from "../../config/awsConfig";
import { APP_SCOPES, CLAIMS_POLICY_SCOPES, GROUPS_SCOPES } from "../../config/azureConfig";
import type { CardResourceAccessRequest } from "../../types";

export const AWS_SSO_V2_TITLE = "AWS App Registration" as const;
export const AWS_SSO_ADMIN_GROUPS = ["PrivilegedAccounts", "PrivilegedAccountApproved"] as const;
export const AWS_SSO_SCOPES = [...APP_SCOPES, ...GROUPS_SCOPES, ...CLAIMS_POLICY_SCOPES] as const;

// Claims policy needs Application Administrator.
export const cardAccess: CardResourceAccessRequest = {
  resourceProviders: [],
  appConsent: AWS_SSO_SCOPES,
  armRoles: [],
  entraRoles: [
    "microsoft.directory/applicationTemplates/instantiate",
    "microsoft.directory/applications/create",
    "microsoft.directory/servicePrincipals/create",
    "microsoft.directory/applications/basic/update",
    "microsoft.directory/servicePrincipals/basic/update",
    "microsoft.directory/servicePrincipals/credentials/update",
    "microsoft.directory/servicePrincipals/appRoleAssignedTo/update",
    "microsoft.directory/servicePrincipals/policies/update",
  ],
};

export const awsRoleClaim = (accountId: string, tenantId: string, access: "admin" | "readonly") =>
  `arn:aws:iam::${accountId}:role/${awsConsoleRoleName(tenantId, access)},arn:aws:iam::${accountId}:saml-provider/${awsSamlProviderName(tenantId)}`;
