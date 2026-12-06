/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { StageDefinition } from "../../components/baseGithubActions/types";
import { GRAPH_PERMISSIONS } from "../../config/azureConfig";

export const GA_CLOUDFRONT_CARD_ID = "stage_GA_CloudFront" satisfies AppContextCardId;

export const GA_CLOUDFRONT_STAGE_BASE = {
  dir: "CloudFront",
  label: "GA AWS CloudFront distribution",
  description: "Builds and hosts the corporate login app in S3, then serves it through CloudFront with DNS and HTTPS. Lambda@Edge functions protect requests using Entra sign-in.",
  workflowId: "plan.yml",
  deployWorkflowId: "deploy.yml",
  azurePermissions: [GRAPH_PERMISSIONS.ApplicationReadWriteAll],
} as const satisfies Omit<StageDefinition, "prerequisites">;


