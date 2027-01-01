/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, it } from "vitest";
import { suggestTimeZone } from "../timeZones";

it.each([
  ["TW", "America/New_York", "Taipei Standard Time"], // One zone: the browser doesn't matter.
  ["US", "America/Los_Angeles", "Pacific Standard Time"],
  ["US", "America/Detroit", "Eastern Standard Time"], // Same clock as New York.
  ["US", "America/Phoenix", "US Mountain Standard Time"], // No daylight saving, unlike Denver.
  ["AU", "Australia/Melbourne", "AUS Eastern Standard Time"],
  ["AU", "Australia/Brisbane", "E. Australia Standard Time"],
  ["AU", "Asia/Taipei", "W. Australia Standard Time"], // Browser outside the country: the closest one inside it.
  [null, "Asia/Taipei", "Taipei Standard Time"],
  ["ZZ", "Europe/Berlin", "W. Europe Standard Time"],
])("suggests for country %s and browser %s: %s", (country, browserZone, expected) => {
  expect(suggestTimeZone(country, browserZone)).toBe(expected);
});

it("lists only zones the browser knows", () => {
  expect(() => suggestTimeZone(null, "Antarctica/Troll")).not.toThrow(); // Reads every listed zone's offset.
});
