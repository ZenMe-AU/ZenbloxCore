/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountInfo } from "@azure/msal-browser";
import { getToken } from "../../../auth/msal";
import { isSignedInUserInAccessPassGroup, isSignedInUserInternalMember, listAccessPassManagedUsers } from "../api";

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

describe("listAccessPassManagedUsers", () => {
  it("returns normal direct reports without group checks and only second-level adm_ group members, across pages", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url).pathname;
      const query = new URL(url).searchParams;
      calls.push(`${path}?${query}`);
      if (path === "/v1.0/groups") return json({ value: [{ id: "privileged" }] });
      if (path === "/v1.0/me/directReports/microsoft.graph.user") {
        return query.has("$skiptoken")
          ? json({ value: [
            { ...user("manager2", "normal2@example.com"), userType: "Member" },
            { ...user("not-member-direct", "normal3@example.com"), userType: "Member" },
            user("no-upn-direct", ""),
          ] })
          : json({ value: [user("manager1", "adm_direct@example.com")], "@odata.nextLink": `${graph}/me/directReports/microsoft.graph.user?$skiptoken=next` });
      }
      if (path === "/v1.0/users/manager1/directReports/microsoft.graph.user") {
        return query.has("$skiptoken")
          ? json({ value: [user("not-member", "adm_not-member@example.com")] })
          : json({
            value: [user("member", "ADM_member@example.com"), user("normal", "normal@example.com")],
            "@odata.nextLink": `${graph}/users/manager1/directReports/microsoft.graph.user?$skiptoken=next`,
          });
      }
      if (path === "/v1.0/users/manager2/directReports/microsoft.graph.user") {
        return json({ value: [user("member", "ADM_member@example.com"), user("no-upn", "")] });
      }
      if (path === "/v1.0/users/not-member-direct/directReports/microsoft.graph.user"
        || path === "/v1.0/users/no-upn-direct/directReports/microsoft.graph.user") return json({ value: [] });
      if (path.endsWith("/checkMemberGroups")) {
        expect(path).not.toContain("/manager2/");
        expect(path).not.toContain("/not-member-direct/");
        expect(JSON.parse(String(init?.body))).toEqual({ groupIds: ["privileged"] });
        return json({ value: path.includes("/member/") ? ["privileged"] : [] });
      }
      throw new Error(`Unexpected request ${url}`);
    }));

    await expect(listAccessPassManagedUsers(account, "PrivilegedAccounts", "tenant")).resolves.toEqual([
      user("manager2", "normal2@example.com"),
      user("member", "ADM_member@example.com"),
      user("not-member-direct", "normal3@example.com"),
    ]);
    expect(calls.filter((path) => path.includes("checkMemberGroups"))).toHaveLength(2);
    expect(calls.some((path) => path.includes("/users/member/directReports"))).toBe(false);
  });

  it.each([
    ["Member", "staff@example.com", true],
    ["Guest", "guest@example.com", false],
    ["Member", "guest#EXT#@example.com", false],
    ["Member", "guest#ext#@example.com", false],
    [undefined, "unknown@example.com", false],
    ["Member", "", false],
  ])("requires internal normal targets (type=%s, UPN=%s)", async (userType, upn, included) => {
    const target = user("normal-target", upn);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/groups?")) return json({ value: [{ id: "privileged" }] });
      if (url.includes("/me/directReports/")) {
        expect(new URL(url).searchParams.get("$select")).toContain("userType");
        return json({ value: [{ ...target, userType }] });
      }
      if (url.includes("/users/normal-target/directReports/")) return json({ value: [] });
      throw new Error(`Unexpected request ${url}`);
    }));
    await expect(listAccessPassManagedUsers(account, "PrivilegedAccounts", "tenant")).resolves.toEqual(included ? [target] : []);
  });

  it.each([
    [{ value: [] }, "not found"],
    [{ value: [{ id: "one" }, { id: "two" }] }, "More than one"],
  ])("reports missing or ambiguous groups", async (response, message) => {
    vi.stubGlobal("fetch", vi.fn(async () => json(response)));
    await expect(listAccessPassManagedUsers(account, "PrivilegedAccounts", "tenant")).rejects.toThrow(message);
  });

  it("fails rather than returning partial results when membership cannot be checked", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/groups?")) return json({ value: [{ id: "privileged" }] });
      if (url.includes("/me/directReports/")) return json({ value: [user("manager", "normal@example.com")] });
      if (url.includes("/users/manager/directReports/")) return json({ value: [user("member", "adm_member@example.com")] });
      return json({ error: "denied" }, 403);
    }));
    await expect(listAccessPassManagedUsers(account, "PrivilegedAccounts", "tenant")).rejects.toThrow("403");
  });

  it("rejects pagination links outside Graph", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("/groups?")
      ? json({ value: [{ id: "privileged" }] })
      : json({ value: [], "@odata.nextLink": "https://example.com/steal-token" })));
    await expect(listAccessPassManagedUsers(account, "PrivilegedAccounts", "tenant")).rejects.toThrow("unexpected direct reports URL");
  });
});
