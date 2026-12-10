/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ARM, azFetch } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import { ARM_SCOPES } from "../../config/azureConfig";
import type { AzureAccount } from "../../types";

export type Subscription = { id: string; displayName: string; tenantId: string };

export async function listSubscriptions(account: AzureAccount, tenantId: string): Promise<Subscription[]> {
  const token = await getToken(account, ARM_SCOPES, tenantId);
  const subscriptions: Subscription[] = [];
  const visited = new Set<string>();
  let path: string | null = "/subscriptions?api-version=2020-01-01";
  while (path) {
    if (visited.has(path)) throw new Error("Azure returned a looping subscription list URL");
    visited.add(path);
    const page: unknown = await azFetch(token, ARM, path);
    if (!page || typeof page !== "object" || !("value" in page) || !Array.isArray(page.value)) {
      throw new Error("Azure returned an invalid subscription list");
    }
    for (const value of page.value) {
      if (!value || typeof value !== "object" || typeof value.subscriptionId !== "string"
        || typeof value.displayName !== "string" || typeof value.tenantId !== "string" || typeof value.state !== "string") {
        throw new Error("Azure returned an invalid subscription");
      }
      if (value.tenantId.toLowerCase() === tenantId.toLowerCase() && value.state === "Enabled") {
        subscriptions.push({ id: value.subscriptionId, displayName: value.displayName, tenantId: value.tenantId });
      }
    }
    const nextLink: unknown = "nextLink" in page ? page.nextLink : undefined;
    if (nextLink != null && (typeof nextLink !== "string" || !nextLink)) {
      throw new Error("Azure returned an invalid subscription list URL");
    }
    if (typeof nextLink === "string") {
      const next = new URL(nextLink, ARM);
      if (next.origin !== ARM || next.pathname !== "/subscriptions") {
        throw new Error("Azure returned an unexpected subscription list URL");
      }
      path = `${next.pathname}${next.search}`;
    } else {
      path = null;
    }
  }
  return subscriptions;
}
