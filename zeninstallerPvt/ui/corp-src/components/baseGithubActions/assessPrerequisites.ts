/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ActionPrereqDefinition } from "./types";
import { getVariableDisplayName } from "../../logic/variables";

export type ActionPrereqAssessment = {
  missing: string[];
  changed: string[];
  summary: string;
};

/**
 * Action-level prerequisites: the variables a plan needs. They never block the card;
 * card-level prerequisites go through the shared checkCardPrereqs.
 */
export function assessActionPrereqs(
  actionPrereqDefs: readonly ActionPrereqDefinition[],
  variableValues: Record<string, string>,
  planEnv: Record<string, string> | null = null,
): ActionPrereqAssessment {
  const missing = new Set<string>();
  const changed = new Set<string>();
  for (const prerequisite of actionPrereqDefs) {
    const keys = prerequisite.type === "var" ? [prerequisite.key] : prerequisite.keys;
    for (const key of keys) {
      const label = getVariableDisplayName(key);
      if (!variableValues[key]?.trim()) missing.add(label);
      else if (planEnv != null && variableValues[key] !== (planEnv[key] ?? "")) changed.add(label);
    }
  }
  const parts = [
    missing.size > 0 ? `${[...missing].join(", ")} not set` : "",
    changed.size > 0 ? `${[...changed].join(", ")} changed since last plan` : "",
  ].filter(Boolean);
  return { missing: [...missing], changed: [...changed], summary: parts.join("; ") };
}
