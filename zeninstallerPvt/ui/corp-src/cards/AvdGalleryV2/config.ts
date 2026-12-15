/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { PrivAvdResource } from "../../components/PrivAvdDeployCard";
import { readWrite } from "../../config/azureConfig";
import type { ArmRole, CardResourceAccessRequest } from "../../types";
import { DEFAULT_AZURE_LOCATION } from "../../logic/naming";

export const PRIVAVD_GALLERY_DIR = "initImageGallery";
export const GALLERY_GROUP_DEFAULT = "paw_gallery";
export const USER_READ_SCOPES = ["https://graph.microsoft.com/User.Read"]; // Reading the signed-in user's own profile.
// Listed regions must offer all of these.
export const LOCATION_SERVICES: readonly `${string}/${string}`[] = ["Microsoft.DesktopVirtualization/hostPools"];
export const PRIVAVD_GALLERY_DESCRIPTION =
  "Creates the Azure Compute Gallery, image definition, and package storage account used to build and publish the privileged access workstation image.";
export const PRIVAVD_GALLERY_RESOURCES = [
  {
    key: "TF_VAR_GALLERY_RG",
    label: "Resource group",
    group: true,
    defaultValue: GALLERY_GROUP_DEFAULT,
    arm: (value) => ({ resourceGroup: value("TF_VAR_GALLERY_RG"), apiVersion: "2021-04-01" }),
  },
  {
    key: "compute-gallery",
    label: "Compute gallery",
    defaultValue: "",
    // The gallery is named after its group.
    display: (value) => value("TF_VAR_GALLERY_RG"),
    arm: (value) => ({ resourceGroup: value("TF_VAR_GALLERY_RG"), type: "Microsoft.Compute/galleries", name: value("TF_VAR_GALLERY_RG"), apiVersion: "2023-07-03" }),
  },
  {
    key: "TF_VAR_IMAGE_NAME",
    label: "Image definition",
    defaultValue: "PrivilegedWorkstation",
    arm: (value) => ({
      resourceGroup: value("TF_VAR_GALLERY_RG"),
      type: "Microsoft.Compute/galleries",
      name: `${value("TF_VAR_GALLERY_RG")}/images/${value("TF_VAR_IMAGE_NAME")}`,
      apiVersion: "2023-07-03",
    }),
  },
  { key: "TF_VAR_IMAGE_PUBLISHER", label: "Publisher", defaultValue: "Zenblox", hidden: true },
  { key: "TF_VAR_IMAGE_OFFER", label: "Offer", defaultValue: "PrivilegedWorkstation", hidden: true },
  { key: "TF_VAR_IMAGE_SKU", label: "SKU", defaultValue: "paw-win11-tl", hidden: true },
  {
    key: "TF_VAR_PAW_LOCATION",
    label: "Location",
    setting: true,
    defaultValue: DEFAULT_AZURE_LOCATION,
    editable: true,
    options: [], // AvdGalleryV2 fills in the subscription's regions.
    hint: "Azure region for every PAW resource, e.g. australiaeast",
  },
] as const satisfies readonly PrivAvdResource[];

export const AVD_GALLERY_V2_TITLE = "PAW Image Gallery" as const;

// Terraform's azurerm backend, without use_azuread_auth, reads the state storage account's key.
const tfStateKeyAccess = (resourceGroup: string, storageAccount: string): ArmRole => ({
  scope: { resourceGroup, resource: `Microsoft.Storage/storageAccounts/${storageAccount}`, mustExist: true },
  actions: ["Microsoft.Storage/storageAccounts/listKeys/action"],
});

// What initImageGallery runs as: the gallery's group, the gallery (named after the group) and its image definition, with Terraform state in Core infra 2's storage.
export const avdGalleryAccess = (galleryGroup: string, state: { resourceGroup: string; storageAccount: string }): CardResourceAccessRequest => ({
  resourceProviders: ["Microsoft.Compute", "Microsoft.Storage"] as const,
  appConsent: [] as const,
  armRoles: [
    tfStateKeyAccess(state.resourceGroup, state.storageAccount),
    {
      scope: { resourceGroup: galleryGroup },
      actions: [
        ...readWrite(
          "Microsoft.Resources/subscriptions/resourceGroups",
          "Microsoft.Compute/galleries",
          "Microsoft.Compute/galleries/images",
          "Microsoft.Storage/storageAccounts",
        ),
        "Microsoft.Resources/subscriptions/resourceGroups/delete",
        "Microsoft.Compute/galleries/delete",
        "Microsoft.Compute/galleries/images/delete",
        "Microsoft.Storage/storageAccounts/delete",
        "Microsoft.Storage/storageAccounts/listKeys/action",
      ],
    },
  ],
  entraRoles: [] as const,
});
