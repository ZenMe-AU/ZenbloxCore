/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { GaCardDefinition } from "../../components/baseGithubActions/types";
import { AZURE_VARIABLE_KEYS, readWrite } from "../../components/baseGithubActions/gaConfig";
import { APP_SCOPES, GRANT_CONSENT_SCOPES, ROLE_READ_SCOPES } from "../../config/azureConfig";

export const GA_CLOUDFRONT_CARD_ID = "GA_CloudFront" as const;
const APPLICATION_READ_ALL = "9a5d68dd-52b0-4cc2-bd40-abcf44ac3a30";
const AWS_VARIABLE_KEYS = ["AWS_ROLE_ARN"] as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [GA_CLOUDFRONT_CARD_ID]: Record<never, never>;
  }
}

export const GA_CLOUDFRONT_DEFINITION = {
  cardId: GA_CLOUDFRONT_CARD_ID,
  cardPrereqIds: ["repo_v2", "core_infra_v2", "azure_subscription_v2", "azure_app_registration_v2", "aws_sso_stack_v2"],
  dir: "CloudFront",
  label: "AWS CloudFront GA",
  description: "Builds and hosts the corporate login app in S3, then serves it through CloudFront with DNS and HTTPS. Lambda@Edge functions protect requests using Entra sign-in.",
  workflowId: "plan.yml",
  deployWorkflowId: "deploy.yml",
  // Refreshing the plan reads the sign-in app registration.
  planAccess: { resourceProviders: ["Microsoft.Network"], graphPermissions: [APPLICATION_READ_ALL], appConsent: [...APP_SCOPES, ...GRANT_CONSENT_SCOPES] },
  deployAccess: ({ CORE_RESOURCE_GROUP, DNS }) => ({
    resourceProviders: [],
    appConsent: [...ROLE_READ_SCOPES], // Checking entraRoles reads your Entra roles.
    armRoles: CORE_RESOURCE_GROUP && DNS
      ? [{
        scope: { resourceGroup: CORE_RESOURCE_GROUP, resource: `Microsoft.Network/dnsZones/${DNS}` },
        actions: ["Microsoft.Network/dnsZones/read", ...readWrite("Microsoft.Network/dnsZones/CNAME"), "Microsoft.Network/dnsZones/CNAME/delete"],
      }]
      : [],
    entraRoles: ["microsoft.directory/applications/create"],
  }),
  actionPrereqDefs: [
    { type: "varGroup", keys: AZURE_VARIABLE_KEYS, label: "Azure variables configured" },
    { type: "varGroup", keys: AWS_VARIABLE_KEYS, label: "AWS variables configured" },
  ],
} as const satisfies GaCardDefinition;
