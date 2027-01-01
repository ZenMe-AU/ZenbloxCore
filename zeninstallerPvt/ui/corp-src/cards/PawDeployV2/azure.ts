/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { getToken } from "../../auth/msal";
import { azFetch, ARM } from "../../api/azureFetch";
import { ARM_SCOPES } from "../../config/azureConfig";
import type { AzureAccount } from "../../types";

export type AzureVmSize = { name: string; vCpus: number; memoryGb: number };

// The size picker the portal's Create VM page opens, filtered to what the session host can be: Trusted Launch, x64, Gen 2, Windows prices.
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

// The tenant's country code, null when unset.
export async function getTenantCountry(account: AzureAccount, overrideTenantId?: string): Promise<string | null> {
  const token = await getToken(account, ARM_SCOPES, overrideTenantId);
  const data: { value?: { tenantId: string; countryCode?: string }[] } = await azFetch(token, ARM, "/tenants?api-version=2022-12-01");
  const tenantId = overrideTenantId ?? account.tenantId;
  return data.value?.find((tenant) => tenant.tenantId === tenantId)?.countryCode || null;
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
