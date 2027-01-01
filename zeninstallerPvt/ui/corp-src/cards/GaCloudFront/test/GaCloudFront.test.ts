/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { createAppContext } from "../../../appContext";
import GaCloudFront from "../GaCloudFront";
import { GA_CLOUDFRONT_CARD_ID, GA_CLOUDFRONT_DEFINITION } from "../config";

describe("GaCloudFront", () => {
  it("defines and enters through its card contract", () => {
    expect(GA_CLOUDFRONT_CARD_ID).toBe("GA_CloudFront");
    expect(GA_CLOUDFRONT_DEFINITION).toMatchObject({
      cardId: GA_CLOUDFRONT_CARD_ID,
      dir: "CloudFront",
      workflowId: "plan.yml",
      deployWorkflowId: "deploy.yml",
      planAccess: { resourceProviders: ["Microsoft.Network"], graphPermissions: ["9a5d68dd-52b0-4cc2-bd40-abcf44ac3a30"] },
    });
    expect(GA_CLOUDFRONT_DEFINITION.cardPrereqIds).toEqual(["repo_v2", "core_infra_v2", "azure_subscription_v2", "azure_app_registration_v2", "aws_sso_stack_v2"]);
    expect(GA_CLOUDFRONT_DEFINITION.actionPrereqDefs).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "varGroup", label: "Azure variables configured", keys: ["AZURE_CLIENT_ID", "AZURE_PLAN_CLIENT_ID", "AZURE_SUBSCRIPTION_ID", "AZURE_TENANT_ID"] }),
      expect.objectContaining({ type: "varGroup", label: "AWS variables configured", keys: ["AWS_ROLE_ARN"] }),
    ]));

    const access = GA_CLOUDFRONT_DEFINITION.deployAccess({ CORE_RESOURCE_GROUP: "core-rg", DNS: "example.com" });
    expect(access.armRoles).toEqual([{
      scope: { resourceGroup: "core-rg", resource: "Microsoft.Network/dnsZones/example.com" },
      actions: expect.arrayContaining(["Microsoft.Network/dnsZones/CNAME/write", "Microsoft.Network/dnsZones/CNAME/delete"]),
    }]);
    expect(access.entraRoles).toEqual(["microsoft.directory/applications/create"]);
    expect(GA_CLOUDFRONT_DEFINITION.deployAccess({}).armRoles).toEqual([]);

    const appCtx = createAppContext();
    const element = GaCloudFront({ appCtx });
    expect(element.props).toEqual({ appCtx, cardDef: GA_CLOUDFRONT_DEFINITION });
  });
});
