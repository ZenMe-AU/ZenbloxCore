/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { createAppContext } from "../../../appContext";
import { GRAPH_PERMISSIONS } from "../../../config/azureConfig";
import GaCloudFront from "../GaCloudFront";
import { GA_CLOUDFRONT_CARD_ID, GA_CLOUDFRONT_STAGE } from "../config";

describe("GaCloudFront", () => {
  it("defines its own stage, permissions, card prerequisites and inputs", () => {
    expect(GA_CLOUDFRONT_CARD_ID).toBe("stage_GA_CloudFront");
    expect(GA_CLOUDFRONT_STAGE).toMatchObject({
      cardId: GA_CLOUDFRONT_CARD_ID,
      dir: "CloudFront",
      workflowId: "plan.yml",
      deployWorkflowId: "deploy.yml",
      planAccess: { resourceProviders: ["Microsoft.Network"], graphPermissions: [GRAPH_PERMISSIONS.ApplicationReadAll] },
    });
    expect(GA_CLOUDFRONT_STAGE.prerequisiteIds).toEqual(["repo_v2", "core_infra_v2", "azure_subscription_v2", "azure_app_registration_v2", "aws_sso_stack_v2"]);
    expect(GA_CLOUDFRONT_STAGE.prerequisites).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "varGroup", label: "Azure variables configured" }),
      expect.objectContaining({ type: "varGroup", label: "AWS variables configured" }),
    ]));
  });

  it("checks the DNS zone CNAME records and app registration creation before deploying", () => {
    const access = GA_CLOUDFRONT_STAGE.deployAccess({ CORE_RESOURCE_GROUP: "core-rg", DNS: "example.com" });
    expect(access.armRoles).toEqual([{
      scope: { resourceGroup: "core-rg", resource: "Microsoft.Network/dnsZones/example.com" },
      actions: expect.arrayContaining(["Microsoft.Network/dnsZones/CNAME/write", "Microsoft.Network/dnsZones/CNAME/delete"]),
    }]);
    expect(access.entraRoles).toEqual(["microsoft.directory/applications/create"]);
    expect(GA_CLOUDFRONT_STAGE.deployAccess({}).armRoles).toEqual([]);
  });

  it("enters through appCtx like every other card", () => {
    const appCtx = createAppContext();
    const element = GaCloudFront({ appCtx });
    expect(element.props).toEqual({ appCtx, stageDef: GA_CLOUDFRONT_STAGE });
  });
});
