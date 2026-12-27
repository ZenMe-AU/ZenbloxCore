/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { InteractionRequiredAuthError } from "@azure/msal-browser";
import type { AppContext } from "../../appContext";
import { getToken } from "../../auth/msal";
import type { AccountInfo } from "@azure/msal-browser";

const GRAPH_RESOURCE = "https://graph.microsoft.com";
const OIDC_SCOPES = new Set(["openid", "profile", "email", "offline_access"]);

export type ConsentScope = Readonly<{ scope: string; resource: string; name: string }>;
type UserConsent = "available" | "consent-required" | "interaction-required";
export type ConsentResult = Readonly<{ scope: ConsentScope; user: UserConsent }>;

export function collectConsentScopes(snapshot: ReturnType<AppContext["getSnapshot"]>): ConsentScope[] {
  const found = new Map<string, ConsentScope>();
  for (const card of Object.values(snapshot.cards)) {
    if (!card?.initialised) continue;
    const azure = card.permissions.azure;
    for (const raw of [...(azure?.tokenScopes ?? []), ...(azure?.resourceAccess?.appConsent ?? [])]) {
      if (OIDC_SCOPES.has(raw.toLowerCase())) continue;
      const full = raw.includes("://") ? raw : `${GRAPH_RESOURCE}/${raw}`;
      const url = new URL(full);
      if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !url.pathname.slice(1)) {
        throw new Error(`Invalid Azure delegated scope: ${raw}`);
      }
      const resource = url.origin.toLowerCase();
      const scope = `${resource}${url.pathname}`;
      found.set(scope.toLowerCase(), { scope, resource, name: url.pathname.slice(1) });
    }
  }
  return [...found.values()].sort((a, b) => a.scope.localeCompare(b.scope));
}

function consentRequired(error: InteractionRequiredAuthError): boolean {
  return error.errorCode === "consent_required" || error.subError === "consent_required"
    || error.errorMessage.includes("AADSTS65001");
}

async function userConsent(account: AccountInfo, tenantId: string, scope: string): Promise<UserConsent> {
  try {
    await getToken(account, [scope], tenantId);
    return "available";
  } catch (error) {
    if (!(error instanceof InteractionRequiredAuthError)) throw error;
    return consentRequired(error) ? "consent-required" : "interaction-required";
  }
}

export async function checkConsent(account: AccountInfo, tenantId: string, scopes: readonly ConsentScope[]): Promise<ConsentResult[]> {
  return Promise.all(scopes.map(async (scope) => ({
    scope, user: await userConsent(account, tenantId, scope.scope),
  })));
}
