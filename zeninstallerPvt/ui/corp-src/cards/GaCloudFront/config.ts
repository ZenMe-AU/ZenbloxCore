/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { StageDefinition } from "../../components/baseGithubActions/types";
import { GRAPH_PERMISSIONS, readWrite } from "../../config/azureConfig";
import { AWS_VARIABLE_KEYS, AZURE_VARIABLE_KEYS } from "../../logic/variables";

export const GA_CLOUDFRONT_CARD_ID = "stage_GA_CloudFront" as const;

declare module "../../appContext" {
  interface SharedCardDataById {
    [GA_CLOUDFRONT_CARD_ID]: Record<never, never>;
  }
}

export const GA_CLOUDFRONT_STAGE = {
  cardId: GA_CLOUDFRONT_CARD_ID,
  prerequisiteIds: ["repo_v2", "core_infra_v2", "azure_subscription_v2", "azure_app_registration_v2", "aws_sso_stack_v2"],
  dir: "CloudFront",
  label: "GA AWS CloudFront distribution",
  description: "Builds and hosts the corporate login app in S3, then serves it through CloudFront with DNS and HTTPS. Lambda@Edge functions protect requests using Entra sign-in.",
  workflowId: "plan.yml",
  deployWorkflowId: "deploy.yml",
  // Refreshing the plan reads the sign-in app registration.
  planAccess: { resourceProviders: ["Microsoft.Network"], graphPermissions: [GRAPH_PERMISSIONS.ApplicationReadAll] },
  deployAccess: ({ CORE_RESOURCE_GROUP, DNS }) => ({
    resourceProviders: [],
    appConsent: [],
    armRoles: CORE_RESOURCE_GROUP && DNS
      ? [{
        scope: { resourceGroup: CORE_RESOURCE_GROUP, resource: `Microsoft.Network/dnsZones/${DNS}` },
        actions: ["Microsoft.Network/dnsZones/read", ...readWrite("Microsoft.Network/dnsZones/CNAME"), "Microsoft.Network/dnsZones/CNAME/delete"],
      }]
      : [],
    entraRoles: ["microsoft.directory/applications/create"],
  }),
  prerequisites: [
    { type: "varGroup", keys: AZURE_VARIABLE_KEYS, label: "Azure variables configured" },
    { type: "varGroup", keys: AWS_VARIABLE_KEYS, label: "AWS variables configured" },
  ],
} as const satisfies StageDefinition;
