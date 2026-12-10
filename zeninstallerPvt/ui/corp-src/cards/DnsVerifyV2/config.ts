/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { DOMAIN_SCOPES } from "../../config/azureConfig";
import type { CardResourceAccessRequest } from "../../types";

// Reads the DNS zone's TXT record, then verifies the domain and makes it the default.
export const cardAccess: CardResourceAccessRequest = {
  resourceProviders: [],
  appConsent: DOMAIN_SCOPES,
  armRoles: [{ scope: "subscription", actions: ["Microsoft.Network/dnsZones/read", "Microsoft.Network/dnsZones/TXT/read"] }],
  entraRoles: ["microsoft.directory/domains/allProperties/allTasks"],
};
