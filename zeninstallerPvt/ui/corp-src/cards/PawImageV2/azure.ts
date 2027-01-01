/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { getToken } from "../../auth/msal";
import { azFetch, ARM, AzureHttpError } from "../../api/azureFetch";
import { ARM_SCOPES } from "../../config/azureConfig";
import type { AzureAccount } from "../../types";

export type AzureVmSize = { name: string; vCpus: number; memoryGb: number };

// The size picker the portal's Create VM page opens, filtered to what the build VM can be: Trusted Launch, x64, Gen 2, Windows prices.
// It shows each size's availability and quota and can request more; the size picked there isn't sent back. Not a documented form, so it can break.
export function getAzureVmSizePickerUrl(tenantId: string | undefined, subscriptionId: string, location: string, selectedSize: string): string {
  const json = (value: unknown) => encodeURIComponent(JSON.stringify(value));
  const pricing = { hideCost: false, pricingPlatform: "Windows", showSpotPricing: false, spotPriority: "Regular", thirdPartyProducts: [] };
  const filtering = {
    excludedSpecIds: [], securityType: "TrustedLaunch", architecture: "x64", minDataDiskCount: 0, hyperVGeneration: 2, hibernationEnabled: false,
    requiresSpot: false, ultraSSD: false, disableNonEphemeralSizes: false, acceleratedNetworkingEnabled: false, requiresPremiumDisks: false,
  };
  return `https://portal.azure.com/#${tenantId ? `@${tenantId}/` : ""}view/Microsoft_Azure_Compute/SpecPickerV3.ReactView`
    + `/regionId/${encodeURIComponent(location)}/subscriptionId/${encodeURIComponent(subscriptionId)}`
    + `/instanceCount~/1/multiSelect~/false/deployableResourceType/VirtualMachines`
    + `/deployableOptionCapabilities~/${json(["changeSize", "changeZone", "changeRegion"])}`
    + `/platform/Windows/pricingProps~/${json(pricing)}/specFiltering~/${json(filtering)}`
    + (selectedSize ? `/selectedSpecId/${encodeURIComponent(selectedSize)}` : "")
    + `/showQuotaRequests~/true`;
}

type ComputeSku = {
  resourceType: string;
  name: string;
  capabilities?: { name: string; value: string }[];
  restrictions?: { type: string }[];
};

// x64 VM sizes the subscription can create in this region as a Trusted Launch (generation 2) VM, smallest first.
export async function listTrustedLaunchVmSizes(account: AzureAccount, subscriptionId: string, location: string, overrideTenantId?: string): Promise<AzureVmSize[]> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const filter = encodeURIComponent(`location eq '${location}'`);
  const data = await azFetch(token, ARM, `/subscriptions/${subscriptionId}/providers/Microsoft.Compute/skus?api-version=2021-07-01&$filter=${filter}`);
  const skus: ComputeSku[] = data?.value ?? [];
  return skus
    .filter((sku) => sku.resourceType === "virtualMachines")
    // A Location restriction means the subscription can't create this size here.
    .filter((sku) => !sku.restrictions?.some((restriction) => restriction.type === "Location"))
    .map((sku) => ({ sku, capability: (name: string) => sku.capabilities?.find((entry) => entry.name === name)?.value }))
    // The image is x64 Windows, so Arm64 sizes can't build it.
    .filter(({ capability }) => capability("CpuArchitectureType") !== "Arm64")
    .filter(({ capability }) => capability("HyperVGenerations")?.split(",").includes("V2") && capability("TrustedLaunchDisabled") !== "True")
    .map(({ sku, capability }) => ({ name: sku.name, vCpus: Number(capability("vCPUs") ?? 0), memoryGb: Number(capability("MemoryGB") ?? 0) }))
    .sort((left, right) => left.vCpus - right.vCpus || left.memoryGb - right.memoryGb || left.name.localeCompare(right.name));
}

// Must match the tags in paw-image.pkr.hcl.
export async function listBuildGroups(token: string, subscriptionId: string): Promise<{ id: string; name: string }[]> {
  const filter = encodeURIComponent("tagName eq 'builtBy' and tagValue eq 'packer'");
  const data = await azFetch(token, ARM, `/subscriptions/${subscriptionId}/resourcegroups?api-version=2021-04-01&$filter=${filter}`);
  const groups: { id: string; name: string; tags?: Record<string, string>; properties?: { provisioningState?: string } }[] = data?.value ?? [];
  return groups
    .filter((group) => group.tags?.purpose === "paw-golden-image" && group.properties?.provisioningState !== "Deleting")
    .map(({ id, name }) => ({ id, name }));
}

// The newest published version of a gallery image definition, picked by publish date as deployPAW.ps1 does; null when there is none yet.
// The gallery is named after its group.
export async function getLatestGalleryImageVersion(
  account: AzureAccount,
  subscriptionId: string,
  galleryGroup: string,
  imageName: string,
  overrideTenantId?: string,
): Promise<string | null> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const path = `/subscriptions/${subscriptionId}/resourceGroups/${galleryGroup}/providers/Microsoft.Compute/galleries/${galleryGroup}/images/${imageName}/versions?api-version=2023-07-03`;
  let data;
  try {
    data = await azFetch(token, ARM, path);
  } catch (error) {
    if (error instanceof AzureHttpError && error.status === 404) return null; // No gallery or image definition yet.
    throw error;
  }
  const versions: { name: string; properties?: { publishingProfile?: { publishedDate?: string } } }[] = data?.value ?? [];
  const publishedAt = (version: (typeof versions)[number]) => Date.parse(version.properties?.publishingProfile?.publishedDate ?? "");
  return versions.filter((version) => !Number.isNaN(publishedAt(version))).sort((left, right) => publishedAt(right) - publishedAt(left))[0]?.name ?? null;
}
