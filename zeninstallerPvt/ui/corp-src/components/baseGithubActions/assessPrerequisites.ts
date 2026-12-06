/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContextCardId } from "../../appContext";
import type { CardStatus } from "./types";
import type { Prerequisite } from "./types";
import type { DeploymentPrerequisite } from "./types";
import { getVariableDisplayName } from "../../logic/variables";

export type PrerequisiteAssessment = {
  missing: string[];
  incomplete: string[];
  changed: string[];
  blocked: boolean;
  summary: string;
};

export type DeploymentPrerequisiteAssessment = {
  missing: string[];
  changed: string[];
  ready: boolean;
  summary: string;
};

/**
 * Assess card-level prerequisites (which cards this card depends on).
 * This determines if the card itself is blocked.
 */
export function assessCardPrerequisites(
  prerequisites: Prerequisite[],
  cardStatus: Record<AppContextCardId, CardStatus>,
): PrerequisiteAssessment {
  const incomplete = new Set<string>();
  for (const prerequisite of prerequisites) {
    if (prerequisite.type === "card") {
      const status = cardStatus[prerequisite.cardId];
      // Only block if the card is registered AND not complete.
      // If undefined, the card hasn't initialized yet—not a blocker.
      if (status !== undefined && status !== "complete") {
        incomplete.add(prerequisite.cardId);
      }
    }
  }

  const summary = incomplete.size > 0 
    ? `${[...incomplete].map((id) => id.replaceAll("_", " ")).join(", ")} not complete`
    : "";

  return {
    missing: [],
    incomplete: [...incomplete],
    changed: [],
    blocked: incomplete.size > 0,
    summary,
  };
}

/**
 * Assess deployment-level prerequisites (variables and permissions needed for GitHub workflow).
 * Unlike card-level prerequisites, these don't block the card UI—only warn.
 */
export function assessDeploymentPrerequisites(
  deploymentPrerequisites: DeploymentPrerequisite[] | undefined,
  variableValues: Record<string, string>,
  planEnv: Record<string, string> | null = null,
): DeploymentPrerequisiteAssessment {
  if (!deploymentPrerequisites || deploymentPrerequisites.length === 0) {
    return { missing: [], changed: [], ready: true, summary: "" };
  }

  const missing = new Set<string>();
  const changed = new Set<string>();

  for (const prereq of deploymentPrerequisites) {
    if (prereq.type === "stageVar") {
      for (const key of prereq.keys) {
        const label = getVariableDisplayName(key);
        if (!variableValues[key]?.trim()) {
          missing.add(label);
        } else if (planEnv != null && variableValues[key] !== (planEnv[key] ?? "")) {
          changed.add(label);
        }
      }
    }
    // azurePermission and planPermission are future extensions—not checked here yet
  }

  const parts = [
    missing.size > 0 ? `${[...missing].join(", ")} not set` : "",
    changed.size > 0 ? `${[...changed].join(", ")} changed since last plan` : "",
  ].filter(Boolean);

  return {
    missing: [...missing],
    changed: [...changed],
    ready: missing.size === 0,
    summary: parts.join("; "),
  };
}

/**
 * Assess all prerequisites (both card-level and variable-level).
 * Combines card dependencies with variable/deployment prerequisites.
 */
export function assessPrerequisites(
  prerequisites: Prerequisite[],
  variableValues: Record<string, string>,
  cardStatus: Record<AppContextCardId, CardStatus>,
  planEnv: Record<string, string> | null = null,
): PrerequisiteAssessment {
  const incompleteCards = new Set<string>();
  const incompleteVars = new Set<string>();
  const changedVars = new Set<string>();

  for (const prerequisite of prerequisites) {
    if (prerequisite.type === "card") {
      if (cardStatus[prerequisite.cardId] !== "complete") {
        incompleteCards.add(prerequisite.cardId);
      }
    } else if (prerequisite.type === "var") {
      if (!variableValues[prerequisite.key]?.trim()) {
        incompleteVars.add(prerequisite.key);
      } else if (planEnv != null && variableValues[prerequisite.key] !== (planEnv[prerequisite.key] ?? "")) {
        changedVars.add(prerequisite.key);
      }
    } else if (prerequisite.type === "varGroup" || prerequisite.type === "stageVar") {
      const keys = prerequisite.keys as readonly string[];
      for (const key of keys) {
        if (!variableValues[key]?.trim()) {
          incompleteVars.add(prerequisite.type === "stageVar" && prerequisite.label ? prerequisite.label : getVariableDisplayName(key));
        } else if (planEnv != null && variableValues[key] !== (planEnv[key] ?? "")) {
          changedVars.add(prerequisite.type === "stageVar" && prerequisite.label ? prerequisite.label : getVariableDisplayName(key));
        }
      }
    }
  }

  const incomplete = [...incompleteCards, ...incompleteVars];
  const changed = [...changedVars];
  const isBlocked = incompleteCards.size > 0;

  const parts = [
    incompleteCards.size > 0 ? `${[...incompleteCards].map((id) => id.replaceAll("_", " ")).join(", ")} not complete` : "",
    incompleteVars.size > 0 ? `${[...incompleteVars].join(", ")} not set` : "",
    changedVars.size > 0 ? `${[...changedVars].join(", ")} changed since last plan` : "",
  ].filter(Boolean);

  return {
    missing: [...incompleteVars],
    incomplete,
    changed,
    blocked: isBlocked,
    summary: parts.join("; "),
  };
}
