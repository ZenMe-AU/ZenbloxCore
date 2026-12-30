/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  addAwsSsoSigningCertificate,
  configureAwsSsoApp,
  createAwsSsoApp,
  ensureAwsSsoGroupAssignment,
  findAwsSsoApp,
  getAwsSsoSigningCertificate,
  getGroupByName,
  hasAwsSsoRoleClaim,
  setAwsSsoClaims,
  type AwsSsoApp,
} from "../../api/azureGraph";
import { createGithubApi } from "../../api/github";
import type { AppContext, SharedCard } from "../../appContext";
import { ensureScopeConsent, hasScopeConsent } from "../../auth/msal";
import { useCardAppContext, type BaseCardContext } from "../../components/baseCard/useBaseCard";
import { AWS_SSO_APP_NAME, isAwsAccountId } from "../../config/awsConfig";
import { useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useStepRunner } from "../../hooks/util/useStepRunner";
import { getAwsSsoEnterpriseApplicationUrl } from "../../logic/consoleUrls";
import type { AzureAccount, SetupStep } from "../../types";
import {
  azureLoginCardId,
  cardId,
  deriveLifecycle,
  getBaseCardContext,
  initialCardContext,
  initialState,
  reducer,
  repoCardId,
  type Lifecycle,
} from "./stateMachine";
import { AWS_SSO_ADMIN_GROUPS, AWS_SSO_SCOPES, awsRoleClaim, cardAccess } from "./config";

type Precheck = "checking" | "needs-consent" | "needs-group" | "ready";

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  variables: UseGithubVariablesV2;
  steps: SetupStep[];
  running: boolean;
  run: () => Promise<void>;
  reset: () => void;
  error: string | null;
  precheck: Precheck;
  precheckError: string | null;
  missingGroups: string[];
  grant: () => Promise<void>;
  recheck: () => Promise<void>;
  awsAccountId: string;
  enterpriseApplicationUrl: string | null;
};

