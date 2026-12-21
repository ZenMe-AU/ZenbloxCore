/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

export type AccessFailure = {
  kind: "denied" | "sign_in" | "network" | "unknown";
  operation: "check" | "update" | "register" | "consent" | "elevate";
  status?: number;
};

export function errorStatus(error: unknown): number | undefined {
  const visited = new Set<unknown>();
  for (let current = error; current && typeof current === "object" && !visited.has(current);) {
    visited.add(current);
    if ("status" in current && typeof current.status === "number") return current.status;
    current = current instanceof Error ? current.cause : undefined;
  }
  // Legacy API helpers expose only a leading HTTP status in their diagnostic text.
  const status = error instanceof Error ? /^(\d{3})\b/.exec(error.message)?.[1] : undefined;
  return status ? Number(status) : undefined;
}

export function classifyAccessFailure(error: unknown, operation: AccessFailure["operation"]): AccessFailure {
  const status = errorStatus(error);
  const kind = status === 403 ? "denied" : status === 401 ? "sign_in"
    : error instanceof TypeError ? "network" : "unknown";
  return { kind, operation, ...(status !== undefined ? { status } : {}) };
}

export function logAccessFailure(error: unknown, operation: AccessFailure["operation"], correlationId: string): AccessFailure {
  const failure = classifyAccessFailure(error, operation);
  console.error("[core_infra_v2] Access operation failed", { correlationId, ...failure });
  return failure;
}
