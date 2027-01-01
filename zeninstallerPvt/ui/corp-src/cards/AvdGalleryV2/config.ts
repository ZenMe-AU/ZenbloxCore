/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";
import type { SelectionOption } from "../../components/ResourceRows/ResourceRows";
import { readWrite } from "../../config/azureConfig";
import type { ArmRole, CardResourceAccessRequest } from "../../types";
import { DEFAULT_AZURE_LOCATION } from "../../logic/naming";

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
  readonly hidden?: boolean; // Not shown; always saved as defaultValue.
  // Derived from other variables; not saved.
  readonly display?: (value: (key: string) => string) => string;
  // Azure lookup target, linked once it exists.
  readonly arm?: (value: (key: string) => string) => PrivAvdArmTarget;
};

export const PRIVAVD_GALLERY_DIR = "initImageGallery";
export const GALLERY_GROUP_DEFAULT = "paw_gallery";
export const USER_READ_SCOPES = ["https://graph.microsoft.com/User.Read"]; // Reading the signed-in user's own profile.
// Listed regions must offer all of these.
export const LOCATION_SERVICES: readonly `${string}/${string}`[] = ["Microsoft.DesktopVirtualization/hostPools"];
export const PRIVAVD_GALLERY_RESOURCES = [
  {
    key: "TF_VAR_IMAGE_GALLERY_NAME",
    label: "Resource group",
    group: true,
    defaultValue: GALLERY_GROUP_DEFAULT,
    arm: (value) => ({ resourceGroup: value("TF_VAR_IMAGE_GALLERY_NAME"), apiVersion: "2021-04-01" }),
  },
  {
    key: "compute-gallery",
    label: "Compute gallery",
    defaultValue: "",
    // The gallery is named after its group.
    display: (value) => value("TF_VAR_IMAGE_GALLERY_NAME"),
    arm: (value) => ({ resourceGroup: value("TF_VAR_IMAGE_GALLERY_NAME"), type: "Microsoft.Compute/galleries", name: value("TF_VAR_IMAGE_GALLERY_NAME"), apiVersion: "2023-07-03" }),
  },
  {
    key: "TF_VAR_IMAGE_NAME",
    label: "Image definition",
    defaultValue: "PrivilegedWorkstation",
    arm: (value) => ({
      resourceGroup: value("TF_VAR_IMAGE_GALLERY_NAME"),
      type: "Microsoft.Compute/galleries",
      name: `${value("TF_VAR_IMAGE_GALLERY_NAME")}/images/${value("TF_VAR_IMAGE_NAME")}`,
      apiVersion: "2023-07-03",
    }),
  },
  { key: "TF_VAR_IMAGE_PUBLISHER", label: "Publisher", defaultValue: "Zenblox", hidden: true },
  { key: "TF_VAR_IMAGE_OFFER", label: "Offer", defaultValue: "PrivilegedWorkstation", hidden: true },
  { key: "TF_VAR_IMAGE_SKU", label: "SKU", defaultValue: "paw-win11-tl", hidden: true },
  {
    key: "TF_VAR_PAW_LOCATION",
    label: "Deployment Location",
    setting: true,
    defaultValue: DEFAULT_AZURE_LOCATION,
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
  // Winget-Repo was removed; nothing uses the package storage account.
  resourceProviders: ["Microsoft.Compute" /* , "Microsoft.Storage" */] as const,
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
          // "Microsoft.Storage/storageAccounts",
        ),
        "Microsoft.Resources/subscriptions/resourceGroups/delete",
        "Microsoft.Compute/galleries/delete",
        "Microsoft.Compute/galleries/images/delete",
        // "Microsoft.Storage/storageAccounts/delete",
        // "Microsoft.Storage/storageAccounts/listKeys/action",
      ],
    },
  ],
  entraRoles: [] as const,
});