export interface UseAwsSsoV2 {
  baseCardContext: BaseCardContext<Lifecycle> & { done: boolean };
  privateContext: PrivateContext & { baseCardContext: UseAwsSsoV2["baseCardContext"] };
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function ensureCertificate(account: AzureAccount, spId: string, tenantId: string): Promise<boolean> {
  if (await getAwsSsoSigningCertificate(account, spId, tenantId)) return false;
  await addAwsSsoSigningCertificate(account, spId, tenantId);
  return true;
}

export function useAwsSsoV2(appStore: AppContext): UseAwsSsoV2 {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { appContext, prerequisites, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const azureLogin = prerequisites?.[azureLoginCardId];
  const account = azureLogin?.azureAccount ?? null;
  const tenantId = azureLogin?.azureTenantId ?? null;
  const repo = prerequisites?.[repoCardId];
  const target = repo?.githubRepository ?? null;
  const githubLogin = appContext.cards.github_login_v2;
  const githubToken = githubLogin?.initialised ? githubLogin.githubToken : null;
  const githubApi = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const variables = useGithubVariablesV2({ target, api: githubApi });
  const awsAccountId = variables.values.AWS_ACCOUNT_ID ?? "";
  const validAwsAccount = isAwsAccountId(awsAccountId);
  const adminClaim = validAwsAccount && tenantId ? awsRoleClaim(awsAccountId, tenantId, "admin") : null;
  const readOnlyClaim = validAwsAccount && tenantId ? awsRoleClaim(awsAccountId, tenantId, "readonly") : null;
  const scopeKey = account && tenantId && target && validAwsAccount
    ? JSON.stringify([account.homeAccountId, tenantId, target.account.id, target.repository.id, target.environment.name, awsAccountId])
    : null;

  const precheckQuery = useQuery({
    queryKey: ["aws_sso_v2", "precheck", scopeKey],
    enabled: !!scopeKey && !!account && !!tenantId && !!adminClaim && !!readOnlyClaim,
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<{ precheck: Precheck; done: boolean; missingGroups: string[]; app: AwsSsoApp | null }> => {
      if (!(await hasScopeConsent(account!, [...AWS_SSO_SCOPES], tenantId!))) {
        return { precheck: "needs-consent", done: false, missingGroups: [], app: null };
      }
      const groups = await Promise.all([...AWS_SSO_ADMIN_GROUPS].map((name) => getGroupByName(account!, name, tenantId!)));
      const missingGroups = [...AWS_SSO_ADMIN_GROUPS].filter((_, index) => !groups[index]);
      const app = await findAwsSsoApp(account!, AWS_SSO_APP_NAME, tenantId!);
      const done = !!app && missingGroups.length === 0
        && !!(await getAwsSsoSigningCertificate(account!, app.spId, tenantId!))
        && await hasAwsSsoRoleClaim(account!, app.spId, { readOnly: readOnlyClaim!, admin: adminClaim!, adminGroupIds: groups.map((group) => group!.id) }, tenantId!);
      return { precheck: missingGroups.length === 0 ? "ready" : "needs-group", done, missingGroups, app };
    },
  });

  const { steps, running, setRunning, setSteps, updateStep, resetSteps } = useStepRunner();
  const [result, setResult] = useState<{ scopeKey: string | null; done: boolean; error: string | null; app: AwsSsoApp | null }>({
    scopeKey: null,
    done: false,
    error: null,
    app: null,
  });
  const currentScopeResult = result.scopeKey === scopeKey;
  const visibleSteps = currentScopeResult ? steps : [];
  const runningForCurrentScope = currentScopeResult && running;
  const done = precheckQuery.data?.done === true || (result.scopeKey === scopeKey && result.done);
  const runError = result.scopeKey === scopeKey ? result.error : null;
  const precheckError = precheckQuery.error ? errorText(precheckQuery.error) : null;
  const variablesError = variables.error ? "Couldn't load the AWS account settings from GitHub." : null;
  const error = runError ?? precheckError ?? variablesError;
  const precheck: Precheck = validAwsAccount
    ? precheckQuery.data?.precheck ?? "checking"
    : "ready";
  const loading = variables.loading || (validAwsAccount && unmet.length === 0 && precheckQuery.isPending);
  const lifecycle = deriveLifecycle({ unmet, loading, running: runningForCurrentScope, error, precheck, done });
  const baseSummary = {
    blocked: blockedSummary,
    loading: "Checking AWS sign-in setup...",
    configure: validAwsAccount ? "Create the AWS console sign-in app" : "Save the AWS account ID first",
    "needs-consent": "Grant Microsoft Graph permissions",
    "needs-group": `Create the ${(precheckQuery.data?.missingGroups ?? AWS_SSO_ADMIN_GROUPS).join(", ")} group`,
    running: "Configuring AWS sign-in...",
    complete: `${AWS_SSO_APP_NAME} Enterprise Application configured for SAML sign-in`,
    error: error ?? "AWS sign-in setup failed",
  } satisfies Record<Lifecycle, string>;
  const baseCardContext = getBaseCardContext(state, baseSummary[lifecycle]);
  const enterpriseApp = precheckQuery.data?.app ?? (currentScopeResult ? result.app : null);
  const enterpriseApplicationUrl = done && enterpriseApp
    ? getAwsSsoEnterpriseApplicationUrl(enterpriseApp.spId, enterpriseApp.appId)
    : null;

  if (state.lifecycle !== lifecycle || state.baseCardContext.unmetCardPrerequisites.length !== unmet.length
    || state.baseCardContext.unmetCardPrerequisites.some((id, index) => id !== unmet[index])) {
    dispatch({ type: "sync", lifecycle, unmetCardPrerequisites: unmet });
  }

  const recheck = useCallback(async () => {
    await precheckQuery.refetch();
  }, [precheckQuery]);
  const grant = useCallback(async () => {
    if (!account || !tenantId) return;
    if (!(await ensureScopeConsent(account, [...AWS_SSO_SCOPES], tenantId))) {
      await precheckQuery.refetch();
    }
  }, [account, tenantId, precheckQuery]);

  const run = useCallback(async () => {
    if (!account || !tenantId || !adminClaim || !readOnlyClaim || precheck !== "ready") return;
    setRunning(true);
    setResult({ scopeKey, done: false, error: null, app: null });
    setSteps([
      { id: "app", label: `Create the ${AWS_SSO_APP_NAME} enterprise app`, status: "pending" },
      { id: "saml", label: "Turn on SAML sign-in", status: "pending" },
      { id: "cert", label: "Create the SAML signing certificate", status: "pending" },
      { id: "group", label: `Let ${AWS_SSO_ADMIN_GROUPS.join(", ")} open the app`, status: "pending" },
      { id: "claims", label: "Send the AWS roles in the SAML sign-in", status: "pending" },
    ]);
    let current = "app";
    try {
      updateStep("app", "running");
      const existing = await findAwsSsoApp(account, AWS_SSO_APP_NAME, tenantId);
      const app = existing ?? await createAwsSsoApp(account, AWS_SSO_APP_NAME, tenantId);
      updateStep("app", existing ? "skipped" : "done", existing ? "Already exists" : "Created");

      current = "saml";
      updateStep("saml", "running");
      await configureAwsSsoApp(account, app, tenantId);
      updateStep("saml", "done");

      current = "cert";
      updateStep("cert", "running");
      const certCreated = await ensureCertificate(account, app.spId, tenantId);
      updateStep("cert", certCreated ? "done" : "skipped", certCreated ? "Created" : "Already exists");

      current = "group";
      updateStep("group", "running");
      const groupIds: string[] = [];
      let assigned = 0;
      for (const name of AWS_SSO_ADMIN_GROUPS) {
        const group = await getGroupByName(account, name, tenantId);
        if (!group) throw new Error(`No ${name} group in this tenant: run Create admin users first`);
        if (await ensureAwsSsoGroupAssignment(account, app.spId, group.id, tenantId)) assigned += 1;
        groupIds.push(group.id);
      }
      updateStep("group", assigned ? "done" : "skipped", assigned ? `Assigned ${assigned} of ${groupIds.length}` : "Already assigned");

      current = "claims";
      updateStep("claims", "running");
      await setAwsSsoClaims(account, app.spId, { readOnly: readOnlyClaim, admin: adminClaim, adminGroupIds: groupIds }, tenantId);
      updateStep("claims", "done", `${AWS_SSO_ADMIN_GROUPS.join(", ")} get the admin role, anyone else assigned gets read-only`);

      setResult({ scopeKey, done: true, error: null, app });
    } catch (cause) {
      const message = errorText(cause);
      updateStep(current, "error", message);
      setResult({ scopeKey, done: false, error: message, app: null });
    } finally {
      setRunning(false);
    }
  }, [account, adminClaim, precheck, readOnlyClaim, scopeKey, setRunning, setSteps, tenantId, updateStep]);

  const reset = useCallback(() => {
    resetSteps();
    setResult({ scopeKey, done: false, error: null, app: null });
  }, [resetSteps, scopeKey]);

  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
      permissions: { status: "partial", azure: { resourceAccess: cardAccess } },
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.lifecycle, baseCardContext.prerequisiteIds, baseCardContext.title, lifecycle]);

  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      variables,
      steps: visibleSteps,
      running: runningForCurrentScope,
      run,
      reset,
      error,
      precheck,
      precheckError,
      missingGroups: precheckQuery.data?.missingGroups ?? [],
      grant,
      recheck,
      awsAccountId,
      enterpriseApplicationUrl,
    },
  };
}
