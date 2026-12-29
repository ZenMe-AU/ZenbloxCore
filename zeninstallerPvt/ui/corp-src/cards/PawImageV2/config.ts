/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";
import type { SelectionOption } from "../../components/ResourceRows/ResourceRows";
import { readWrite } from "../../config/azureConfig";
// import { sha256, toHex } from "../../logic/crypto";
import type { CardResourceAccessRequest } from "../../types";

// Where the workflow puts a resource in Azure: its group, and its ARM type (e.g. "Microsoft.Compute/galleries") and name unless it is the group itself.
type PrivAvdArmTarget = { resourceGroup: string; type?: string; name?: string; apiVersion: string };

export type PrivAvdResource = {
  readonly key: string;
  readonly label: string;
  readonly defaultValue: string;
  readonly hint?: ReactNode;
  readonly options?: readonly SelectionOption[]; // Dropdown choices; empty falls back to typing.
  readonly optionsLoading?: boolean;
  readonly optionsError?: string | null; // Why the list couldn't load.
  readonly setting?: boolean; // Workflow input saved in Prerequisites, not created.
  readonly group?: boolean; // The resource group; heads the table.
  // Derived from other variables; not saved.
  readonly display?: (value: (key: string) => string) => string;
  // Azure lookup target, linked once it exists.
  readonly arm?: (value: (key: string) => string) => PrivAvdArmTarget;
};

export const PRIVAVD_IMAGE_DIR = "buildImage";
export const PRIVAVD_IMAGE_TITLE = "PAW Golden Image" as const;
export const PRIVAVD_IMAGE_DESCRIPTION =
  "Builds the Windows 11 privileged access workstation image with Packer and publishes a new version to the gallery. A build takes about an hour.";

export const PRIVAVD_IMAGE_RESOURCES = [
  {
    key: "gallery-resource-group",
    label: "Resource group",
    group: true,
    defaultValue: "",
    // Made by PAW image gallery 2; the build adds to it.
    display: (value) => value("TF_VAR_IMAGE_GALLERY_NAME"),
    arm: (value) => ({ resourceGroup: value("TF_VAR_IMAGE_GALLERY_NAME"), apiVersion: "2021-04-01" }),
  },
  {
    key: "TF_VAR_IMAGE_VERSION",
    label: "Image version",
    setting: true,
    defaultValue: "1.0",
    hint: "Major.minor, e.g. 1.0",
  },
  {
    key: "TF_VAR_BUILD_VM_SIZE",
    label: "Build VM size",
    setting: true,
    defaultValue: "Standard_D4as_v6",
    options: [], // PawImageV2 fills in the region's sizes.
  },
] as const satisfies readonly PrivAvdResource[];

// Winget-Repo was removed; nothing uses this account.
// upload-packages.ps1 names the packages' storage account after a hash of the subscription and gallery group.
// export async function packageStorageAccountName(subscriptionId: string, galleryGroup: string): Promise<string> {
//   return `pawpkg${toHex(await sha256(`${subscriptionId}/${galleryGroup}`)).slice(0, 18)}`;
// }

// The image version the last build published, linked once it is found; before any build, the name the next one will get.
export const galleryImageVersion = (latest: string | null): PrivAvdResource => ({
  key: "gallery-image-version",
  label: "Image version",
  defaultValue: "",
  display: (value) => `${value("TF_VAR_IMAGE_NAME")}/${latest ?? `${value("TF_VAR_IMAGE_VERSION")}.<build timestamp>`}`,
  ...(latest && {
    arm: (value) => ({
      resourceGroup: value("TF_VAR_IMAGE_GALLERY_NAME"),
      type: "Microsoft.Compute/galleries",
      name: `${value("TF_VAR_IMAGE_GALLERY_NAME")}/images/${value("TF_VAR_IMAGE_NAME")}/versions/${latest}`,
      apiVersion: "2023-07-03",
    }),
  }),
});

// The packages' storage account, once its name is worked out.
// export const packageStorageAccount = (accountName: string): PrivAvdResource => ({
//   key: "package-storage-account",
//   label: "Storage account",
//   defaultValue: "",
//   display: () => accountName,
//   arm: (value) => ({ resourceGroup: value("TF_VAR_IMAGE_GALLERY_NAME"), type: "Microsoft.Storage/storageAccounts", name: accountName, apiVersion: "2023-01-01" }),
// });

// Packer builds in a resource group of its own, made and removed each build: a Windows VM it reaches over WinRM, with the certificate in a Key Vault.
const PACKER_BUILD = [
  "Microsoft.Resources/subscriptions/resourceGroups/write",
  "Microsoft.Resources/subscriptions/resourceGroups/delete",
  "Microsoft.Resources/deployments/write",
  "Microsoft.Compute/virtualMachines/write",
  "Microsoft.Compute/virtualMachines/delete",
  "Microsoft.Compute/virtualMachines/deallocate/action",
  "Microsoft.Compute/virtualMachines/generalize/action",
  "Microsoft.Compute/disks/delete",
  "Microsoft.Network/virtualNetworks/write",
  "Microsoft.Network/publicIPAddresses/write",
  "Microsoft.Network/networkInterfaces/write",
  "Microsoft.KeyVault/vaults/write",
] as const;

// What buildImage runs as: the build itself and the image version it publishes to the gallery (named after its group).
export const pawImageAccess = (galleryGroup: string, imageName: string): CardResourceAccessRequest => ({
  resourceProviders: ["Microsoft.Compute", "Microsoft.Network", /* "Microsoft.Storage", */ "Microsoft.KeyVault"] as const,
  appConsent: [] as const,
  armRoles: [
    { scope: "subscription" as const, actions: PACKER_BUILD },
    // { scope: { resourceGroup: galleryGroup }, actions: [...readWrite("Microsoft.Storage/storageAccounts"), "Microsoft.Storage/storageAccounts/listKeys/action"] },
    {
      scope: { resourceGroup: galleryGroup, resource: `Microsoft.Compute/galleries/${galleryGroup}/images/${imageName}`, mustExist: true },
      actions: readWrite("Microsoft.Compute/galleries/images/versions"),
    },
  ],
  entraRoles: [] as const,
});
