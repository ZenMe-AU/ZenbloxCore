/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, it } from "vitest";
import { samlStackTemplate } from "../samlStackTemplate";

it("preserves console SAML roles and idempotent GitHub role trust", () => {
  const subjects = ["repo:owner@1/repo@2:environment:prod"];
  const template = samlStackTemplate("tenant", "CERTIFICATE", subjects);

  expect(template.match(/sts:AssumeRoleWithSAML/g)).toHaveLength(2);
  expect(template).toContain(`Subjects: ${JSON.stringify(subjects)}`);
  expect(template).toContain("iam.get_role(RoleName=name)");
  expect(template).toContain("iam.update_assume_role_policy");
  expect(template).not.toMatch(/cognito/i);
});
