/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, it, expect } from "vitest";
import { assessPrerequisites } from "../components/baseGithubActions/assessPrerequisites";

describe("assessPrerequisites", () => {
  it("reports missing variables without blocking", () => {
    const result = assessPrerequisites([{ type: "var", key: "AZURE_TENANT_ID" }], { AZURE_TENANT_ID: "" });

    expect(result.missing).toContain("AZURE_TENANT_ID");
    expect(result.summary).toBe("AZURE_TENANT_ID not set");
  });

  it("detects changed variables compared to the planned environment", () => {
    const result = assessPrerequisites(
      [{ type: "stageVar", keys: ["CONTACT_EMAILS"], label: "c01 variables" }],
      { CONTACT_EMAILS: "new@example.com" },
      { CONTACT_EMAILS: "old@example.com" },
    );

    expect(result.missing).toHaveLength(0);
    expect(result.changed).toContain("CONTACT_EMAILS");
  });
});
