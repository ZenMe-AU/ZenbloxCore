/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { useProvisioning, type UseProvisioning } from "../hooks/util/useProvisioning";
import { useCardResourceAccess, type CardResourceAccess } from "../hooks/util/useAzureCardAccess";
import { onForbidden } from "../archive/cards/CoreInfra/provisioningParts";
import type { PlanState, ProvisionModule } from "../logic/provisioning";
import type { AzureTarget, CardResourceAccessRequest, SetupStep } from "../types";

export function createHookHarness<T>(hook: () => T, onUpdate: (value: T) => void) {
  function Harness() {
    const value = hook();
    useEffect(() => {
      onUpdate(value);
    }, [value]);
    return null;
  }

  const container = document.createElement("div");
  const root = createRoot(container);

  return { root, container, Harness };
}

export async function waitFor(assertion: () => void, timeoutMs = 1500) {
  const start = Date.now();
  while (true) {
    try {
      assertion();
      return;
    } catch (error) {
      if (Date.now() - start > timeoutMs) throw error;
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
  }
}

const NO_ACCESS: CardResourceAccessRequest = { resourceProviders: [], appConsent: [], armRoles: [], entraRoles: [] };

// Runs one part's tasks the way its card does: the card's access check (only with a target), its 403s handed to it, and the step rows the part tests read.
export function usePartRun<T extends { provisioning: ProvisionModule }>(part: T, target: AzureTarget = { azureAccount: null, subscriptionId: "" }, request = NO_ACCESS) {
  const creationAccess = useCardResourceAccess(target, request);
  const provisioning = { ...part.provisioning, onTaskError: onForbidden(creationAccess.reportFailure) };
  // Idle, as on the card until a run's principals are known.
  const grantedAccess = useCardResourceAccess({ azureAccount: null, subscriptionId: "" }, NO_ACCESS);
  const runner = useProvisioning([provisioning]);
  const steps = runner.started ? toSetupSteps(provisioning, runner.state, runner.plan) : [];
  return { ...part, creationAccess, grantedAccess, run: () => runner.run(true), running: runner.running, steps };
}

export type PartRun<T> = T & { creationAccess: CardResourceAccess; grantedAccess: CardResourceAccess; run: () => Promise<boolean>; running: boolean; steps: SetupStep[] };

// One module's tasks as checklist rows.
function toSetupSteps(module: ProvisionModule, state: PlanState, plan: UseProvisioning["plan"]): SetupStep[] {
  const stage = plan.stages.find((candidate) => candidate.id === module.id);
  if (!stage) return [];
  return stage.steps.map((step) => {
    const task = state[step.taskId];
    const status: SetupStep["status"] =
      task?.status === "completed" ? "done"
        : task?.status === "skipped" ? "skipped"
          : task?.status === "running" || task?.status === "retrying" ? "running"
            : task?.status === "failed" || task?.status === "action_required" ? "error"
              : "pending";
    // Blocked rows read as pending, as they did before; their reason is in the deployment details.
    return { id: step.key, label: step.label, status, detail: status === "pending" ? undefined : task?.detail };
  });
}
