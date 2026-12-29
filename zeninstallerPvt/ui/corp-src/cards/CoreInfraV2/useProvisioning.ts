/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildPlan,
  createRetryChannel,
  initialState,
  isSettled,
  planProgress,
  runPlan,
  recheckPlan,
  type PlanState,
  type ProvisionModule,
  type RetryChannel,
} from "./provisioning";

export function useProvisioning(modules: readonly ProvisionModule[]) {
  // A few dozen tasks, so it is rebuilt every render; a run reads the latest through planRef.
  const plan = buildPlan(modules);
  const planRef = useRef(plan);
  useEffect(() => {
    planRef.current = plan;
  }, [plan]);
  const [stored, setStored] = useState<PlanState>({});
  const storedRef = useRef<PlanState>({});
  const channelRef = useRef<RetryChannel | null>(null);
  const [running, setRunning] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const recheckingRef = useRef(false);
  const state = initialState(plan, stored);
  const started = Object.keys(stored).length > 0;

  const update = useCallback((next: PlanState) => {
    storedRef.current = next;
    setStored(next);
  }, []);

  // A fresh Re-run repeats every update/check pair; otherwise keep successful updates and run the rest.
  const start = useCallback(async (options: { fresh?: boolean; retry?: readonly string[]; correlationId?: string } = {}): Promise<boolean> => {
    if (recheckingRef.current) return false;
    if (channelRef.current) {
      // Already running: a retry joins the run, a second Create does nothing.
      if (options.retry) channelRef.current.push(options.retry);
      return false;
    }
    const channel = createRetryChannel();
    channelRef.current = channel;
    setRunning(true);
    try {
      let final = await runPlan(() => planRef.current, options.fresh ? {} : storedRef.current, { correlationId: options.correlationId, retry: options.retry, retries: channel, onUpdate: update });
      // A retry that arrived as the last task finished.
      for (let late = channel.take(); late.length; late = channel.take()) {
        final = await runPlan(() => planRef.current, final, { correlationId: options.correlationId, retry: late, retries: channel, onUpdate: update });
      }
      return [...planRef.current.tasks.keys()].every((id) => isSettled(final[id]?.status));
    } finally {
      channelRef.current = null;
      setRunning(false);
    }
  }, [update]);

  const run = useCallback((fresh = false, correlationId?: string) => start({ fresh, correlationId }), [start]);
  const retry = useCallback((taskIds: readonly string[]) => start({ retry: taskIds, correlationId: crypto.randomUUID().replaceAll("-", "") }), [start]);
  const recheck = useCallback(async (correlationId: string, all = false) => {
    if (channelRef.current || recheckingRef.current) return;
    recheckingRef.current = true;
    setRechecking(true);
    try {
      await recheckPlan(planRef.current, storedRef.current, correlationId, update, all);
    } finally {
      recheckingRef.current = false;
      setRechecking(false);
    }
  }, [update]);
  const reset = useCallback(() => {
    if (!channelRef.current && !recheckingRef.current) update({});
  }, [update]);

  return { plan, state, started, running, rechecking, progress: planProgress(plan, state), run, retry, recheck, reset };
}

export type UseProvisioning = ReturnType<typeof useProvisioning>;

