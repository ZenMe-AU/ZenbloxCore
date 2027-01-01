/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { beforeEach, expect, it, vi } from "vitest";
import { getGroupByName, isGroupMember } from "../../../api/azureGraph";
import { ensureRbacRoleAtScope } from "../azureArm";
import { terraformStatePart } from "../provisioningParts";

vi.mock("../../../auth/msal", async (importOriginal) => ({ ...await importOriginal<object>(), getToken: vi.fn(async () => "token") }));
vi.mock("../../../api/azureFetch", async (importOriginal) => ({ ...await importOriginal<object>(), azFetch: vi.fn(async () => ({ id: "operator" })) }));
vi.mock("../../../api/azureGraph", async (importOriginal) => ({ ...await importOriginal<object>(), getGroupByName: vi.fn(), isGroupMember: vi.fn() }));
vi.mock("../azureArm", async (importOriginal) => ({ ...await importOriginal<object>(), ensureRbacRoleAtScope: vi.fn(async () => "created") }));

const run = () => terraformStatePart({
  azureAccount: { homeAccountId: "home", tenantId: "tenant" } as never, subscriptionId: "sub", tenantId: "tenant", location: "eastus",
  corpName: "acme", spClientId: "client", resourceGroupName: "rg", lawName: "law", storageAccountName: "statestore",
}).find(({ key }) => key === "operator-rbac")!.run({ output: (() => ({ group: "rg" })) as never });

beforeEach(() => vi.mocked(ensureRbacRoleAtScope).mockClear());

it.each([
  ["PrivilegedAccounts doesn't exist yet", null, false],
  ["the operator isn't a member", { id: "group", displayName: "PrivilegedAccounts", description: "" }, false],
])("grants the operator the Terraform state role when %s", async (_when, group, member) => {
  vi.mocked(getGroupByName).mockResolvedValue(group);
  vi.mocked(isGroupMember).mockResolvedValue(member);
  await expect(run()).resolves.toMatchObject({ status: "completed", output: "operator" });
  expect(ensureRbacRoleAtScope).toHaveBeenCalledWith(expect.anything(), "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/statestore",
    "operator", "Storage Blob Data Contributor", "tenant", "User");
});

it("leaves a PrivilegedAccounts member to the group's role", async () => {
  vi.mocked(getGroupByName).mockResolvedValue({ id: "group", displayName: "PrivilegedAccounts", description: "" });
  vi.mocked(isGroupMember).mockResolvedValue(true);
  await expect(run()).resolves.toMatchObject({ status: "skipped" });
  expect(ensureRbacRoleAtScope).not.toHaveBeenCalled();
});
