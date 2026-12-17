/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { isInternalTenantMember } from "../api";

describe("isInternalTenantMember", () => {
  it("accepts only members without an external UPN", () => {
    expect(isInternalTenantMember({ userType: "Member", userPrincipalName: "user@contoso.com" })).toBe(true);
    expect(isInternalTenantMember({ userType: "Guest", userPrincipalName: "guest@contoso.com" })).toBe(false);
    expect(isInternalTenantMember({ userType: "Member", userPrincipalName: "guest_example.com#EXT#@contoso.onmicrosoft.com" })).toBe(false);
    expect(isInternalTenantMember({ userType: "Member", userPrincipalName: "guest_example.com#ext#@contoso.onmicrosoft.com" })).toBe(false);
  });
});
