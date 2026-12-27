/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { GROUPS_SCOPES, ROLE_READ_SCOPES, USER_SCOPES, readWrite } from "../../config/azureConfig";
import type { CardResourceAccessRequest } from "../../types";

export const CARD_DESCRIPTION = "Closes the access that setup left open. Do this last, when everything else works.";

export const BREAK_GLASS_GROUP = "BreakGlassUsers";

// Graph needs both to turn off security defaults or turn on a policy.
export const POLICY_SCOPES = ["https://graph.microsoft.com/Policy.Read.All", "https://graph.microsoft.com/Policy.ReadWrite.ConditionalAccess"];
export const AUTHORIZATION_SCOPES = ["https://graph.microsoft.com/Policy.ReadWrite.Authorization"];
export const BREAK_GLASS_SCOPES = [...GROUPS_SCOPES, ...USER_SCOPES, ...ROLE_READ_SCOPES];

export const BREAK_GLASS_ALERT = "zeninstaller-break-glass-sign-in";

export const HOST_POOL_DEFAULT = "paw-hostpool";

// What serves the private installer; groupId is the part its private endpoint opens.
export const HOSTS = {
  site: { label: "Frontend", type: "Microsoft.Storage/storageAccounts", apiVersion: "2023-01-01", groupId: "web", dnsZone: "privatelink.web.core.windows.net", endpoint: "zeninstaller-frontend-pe" },
  api: { label: "Backend", type: "Microsoft.Web/sites", apiVersion: "2023-12-01", groupId: "sites", dnsZone: "privatelink.azurewebsites.net", endpoint: "zeninstaller-backend-pe" },
} as const;
export type HostKey = keyof typeof HOSTS;
export const HOST_KEYS: readonly HostKey[] = ["site", "api"];

// The PAW's own network, named as deployPaw's Terraform names it.
export const pawNetwork = (hostPool: string) => ({ resourceGroup: `${hostPool}-rg`, virtualNetwork: `${hostPool}-vnet`, subnet: "private-endpoints" });

export type Names = { hostPool: string; resourceGroup: string; site: string; api: string }; // resourceGroup holds the site and API.

const hostActions = (type: string) => [`${type}/read`, `${type}/write`, `${type}/PrivateEndpointConnectionsApproval/action`];

const hostRoles = ({ hostPool, resourceGroup, site, api }: Names): CardResourceAccessRequest["armRoles"] => [
  {
    scope: { resourceGroup: pawNetwork(hostPool).resourceGroup, mustExist: true },
    actions: [
      "Microsoft.Network/virtualNetworks/read",
      "Microsoft.Network/virtualNetworks/join/action",
      "Microsoft.Network/virtualNetworks/subnets/join/action",
      "Microsoft.Network/privateDnsZones/join/action",
      ...readWrite(
        "Microsoft.Network/privateEndpoints",
        "Microsoft.Network/privateEndpoints/privateDnsZoneGroups",
        "Microsoft.Network/privateDnsZones",
        "Microsoft.Network/privateDnsZones/virtualNetworkLinks",
      ),
    ],
  },
  ...(resourceGroup ? [
    { scope: { resourceGroup, resource: `${HOSTS.site.type}/${site}`, locate: true, mustExist: true }, actions: hostActions(HOSTS.site.type) },
    { scope: { resourceGroup, resource: `${HOSTS.api.type}/${api}`, locate: true, mustExist: true }, actions: hostActions(HOSTS.api.type) },
  ] : []),
];

// Null names: nothing in Azure to lock yet.
export const cardAccess = (names: Names | null): CardResourceAccessRequest => ({
  resourceProviders: names ? ["Microsoft.Network"] : [],
  appConsent: [...POLICY_SCOPES, ...AUTHORIZATION_SCOPES, ...BREAK_GLASS_SCOPES],
  armRoles: names ? hostRoles(names) : [],
  entraRoles: [
    "microsoft.directory/conditionalAccessPolicies/basic/update",
    "microsoft.directory/authorizationPolicy/basic/update",
  ],
});
