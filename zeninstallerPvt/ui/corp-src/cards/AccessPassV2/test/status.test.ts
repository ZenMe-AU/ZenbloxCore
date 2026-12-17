/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from "vitest";
import { classify, resolve, toFact } from "../status";
import type { Fact, Facts } from "../types";

const ok: Fact = { status: "ok" };
const checking: Fact = { status: "checking" };
const negative: Fact = { status: "negative" };
const failed = (cause: Fact["cause"]): Fact => ({ status: "failed", cause });
const facts = (overrides: Partial<Facts> = {}): Facts => ({ signedIn: true, membership: ok, users: ok, policy: ok, ...overrides });

describe("AccessPassV2 status", () => {
  it.each([
    ["consent_required", "consent"],
    ["AADSTS65001: missing grant", "consent"],
    ["403 /users: Authorization_RequestDenied", "role"],
    ["Graph says AccessDenied", "role"],
    ["Network unavailable", "other"],
  ] as const)("classifies %s as %s", (message, cause) => {
    expect(classify(new Error(message))).toBe(cause);
  });

  it("turns query state into facts", () => {
    expect(toFact({ isPending: true, isFetching: false, error: null })).toEqual(checking);
    expect(toFact({ isPending: false, isFetching: false, error: new Error("403 /x") })).toEqual(failed("role"));
    expect(toFact({ isPending: false, isFetching: false, error: null }, true)).toEqual(negative);
    expect(toFact({ isPending: false, isFetching: false, error: null })).toEqual(ok);
  });

  it.each([
    ["signed out", facts({ signedIn: false, membership: checking, users: checking }), "blocked"],
    ["member, users failed", facts({ users: failed("other") }), "complete"],
    ["still checking", facts({ membership: negative, policy: checking }), "loading"],
    ["a check failed", facts({ membership: negative, users: failed("role") }), "error"],
    ["non-member", facts({ membership: negative }), "ready"],
  ] as const)("resolves %s to %s", (_, input, lifecycle) => {
    expect(resolve(input).lifecycle).toBe(lifecycle);
  });

  it.each([
    ["consent outranks role", facts({ membership: failed("role"), users: failed("consent") }), "consent", "error"],
    ["role outranks other failures", facts({ users: failed("other"), policy: failed("role") }), "role", "error"],
    ["failure outranks warnings", facts({ membership: negative, users: failed("other"), policy: negative }), "failed", "error"],
    ["disabled policy outranks non-member", facts({ membership: negative, policy: negative }), "tapDisabled", "warning"],
    ["non-member", facts({ membership: negative }), "notMember", "warning"],
  ] as const)("%s", (_, input, kind, severity) => {
    expect(resolve(input).issue).toMatchObject({ kind, severity });
  });

  it("reports one role issue naming every denied check", () => {
    const denied = failed("role");
    const { lifecycle, issue } = resolve(facts({ membership: denied, users: denied, policy: denied }));
    expect(lifecycle).toBe("error");
    expect(issue?.kind).toBe("role");
    expect(issue?.guidance).not.toMatch(/403|\{/);
    expect(issue?.sources).toEqual(["membership", "users", "policy"]);
  });

  it("has no issue when everything is fine or the user is signed out", () => {
    expect(resolve(facts()).issue).toBeNull();
    expect(resolve(facts({ signedIn: false, users: failed("role") })).issue).toBeNull();
  });
});
