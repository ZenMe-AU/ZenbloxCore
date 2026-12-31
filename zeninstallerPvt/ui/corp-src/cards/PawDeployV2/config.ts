/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";
import type { SelectionOption } from "../../components/ResourceRows/ResourceRows";
import { readWrite } from "../../config/azureConfig";
import type { ArmRole, CardResourceAccessRequest } from "../../types";

// Where the workflow puts a resource in Azure: its group, and its ARM type (e.g. "Microsoft.Compute/galleries") and name unless it is the group itself.
type PrivAvdArmTarget = { resourceGroup: string; type?: string; name?: string; apiVersion: string };

export type PrivAvdResource = {
  readonly key: string;
  readonly label: string;
  readonly defaultValue: string;
  readonly hint?: ReactNode;
  readonly options?: readonly SelectionOption[]; // Dropdown choices; empty falls back to typing.
  readonly optionsLoading?: boolean;
  readonly parseTyped?: (input: string) => SelectionOption | null; // Also takes typed values; null refuses one.
  readonly noMatchText?: string; // Shown when what was typed fits nothing.
  readonly optionsError?: string | null; // Why the list couldn't load.
  readonly setting?: boolean; // Workflow input saved in Prerequisites, not created.
  readonly group?: boolean; // The resource group; heads the table.
  readonly hidden?: boolean; // Not shown; always saved as defaultValue.
  // Derived from other variables; not saved.
  readonly display?: (value: (key: string) => string) => string;
  // Azure lookup target, linked once it exists.
  readonly arm?: (value: (key: string) => string) => PrivAvdArmTarget;
};

export const PRIVAVD_PAW_DIR = "deployPaw";
export const HOST_POOL_DEFAULT = "paw-hostpool";
export const PRIVAVD_PAW_TITLE = "PAW Azure Virtual Desktop" as const;

const MINUTE_OPTIONS: readonly SelectionOption[] = [
  { value: "5", label: "5 minutes" },
  { value: "15", label: "15 minutes" },
  { value: "30", label: "30 minutes" },
  { value: "60", label: "1 hour" },
  { value: "120", label: "2 hours" },
  { value: "180", label: "3 hours" },
];

// Same range as deployPaw's variables.tf.
function parseMinutes(input: string): SelectionOption | null {
  const digits = /^(\d+)(\s*minutes?)?$/i.exec(input.trim())?.[1];
  if (!digits || Number(digits) > 10080) return null;
  const minutes = Number(digits);
  if (minutes === 0) return { value: "0", label: "No limit, the VM may keep running" };
  return { value: String(minutes), label: `${minutes} ${minutes === 1 ? "minute" : "minutes"}` };
}

const minuteMenu = {
  options: MINUTE_OPTIONS,
  parseTyped: parseMinutes,
  noMatchText: "Enter a whole number of minutes from 0 to 10080.",
};

type ValueOf = (key: string) => string;
const named = (suffix: string) => (value: ValueOf) => `${value("TF_VAR_HOST_POOL_NAME")}${suffix}`;
// Something else deployPaw creates in the host pool's group, named as its Terraform names it.
const inHostPoolGroup = (key: string, label: string, type: string, apiVersion: string, name: (value: ValueOf) => string): PrivAvdResource => ({
  key,
  label,
  defaultValue: "",
  display: name,
  arm: (value) => ({ resourceGroup: `${value("TF_VAR_HOST_POOL_NAME")}-rg`, type, name: name(value), apiVersion }),
});

