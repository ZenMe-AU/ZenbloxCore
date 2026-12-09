/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { getToken } from "../../../auth/msal";
import { isSignedInUserInAccessPassGroup, isSignedInUserInternalMember, listAccessPassUsers } from "../api";
import { ACCESS_PASS_SCOPES } from "../config";

vi.mock("../../../auth/msal", () => ({ getToken: vi.fn(async () => "token") }));

const account = { tenantId: "tenant" } as AccountInfo;
const user = (id: string, upn: string) => ({ id, displayName: id, userPrincipalName: upn });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const graph = "https://graph.microsoft.com/v1.0";

afterEach(() => vi.unstubAllGlobals());

describe("isSignedInUserInternalMember", () => {
  it.each([
    [{ userType: "Member", userPrincipalName: "staff@example.com" }, true],
    [{ userType: "Guest", userPrincipalName: "guest@example.com" }, false],
    [{ userType: "Member", userPrincipalName: "guest#EXT#@example.com" }, false],
  ])("checks the signed-in user's tenant membership", async (user, expected) => {
    vi.stubGlobal("fetch", vi.fn(async () => json(user)));
    await expect(isSignedInUserInternalMember(account, "tenant")).resolves.toBe(expected);
  });

  it("rejects an incomplete user profile", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ userType: "Member" })));
    await expect(isSignedInUserInternalMember(account, "tenant")).rejects.toThrow("did not return");
  });

  it("checks external users with only the signed-in user scope", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ userType: "Guest", userPrincipalName: "guest@example.com" })));
    await expect(isSignedInUserInternalMember(account, "tenant")).resolves.toBe(false);
    expect(getToken).toHaveBeenLastCalledWith(account, ["https://graph.microsoft.com/User.Read"], "tenant");
  });
});

describe("isSignedInUserInAccessPassGroup", () => {
  it.each([true, false])("checks the signed-in user's group membership (member=%s)", async (member) => {
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/groups?")) return json({ value: [{ id: "privileged" }] });
      expect(url).toBe(`${graph}/me/checkMemberGroups`);
      expect(JSON.parse(String(init?.body))).toEqual({ groupIds: ["privileged"] });
      return json({ value: member ? ["privileged"] : [] });
    }));
    await expect(isSignedInUserInAccessPassGroup(account, "PrivilegedAccounts", "tenant")).resolves.toBe(member);
  });

  it("fails closed when the group lookup or membership check fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("/groups?")
      ? json({ value: [{ id: "privileged" }] })
      : json({ error: "denied" }, 403)));
    await expect(isSignedInUserInAccessPassGroup(account, "PrivilegedAccounts", "tenant")).rejects.toThrow("403");
  });
});

describe("Access Pass operator group lookup", () => {
  it.each([
    [{ value: [] }, "not found"],
    [{ value: [{ id: "one" }, { id: "two" }] }, "More than one"],
  ])("reports missing or ambiguous groups", async (response, message) => {
    vi.stubGlobal("fetch", vi.fn(async () => json(response)));
    await expect(isSignedInUserInAccessPassGroup(account, "PrivilegedAccounts", "tenant")).rejects.toThrow(message);
  });
});

describe("listAccessPassUsers", () => {
  it("lists all tenant users across pages without manager or target membership checks", async () => {
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      expect(init?.signal).toBe(signal);
      if (url === `${graph}/users?$select=id,displayName,userPrincipalName`) return json({
        value: [user("z-normal", "normal@example.com"), user("a-admin", "adm_admin@example.com")],
        "@odata.nextLink": `${graph}/users?$skiptoken=next`,
      });
      if (url === `${graph}/users?$skiptoken=next`) return json({
        value: [
          user("g-guest", "guest#EXT#@example.com"),
          user("z-normal", "normal@example.com"),
          { id: "fallback", userPrincipalName: "fallback@example.com" },
        ],
      });
      throw new Error(`Unexpected request ${url}`);
    });
    const signal = new AbortController().signal;
    vi.stubGlobal("fetch", fetch);
    await expect(listAccessPassUsers(account, "selected-tenant", signal)).resolves.toEqual([
      user("a-admin", "adm_admin@example.com"),
      { id: "fallback", displayName: "fallback@example.com", userPrincipalName: "fallback@example.com" },
      user("g-guest", "guest#EXT#@example.com"),
      user("z-normal", "normal@example.com"),
    ]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(getToken).toHaveBeenLastCalledWith(account, ACCESS_PASS_SCOPES, "selected-tenant");
  });

  it("fails rather than returning partial results when a later page fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (!url.includes("$skiptoken")) return json({ value: [user("normal", "normal@example.com")], "@odata.nextLink": `${graph}/users?$skiptoken=next` });
      return json({ error: "denied" }, 403);
    }));
    await expect(listAccessPassUsers(account, "tenant")).rejects.toThrow("403");
  });

  it("rejects pagination links outside Graph", async () => {
    const fetch = vi.fn(async () => json({ value: [], "@odata.nextLink": "https://example.com/steal-token" }));
    vi.stubGlobal("fetch", fetch);
    await expect(listAccessPassUsers(account, "tenant")).rejects.toThrow("unexpected user list URL");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("distinguishes an empty tenant from an invalid user list", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({ value: [] })).mockResolvedValueOnce(json({}));
    vi.stubGlobal("fetch", fetch);
    await expect(listAccessPassUsers(account, "tenant")).resolves.toEqual([]);
    await expect(listAccessPassUsers(account, "tenant")).rejects.toThrow("invalid user list");
  });
});
