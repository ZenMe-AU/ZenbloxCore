/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// Pure status resolution: query results → facts → one lifecycle and at most one issue.
// Per-user workflow errors are not facts; SetAccessPass shows them in its own row.

import { isConsentError } from "../../logic/consent";
import type { Cause, Fact, FactSource, Facts, Issue, Lifecycle, Resolution } from "./types";

export function classify(error: unknown): Cause {
  const message = error instanceof Error ? error.message : String(error);
  if (isConsentError(message)) return "consent";
  if (/^403\b/.test(message) || /authorization_requestdenied|accessdenied/i.test(message)) return "role";
  return "other";
}

export function toFact(query: { isPending: boolean; isFetching: boolean; error: unknown }, negative = false): Fact {
  if (query.isPending || query.isFetching) return { status: "checking" };
  if (query.error) return { status: "failed", cause: classify(query.error) };
  return { status: negative ? "negative" : "ok" };
}

const SOURCES: readonly FactSource[] = ["membership", "users", "policy"];
export const SOURCE_LABEL: Record<FactSource, string> = {
  membership: "your group membership", users: "user accounts", policy: "the authentication-methods policy",
};
const failedWith = (facts: Facts, cause: Cause) => SOURCES.filter((source) => facts[source].cause === cause);
const any = (facts: Facts, status: Fact["status"]) => SOURCES.some((source) => facts[source].status === status);

type Rule<T> = readonly [T, (facts: Facts) => boolean];

// First match wins. Completion means verified internal PrivilegedAccounts membership only.
export const lifecycleRules: readonly Rule<Lifecycle>[] = [
  ["blocked", (facts) => !facts.signedIn],
  ["complete", (facts) => facts.membership.status === "ok"],
  ["loading", (facts) => any(facts, "checking")],
  ["error", (facts) => any(facts, "failed")],
  ["ready", () => true],
];

const labels = (sources: FactSource[]) => sources.map((source) => SOURCE_LABEL[source]).join(", ");

type IssueRule = Rule<Pick<Issue, "kind" | "severity"> & { sources: (facts: Facts) => FactSource[]; guidance: (sources: FactSource[]) => string }>;

// First match wins; the card shows only the winning issue. Guidance is developer/log text; the UI renders by kind.
export const issueRules: readonly IssueRule[] = [
  [{
    kind: "consent", severity: "error", sources: (facts) => failedWith(facts, "consent"),
    guidance: (sources) => `Graph consent missing for ${labels(sources)}.`,
  }, (facts) => failedWith(facts, "consent").length > 0],
  [{
    kind: "role", severity: "error", sources: (facts) => failedWith(facts, "role"),
    guidance: (sources) => `Entra role denied reading ${labels(sources)}.`,
  }, (facts) => failedWith(facts, "role").length > 0],
  [{
    kind: "failed", severity: "error", sources: (facts) => failedWith(facts, "other"),
    guidance: (sources) => `Check failed for ${labels(sources)}; see the logged error.`,
  }, (facts) => failedWith(facts, "other").length > 0],
  [{
    kind: "tapDisabled", severity: "warning", sources: () => ["policy"],
    guidance: () => "Temporary Access Pass policy is disabled.",
  }, (facts) => facts.policy.status === "negative"],
  [{
    kind: "notMember", severity: "warning", sources: () => ["membership"],
    guidance: () => "You must login with an internal account that's member of PrivilegedAccounts group, which automatically mark this card as complete.",
  }, (facts) => facts.membership.status === "negative"],
];

export function firstMatch<T>(rules: readonly Rule<T>[], facts: Facts): T | undefined {
  return rules.find(([, when]) => when(facts))?.[0];
}

export function resolve(facts: Facts): Resolution {
  const lifecycle = firstMatch(lifecycleRules, facts) ?? "ready";
  const rule = facts.signedIn ? firstMatch(issueRules, facts) : undefined;
  if (!rule) return { lifecycle, issue: null };
  const sources = rule.sources(facts);
  return { lifecycle, issue: { kind: rule.kind, severity: rule.severity, sources, guidance: rule.guidance(sources) } };
}