/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useReducer, useRef } from "react";
import type { AppContext } from "../../appContext";
import { isConsentError } from "../../logic/consent";
import { generateRandomPassword } from "../../logic/password";
import {
  createTemporaryAccessPassForUser, deleteUserAuthenticationMethod, ensureTemporaryAccessPassEnabled,
  listUserAuthenticationMethods, resetUserPassword, type EntraUser,
} from "./api";
import { getAccessPassIdentity, getAuthMethodDeletePath, toTapErrorMessage } from "./logic";
import { canTransition, createInitialState, isRunning, reducer, type StepId } from "./setAccessPassStateMachine";

export type UseSetAccessPassProps = {
  appStore: AppContext;
  identity: NonNullable<ReturnType<typeof getAccessPassIdentity>>;
  user: EntraUser;
  enabled: boolean;
};

export function useSetAccessPass({ appStore, identity, user, enabled }: UseSetAccessPassProps) {
  const [state, dispatch] = useReducer(reducer, user.id, createInitialState);
  const runRef = useRef<AbortController | null>(null);
  useEffect(() => {
    const stop = () => runRef.current?.abort(new Error(
      "Access pass creation stopped because the Azure session changed. Sign-in methods may already have been removed.",
    ));
    const unsubscribe = appStore.subscribe(() => {
      if (getAccessPassIdentity(appStore.getSnapshot())?.key !== identity.key) stop();
    });
    return () => {
      unsubscribe();
      stop();
      runRef.current = null;
    };
  }, [appStore, identity.key]);

  const reportUiError = (message: string) => {
    console.error("accessPassV2CommandFailed", { userId: user.id, message });
    dispatch({ type: "ui-error", error: message });
  };
  const confirm = () => {
    if (!enabled || runRef.current || !canTransition(state, "confirming")
      || getAccessPassIdentity(appStore.getSnapshot())?.key !== identity.key) {
      reportUiError("Complete Azure login and select a user before creating an access pass");
      return;
    }
    dispatch({ type: "confirm" });
  };
  const createPass = async () => {
    if (!enabled || runRef.current || !canTransition(state, "policy")) {
      reportUiError("Verify the selected user's photo ID before creating an access pass");
      return;
    }
    
    const run = new AbortController();
    runRef.current = run;
    const { account, tenantId } = identity;
    const assertCurrent = () => {
      if (getAccessPassIdentity(appStore.getSnapshot())?.key !== identity.key) {
        run.abort(new Error("Access pass creation stopped because the Azure session changed. Sign-in methods may already have been removed."));
      }
      run.signal.throwIfAborted();
    };
    let stepId: StepId = "policy";
    try {
      assertCurrent();
      dispatch({ type: "start" });
      const justEnabled = await ensureTemporaryAccessPassEnabled(account, tenantId, run.signal);
      assertCurrent();
      dispatch({ type: "step-finished", stepId, status: justEnabled ? "done" : "skipped", detail: justEnabled ? "Enabled Temporary Access Pass for this tenant" : "Already enabled" });

      stepId = "removeMethods";
      const methods = await listUserAuthenticationMethods(account, user.id, tenantId, run.signal);
      assertCurrent();
      const paths = methods.map((method) => getAuthMethodDeletePath(user.id, method)).filter((path): path is string => !!path);
      for (const path of paths) {
        assertCurrent();
        await deleteUserAuthenticationMethod(account, path, tenantId, run.signal);
      }
      assertCurrent();
      dispatch({ type: "step-finished", stepId, status: "done",
        detail: paths.length ? `Removed ${paths.length} existing method${paths.length === 1 ? "" : "s"}` : "No removable methods found" });

      stepId = "rotatePassword";
      await resetUserPassword(account, user.id, generateRandomPassword(30), tenantId, run.signal);
      assertCurrent();
      dispatch({ type: "step-finished", stepId, status: "done", detail: "Password randomized to a new 30-character value" });

      stepId = "tap";
      const pass = await createTemporaryAccessPassForUser(account, user.id, tenantId, run.signal);
      assertCurrent();
      dispatch({ type: "pass-created", result: {
        accessPassValue: pass.temporaryAccessPass, tenantId, targetUserId: user.id, tapMethodId: pass.id,
      } });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("accessPassV2WorkflowStepFailed", { userId: user.id, stepId, message });
      if (runRef.current === run && getAccessPassIdentity(appStore.getSnapshot())?.key === identity.key) {
        dispatch({ type: "run-failed", error: isConsentError(message)
          ? "Additional consent is required. Check the required permissions in Azure login 2, then try again." : toTapErrorMessage(error, stepId) });
      }
    } finally {
      if (runRef.current === run) runRef.current = null;
    }
  };
  return { state, dispatch, confirm, createPass, running: isRunning(state.lifecycle), canCreate: enabled && canTransition(state, "policy") };
}
