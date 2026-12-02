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
export const PRIVAVD_GALLERY_DESCRIPTION =
  "Creates the Azure Compute Gallery and the image definition the privileged access workstation image is published to.";
export const PRIVAVD_GALLERY_RESOURCES = [
  { key: "TF_VAR_GALLERY_RG", label: "Compute gallery", defaultValue: GALLERY_GROUP_DEFAULT },
  { key: "TF_VAR_IMAGE_NAME", label: "Image definition", defaultValue: "PrivilegedWorkstation" },
  { key: "TF_VAR_IMAGE_PUBLISHER", label: "Publisher", defaultValue: "Zenblox" },
  { key: "TF_VAR_IMAGE_OFFER", label: "Offer", defaultValue: "PrivilegedWorkstation" },
  { key: "TF_VAR_IMAGE_SKU", label: "SKU", defaultValue: "paw-win11-tl" },
  {
    key: "TF_VAR_PAW_LOCATION",
    label: "Location",
    defaultValue: DEFAULT_AZURE_LOCATION,
    editable: true,
    hint: "Azure region for every PAW resource, e.g. australiaeast",
  },
] as const satisfies readonly PrivAvdResource[];

export const AVD_GALLERY_V2_TITLE = "PAW image gallery 2";

// Terraform's azurerm backend, without use_azuread_auth, reads the state storage account's key.
const tfStateKeyAccess = (resourceGroup: string, storageAccount: string): ArmRole => ({
  scope: { resourceGroup, resource: `Microsoft.Storage/storageAccounts/${storageAccount}`, mustExist: true },
  actions: ["Microsoft.Storage/storageAccounts/listKeys/action"],
});

// What initImageGallery runs as: the gallery's group, the gallery (named after the group) and its image definition, with Terraform state in Core infra 2's storage.
export const avdGalleryAccess = (galleryGroup: string, state: { resourceGroup: string; storageAccount: string }): CardResourceAccessRequest => ({
  resourceProviders: ["Microsoft.Compute"],
  appConsent: [],
  armRoles: [
    tfStateKeyAccess(state.resourceGroup, state.storageAccount),
    {
      scope: { resourceGroup: galleryGroup },
      actions: readWrite("Microsoft.Resources/subscriptions/resourceGroups", "Microsoft.Compute/galleries", "Microsoft.Compute/galleries/images"),
    },
  ],
  entraRoles: [],
});
