/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { azFetch, GRAPH } from "../../api/azureFetch";
import { getToken } from "../../auth/msal";
import { APP_SCOPES } from "../../config/azureConfig";
import type { AzureAccount } from "../../types";

// Matches on subject alone, as ensureFederatedCredential does.
export async function hasFederatedCredential(account: AzureAccount, clientId: string, subject: string, tenantId?: string, signal?: AbortSignal): Promise<boolean> {
  const token = await getToken(account, APP_SCOPES, tenantId);
  signal?.throwIfAborted();
  const data = await azFetch(token, GRAPH, `/applications(appId='${encodeURIComponent(clientId)}')/federatedIdentityCredentials`, { signal });
  return !!data?.value?.some((credential: { subject?: string }) => credential.subject === subject);
}
