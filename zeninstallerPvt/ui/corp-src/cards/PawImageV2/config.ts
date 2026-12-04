/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { PrivAvdResource } from "../../components/PrivAvdDeployCard";
import { readWrite } from "../../config/azureConfig";
import type { CardResourceAccessRequest } from "../../types";

export const PRIVAVD_IMAGE_DIR = "buildImage";
export const PRIVAVD_IMAGE_TITLE = "PAW golden image";
export const PRIVAVD_IMAGE_DESCRIPTION =
  "Builds the Windows 11 privileged access workstation image with Packer and publishes a new version to the gallery. A build takes about an hour.";

export const PRIVAVD_IMAGE_RESOURCES = [
  {
    key: "gallery-resource-group",
    label: "Resource group",
    group: true,
    defaultValue: "",
    // Made by PAW image gallery 2; the build adds to it.
    display: (value) => value("TF_VAR_GALLERY_RG"),
    arm: (value) => ({ resourceGroup: value("TF_VAR_GALLERY_RG"), apiVersion: "2021-04-01" }),
  },
  {
    key: "TF_VAR_IMAGE_VERSION",
    label: "Image version",
    setting: true,
    defaultValue: "1.0",
    editable: true,
    hint: "Major.minor, e.g. 1.0",
  },
  {
    key: "TF_VAR_BUILD_VM_SIZE",
    label: "Build VM size",
    setting: true,
    defaultValue: "Standard_D4as_v6",
    editable: true,
  },
] as const satisfies readonly PrivAvdResource[];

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
];

// What buildImage runs as: the build itself, the packages it uploads to a storage account in the gallery's group with the account key,
// and the image version it publishes to the gallery (named after its group).
export const pawImageAccess = (galleryGroup: string, imageName: string): CardResourceAccessRequest => ({
  resourceProviders: ["Microsoft.Compute", "Microsoft.Network", "Microsoft.Storage", "Microsoft.KeyVault"],
  appConsent: [],
  armRoles: [
    { scope: "subscription", actions: PACKER_BUILD },
    { scope: { resourceGroup: galleryGroup }, actions: [...readWrite("Microsoft.Storage/storageAccounts"), "Microsoft.Storage/storageAccounts/listKeys/action"] },
    {
      scope: { resourceGroup: galleryGroup, resource: `Microsoft.Compute/galleries/${galleryGroup}/images/${imageName}`, mustExist: true },
      actions: readWrite("Microsoft.Compute/galleries/images/versions"),
    },
  ],
  entraRoles: [],
});
