/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, it } from "vitest";
import { AWS_SESSION_NAME_TRANSFORMATIONS } from "../azureGraph";

// Entra writes named groups as (?'name'...) and {name}; JavaScript as (?<name>...) and $<name>.
const sessionName = (upn: string) =>
  AWS_SESSION_NAME_TRANSFORMATIONS.reduce(
    (value, { regex, replacement }) => value.replace(new RegExp(regex.replace(/\(\?'(\w+)'/g, "(?<$1>"), "g"), replacement.replace(/\{(\w+)\}/g, "$<$1>")),
    upn,
  );

it.each([
  ["adm_sam.lee@example.com", "adm_sam.lee@example.com"],
  ["sam_outlook.com#EXT#@example.onmicrosoft.com", "sam_outlook.com"],
  ["o'brien@example.com", "obrien@example.com"],
  ["o'neil_home!net#EXT#@example.onmicrosoft.com", "oneil_homenet"],
  ["a#b^c~d@example.com", "abcd@example.com"],
  ["sam'#EXT#@example.onmicrosoft.com", "sam"],
  [`${"a".repeat(60)}@example.onmicrosoft.com`, `${"a".repeat(60)}@exa`],
])("turns %s into a session name AWS accepts", (upn, expected) => {
  expect(sessionName(upn)).toBe(expected);
  expect(sessionName(upn)).toMatch(/^[\w+=,.@-]{2,64}$/);
});
