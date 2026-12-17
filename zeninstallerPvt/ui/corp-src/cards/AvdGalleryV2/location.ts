/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { DEFAULT_AZURE_LOCATION } from "../../logic/naming";

// TODO: same in CoreInfraV2; consider a shared property.

// Only regions with AVD host pools:
// https://learn.microsoft.com/azure/virtual-desktop/data-locations
const COUNTRIES_BY_REGION: Readonly<Record<string, readonly string[]>> = {
  australiaeast: ["AU", "NZ"],
  eastasia: ["TW", "HK", "MO"],
  southeastasia: ["SG", "MY", "TH", "VN", "PH", "ID"],
  japaneast: ["JP"],
  koreacentral: ["KR"],
  centralindia: ["IN"],
  eastus2: ["US"],
  canadacentral: ["CA"],
  uksouth: ["GB"],
  northeurope: ["IE", "SE", "NO", "FI", "DK"],
  westeurope: ["NL", "BE", "LU", "FR", "DE", "AT", "CH", "IT", "ES", "PT", "PL", "CZ"],
  southafricanorth: ["ZA"],
};

// The browser's time zone picks the US region.
const US_REGION_BY_TIME_ZONE: readonly [RegExp, string][] = [
  [/^(Pacific|Alaska|Hawaii)/, "westus2"],
  [/^Mountain/, "westus3"],
  [/^Central Time/, "centralus"], // Not "Central European Time".
];

function usRegion(timeZone?: string): string | undefined {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longGeneric" }).formatToParts();
  const zoneName = parts.find(({ type }) => type === "timeZoneName")?.value ?? "";
  return US_REGION_BY_TIME_ZONE.find(([pattern]) => pattern.test(zoneName))?.[1];
}

// A service with unknown regions rules none out.
export function keepSupportedLocations<T extends { name: string }>(locations: readonly T[], supported: readonly (readonly string[] | null)[]): T[] {
  return locations.filter(({ name }) => supported.every((names) => !names?.length || names.includes(name)));
}

// Falls back to the default region.
export function suggestAzureLocation(country: string | null | undefined, available: readonly { name: string }[] | undefined, timeZone?: string): string {
  const code = country?.toUpperCase();
  const region = code && Object.keys(COUNTRIES_BY_REGION).find((name) => COUNTRIES_BY_REGION[name].includes(code));
  const candidates = [code === "US" ? usRegion(timeZone) : undefined, region];
  return candidates.find((candidate) => available?.some(({ name }) => name === candidate)) ?? DEFAULT_AZURE_LOCATION;
}
