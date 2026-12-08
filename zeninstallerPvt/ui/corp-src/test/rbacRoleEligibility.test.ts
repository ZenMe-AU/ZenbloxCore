/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { ensureRbacRoleEligibility } from "../api/azureArm";

vi.mock("../auth/msal", () => ({ getToken: async () => "token" }));

const account = { tenantId: "t" } as AccountInfo;
const scope = "/providers/Microsoft.Management/managementGroups/t";
const refusal = JSON.stringify({ error: { code: "RoleAssignmentRequestPolicyValidationFailed", message: "The following policy rules failed: ExpirationRule - The policy does not allow permanent assignment" } });

// No eligibility yet; a request is answered by what its expiration asks for.
function stubAzure(answer: (expirationType: string) => Response) {
  const requested: { type: string; duration?: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, options?: RequestInit) => {
    if (options?.method !== "PUT") return new Response(JSON.stringify({ value: [] }), { status: 200 });
    const { expiration } = JSON.parse(String(options.body)).properties.scheduleInfo;
    requested.push(expiration);
    return answer(expiration.type);
  }));
  return requested;
}

afterEach(() => vi.unstubAllGlobals());

it("reports that the role's PIM policy refuses a permanent eligibility, without asking for anything else", async () => {
  const requested = stubAzure((type) => (type === "NoExpiration" ? new Response(refusal, { status: 400 }) : new Response("{}", { status: 201 })));
  await expect(ensureRbacRoleEligibility(account, scope, "group-1", "Owner")).resolves.toBe("permanentRefused");
  expect(requested).toEqual([{ type: "NoExpiration" }]);
});

it("asks for the duration it is given, and passes a refusal of that on", async () => {
  const requested = stubAzure(() => new Response("{}", { status: 201 }));
  await expect(ensureRbacRoleEligibility(account, scope, "group-1", "Owner", undefined, "P365D")).resolves.toBe("created");
  expect(requested).toEqual([{ type: "AfterDuration", duration: "P365D" }]);

  stubAzure(() => new Response(refusal, { status: 400 }));
  await expect(ensureRbacRoleEligibility(account, scope, "group-1", "Owner", undefined, "P365D")).rejects.toThrow("ExpirationRule");
});

it("keeps the permanent eligibility where the policy allows it, and passes any other refusal on", async () => {
  const requested = stubAzure(() => new Response("{}", { status: 201 }));
  await expect(ensureRbacRoleEligibility(account, scope, "group-1", "Owner")).resolves.toBe("created");
  expect(requested).toEqual([{ type: "NoExpiration" }]);

  stubAzure(() => new Response("denied", { status: 403 }));
  await expect(ensureRbacRoleEligibility(account, scope, "group-1", "Owner")).rejects.toThrow("403");
});
