/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, it } from "vitest";
import { keepSupportedLocations, suggestAzureLocation } from "../location";

const available = [{ name: "australiaeast" }, { name: "japaneast" }];

it("keeps the regions every service is offered in, and rules none out when that isn't known", () => {
  expect(keepSupportedLocations(available, [["japaneast", "uksouth"], ["japaneast", "australiaeast"]])).toEqual([{ name: "japaneast" }]);
  expect(keepSupportedLocations(available, [null, []])).toEqual(available);
  expect(keepSupportedLocations(available, [])).toEqual(available);
});

it("suggests the country's region, or the default when it can't", () => {
  expect(suggestAzureLocation("JP", available)).toBe("japaneast");
  expect(suggestAzureLocation("jp", available)).toBe("japaneast");
  expect(suggestAzureLocation("KR", available)).toBe("australiaeast"); // Not in this subscription.
  expect(suggestAzureLocation("BR", available)).toBe("australiaeast"); // Not in the table.
  expect(suggestAzureLocation(null, available)).toBe("australiaeast");
  expect(suggestAzureLocation("JP", undefined)).toBe("australiaeast"); // The region list didn't load.
});

it("suggests a US region by time zone, or the country's when that one isn't offered", () => {
  const american = ["eastus2", "centralus", "westus2", "westus3"].map((name) => ({ name }));
  const suggested = (timeZone: string, offered = american) => suggestAzureLocation("US", offered, timeZone);
  expect(["America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu"].map((zone) => suggested(zone))).toEqual(["westus2", "westus2", "westus2"]);
  expect(["America/Denver", "America/Phoenix"].map((zone) => suggested(zone))).toEqual(["westus3", "westus3"]);
  expect(suggested("America/Chicago")).toBe("centralus");
  expect(["America/New_York", "Europe/Paris", "Asia/Taipei"].map((zone) => suggested(zone))).toEqual(["eastus2", "eastus2", "eastus2"]);
  expect(suggested("America/Denver", [{ name: "eastus2" }])).toBe("eastus2");
  expect(suggestAzureLocation("JP", [...available, ...american], "America/Los_Angeles")).toBe("japaneast");
});
