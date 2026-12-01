/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { PrivAvdResource } from "../../components/PrivAvdDeployCard";
import { readWrite } from "../../config/azureConfig";
import type { ArmRole, CardResourceAccessRequest } from "../../types";

export const PRIVAVD_PAW_DIR = "deployPaw";
export const HOST_POOL_DEFAULT = "paw-hostpool";
export const PRIVAVD_PAW_TITLE = "PAW Azure Virtual Desktop";
export const PRIVAVD_PAW_DESCRIPTION =
  "Deploys the Azure Virtual Desktop host pool and session host from the newest image version replicated to the region.";

export const PRIVAVD_PAW_RESOURCES = [
  { key: "TF_VAR_HOST_POOL_NAME", label: "Host pool", defaultValue: HOST_POOL_DEFAULT },
  {
    key: "TF_VAR_PAW_GROUP",
    label: "Access group",
    defaultValue: "PrivilegedAccounts",
    editable: true,
    hint: "Existing Entra group whose members can sign in to the PAW",
  },
] as const satisfies readonly PrivAvdResource[];

// Terraform's azurerm backend, without use_azuread_auth, reads the state storage account's key.
const tfStateKeyAccess = (resourceGroup: string, storageAccount: string): ArmRole => ({
  scope: { resourceGroup, resource: `Microsoft.Storage/storageAccounts/${storageAccount}`, mustExist: true },
  actions: ["Microsoft.Storage/storageAccounts/listKeys/action"],
});

const ROLE_ASSIGNMENTS = [...readWrite("Microsoft.Authorization/roleAssignments"), "Microsoft.Authorization/roleDefinitions/read"];
// The host pool's group and everything in it: the desktop, its network and firewall, the session host, and who may sign in.
const PAW_GROUP_ACTIONS = [
  ...readWrite(
    "Microsoft.Resources/subscriptions/resourceGroups",
    "Microsoft.DesktopVirtualization/hostpools",
    "Microsoft.DesktopVirtualization/workspaces",
    "Microsoft.DesktopVirtualization/applicationgroups",
    "Microsoft.DesktopVirtualization/applicationgroups/applications",
    "Microsoft.DesktopVirtualization/scalingplans",
    "Microsoft.Network/virtualNetworks",
    "Microsoft.Network/virtualNetworks/subnets",
    "Microsoft.Network/networkSecurityGroups",
    "Microsoft.Network/publicIPAddresses",
    "Microsoft.Network/routeTables",
    "Microsoft.Network/azureFirewalls",
    "Microsoft.Network/firewallPolicies",
    "Microsoft.Network/firewallPolicies/ruleCollectionGroups",
    "Microsoft.Network/privateEndpoints",
    "Microsoft.Network/privateDnsZones",
    "Microsoft.Network/privateDnsZones/virtualNetworkLinks",
    "Microsoft.Network/privateDnsZones/A",
    "Microsoft.Network/networkInterfaces",
    "Microsoft.Compute/virtualMachines",
    "Microsoft.Compute/virtualMachines/extensions",
  ),
  "Microsoft.Network/virtualNetworks/subnets/join/action",
  "Microsoft.Network/publicIPAddresses/join/action",
  ...ROLE_ASSIGNMENTS,
];
// An eligible assignment to the desktop, made through PIM.
const PIM_ELIGIBILITY = ["Microsoft.Authorization/roleEligibilityScheduleRequests/write"];

type PawNames = { hostPool: string; galleryGroup: string; imageName: string; enablePim: boolean };

// What deployPaw runs as. The autoscale role for the Azure Virtual Desktop service is assigned on the whole subscription,
// and the session host is created from the newest version of the gallery's image; Terraform state is in Core infra 2's storage.
export const pawDeployAccess = (names: PawNames, state: { resourceGroup: string; storageAccount: string }): CardResourceAccessRequest => ({
  resourceProviders: ["Microsoft.DesktopVirtualization", "Microsoft.Network", "Microsoft.Compute"],
  appConsent: [],
  armRoles: [
    tfStateKeyAccess(state.resourceGroup, state.storageAccount),
    { scope: "subscription", actions: ROLE_ASSIGNMENTS },
    {
      scope: { resourceGroup: names.galleryGroup, resource: `Microsoft.Compute/galleries/${names.galleryGroup}/images/${names.imageName}`, mustExist: true },
      actions: ["Microsoft.Compute/galleries/images/versions/read"],
    },
    { scope: { resourceGroup: `${names.hostPool}-rg` }, actions: [...PAW_GROUP_ACTIONS, ...(names.enablePim ? PIM_ELIGIBILITY : [])] },
  ],
  entraRoles: [],
});