export const PRIVAVD_PAW_RESOURCES = [
  {
    key: "host-pool-resource-group",
    label: "Resource group",
    group: true,
    defaultValue: "",
    // deployPaw names its group after the host pool.
    display: (value) => `${value("TF_VAR_HOST_POOL_NAME")}-rg`,
    arm: (value) => ({ resourceGroup: `${value("TF_VAR_HOST_POOL_NAME")}-rg`, apiVersion: "2021-04-01" }),
  },
  {
    key: "TF_VAR_VM_SIZE",
    label: "Session host size",
    setting: true,
    defaultValue: "Standard_D4s_v4",
    options: [], // PawDeployV2 fills in the region's sizes.
  },
  {
    key: "TF_VAR_SESSION_IDLE_MINUTES",
    label: "Disconnect when idle for",
    setting: true,
    defaultValue: "60",
    ...minuteMenu,
    hint: "Apps stay open, and the user can reconnect to them.",
  },
  {
    key: "TF_VAR_SESSION_DISCONNECTED_MINUTES",
    label: "Sign out after disconnected for",
    setting: true,
    defaultValue: "5",
    ...minuteMenu,
    hint: "Unsaved work is lost. The PAW VM shuts down once no one is signed in.",
  },
  {
    key: "TF_VAR_HOST_POOL_NAME",
    label: "Host pool",
    defaultValue: HOST_POOL_DEFAULT,
    arm: (value) => ({
      resourceGroup: `${value("TF_VAR_HOST_POOL_NAME")}-rg`,
      type: "Microsoft.DesktopVirtualization/hostpools",
      name: value("TF_VAR_HOST_POOL_NAME"),
      apiVersion: "2024-04-03",
    }),
  },
  // Terraform's own default unless the environment sets TF_VAR_WORKSPACE_NAME.
  inHostPoolGroup("paw-workspace", "Workspace", "Microsoft.DesktopVirtualization/workspaces", "2024-04-03", (value) => value("TF_VAR_WORKSPACE_NAME") || "privavd-workspace"),
  inHostPoolGroup("paw-desktop-app-group", "Desktop application group", "Microsoft.DesktopVirtualization/applicationgroups", "2024-04-03", named("-Desktop")),
  inHostPoolGroup("paw-remoteapp-app-group", "RemoteApp application group", "Microsoft.DesktopVirtualization/applicationgroups", "2024-04-03", named("-RemoteApps")),
  inHostPoolGroup("paw-scaling-plan", "Scaling plan", "Microsoft.DesktopVirtualization/scalingPlans", "2024-04-03", named("-scaling")),
  inHostPoolGroup("paw-vnet", "Virtual network", "Microsoft.Network/virtualNetworks", "2024-05-01", named("-vnet")),
  inHostPoolGroup("paw-nsg", "Network security group", "Microsoft.Network/networkSecurityGroups", "2024-05-01", named("-session-hosts-nsg")),
  inHostPoolGroup("paw-private-endpoint", "Private endpoint", "Microsoft.Network/privateEndpoints", "2024-05-01", named("-connection-pe")),
  inHostPoolGroup("paw-private-dns", "Private DNS zone", "Microsoft.Network/privateDnsZones", "2020-06-01", () => "privatelink.wvd.microsoft.com"),
  // deployPaw is held to one session host.
  inHostPoolGroup("paw-session-host", "Session host", "Microsoft.Compute/virtualMachines", "2024-07-01", named("-1")),
  inHostPoolGroup("paw-session-host-disk", "Session host OS disk", "Microsoft.Compute/disks", "2024-03-02", named("-1-os")),
  inHostPoolGroup("paw-session-host-nic", "Session host network interface", "Microsoft.Network/networkInterfaces", "2024-05-01", named("-nic-1")),
  inHostPoolGroup("paw-session-host-ip", "Session host public IP", "Microsoft.Network/publicIPAddresses", "2024-05-01", named("-pip-1")),
  // The Entra group whose members can sign in to the PAW; always PrivilegedAccounts, saved for the workflow but not shown.
  { key: "TF_VAR_PAW_GROUP", label: "Access group", defaultValue: "PrivilegedAccounts", hidden: true },
] as const satisfies readonly PrivAvdResource[];

// Terraform's azurerm backend, without use_azuread_auth, reads the state storage account's key.
const tfStateKeyAccess = (resourceGroup: string, storageAccount: string): ArmRole => ({
  scope: { resourceGroup, resource: `Microsoft.Storage/storageAccounts/${storageAccount}`, mustExist: true },
  actions: ["Microsoft.Storage/storageAccounts/listKeys/action"],
});

const ROLE_ASSIGNMENTS = [...readWrite("Microsoft.Authorization/roleAssignments"), "Microsoft.Authorization/roleDefinitions/read"] as const;
// The host pool's group and everything in it: the desktop, its network, the session host, and who may sign in.
// No firewall or route table: network.tf has them commented out.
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
] as const;
// An eligible assignment to the desktop, made through PIM.
const PIM_ELIGIBILITY = ["Microsoft.Authorization/roleEligibilityScheduleRequests/write"] as const;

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
