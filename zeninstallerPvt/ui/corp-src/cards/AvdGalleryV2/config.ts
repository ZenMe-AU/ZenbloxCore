/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { PrivAvdResource } from "../../components/PrivAvdDeployCard";
import { readWrite } from "../../config/azureConfig";
import type { ArmRole, CardResourceAccessRequest } from "../../types";
import { DEFAULT_AZURE_LOCATION } from "../../logic/naming";
import type { ArmResource } from "../../api/azureArm";

export const PRIVAVD_GALLERY_DIR = "initImageGallery";
export const GALLERY_GROUP_DEFAULT = "paw_gallery";
export const GALLERY_RESOURCE_GROUP_PURPOSE = "paw-golden-image";
export const GALLERY_DESCRIPTION = "Golden images for Privileged Access Workstations";
export const PRIVAVD_GALLERY_DESCRIPTION =
  "Creates the Azure Compute Gallery and the image definition the privileged access workstation image is published to.";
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

export type GalleryTerraformExpected = {
  location: string;
  publisher: string;
  offer: string;
  sku: string;
};

export function galleryTerraformDifferences(
  deployed: { resourceGroup: ArmResource; gallery: ArmResource | null; image: ArmResource | null },
  expected: GalleryTerraformExpected,
): string[] {
  const differences: string[] = [];
  const normalizeLocation = (location: string | undefined) => (location ?? "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  const expectedLocation = normalizeLocation(expected.location);
  const resourceGroupTags = deployed.resourceGroup.tags ?? {};

  if (normalizeLocation(deployed.resourceGroup.location) !== expectedLocation
    || resourceGroupTags.purpose !== GALLERY_RESOURCE_GROUP_PURPOSE
    || Object.keys(resourceGroupTags).length !== 1) {
    differences.push("resource group location or purpose tag");
  }

  if (!deployed.gallery) {
    differences.push("compute gallery is missing");
  } else if (
    normalizeLocation(deployed.gallery.location) !== expectedLocation
    || deployed.gallery.properties?.description !== GALLERY_DESCRIPTION
  ) {
    differences.push("compute gallery location or description");
  }

  if (!deployed.image) {
    differences.push("image definition is missing");
  } else {
    const properties = deployed.image.properties;
    const trustedLaunch = properties?.features?.some(
      (feature) => feature.name === "SecurityType" && feature.value === "TrustedLaunchSupported",
    ) ?? false;
    if (
      normalizeLocation(deployed.image.location) !== expectedLocation
      || properties?.osType !== "Windows"
      || properties.hyperVGeneration !== "V2"
      || !trustedLaunch
      || properties.identifier?.publisher !== expected.publisher
      || properties.identifier.offer !== expected.offer
      || properties.identifier.sku !== expected.sku
    ) {
      differences.push("image definition settings");
    }
  }

  return differences;
}

// Terraform's azurerm backend, without use_azuread_auth, reads the state storage account's key.
const tfStateKeyAccess = (resourceGroup: string, storageAccount: string): ArmRole => ({
  scope: { resourceGroup, resource: `Microsoft.Storage/storageAccounts/${storageAccount}`, mustExist: true },
  actions: ["Microsoft.Storage/storageAccounts/listKeys/action"],
});

// What initImageGallery runs as: the gallery's group, the gallery (named after the group) and its image definition, with Terraform state in Core infra 2's storage.
export const avdGalleryAccess = (galleryGroup: string, state: { resourceGroup: string; storageAccount: string }): CardResourceAccessRequest => ({
  resourceProviders: ["Microsoft.Compute"] as const,
  appConsent: [] as const,
  armRoles: [
    tfStateKeyAccess(state.resourceGroup, state.storageAccount),
    {
      scope: { resourceGroup: galleryGroup },
      actions: readWrite("Microsoft.Resources/subscriptions/resourceGroups", "Microsoft.Compute/galleries", "Microsoft.Compute/galleries/images"),
    },
  ],
  entraRoles: [] as const,
});
