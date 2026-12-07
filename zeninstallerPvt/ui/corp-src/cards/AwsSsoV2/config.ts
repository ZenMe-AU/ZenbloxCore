/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { awsConsoleRoleName, awsSamlProviderName } from "../../config/awsConfig";
import { APP_SCOPES, CLAIMS_POLICY_SCOPES, GROUPS_SCOPES } from "../../config/azureConfig";

export const AWS_SSO_V2_TITLE = "AWS App Registration" as const;
export const AWS_SSO_ADMIN_GROUPS = ["PrivilegedAccounts", "PrivilegedAccountApproved"] as const;
export const AWS_SSO_SCOPES = [...APP_SCOPES, ...GROUPS_SCOPES, ...CLAIMS_POLICY_SCOPES] as const;

export const awsRoleClaim = (accountId: string, tenantId: string, access: "admin" | "readonly") =>
  `arn:aws:iam::${accountId}:role/${awsConsoleRoleName(tenantId, access)},arn:aws:iam::${accountId}:saml-provider/${awsSamlProviderName(tenantId)}`;
