/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useReducer } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AppContext } from "../../appContext";
import { createGithubApi } from "../../api/github";
import { createRepoApi } from "../../cards/RepoV2/api";
import { useCardAppContext, type BaseCardContext, type Lifecycle } from "../useBaseCard";
import { useGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { useAzurePermissions, type UseAzurePermissions } from "../../hooks/util/useAzurePermissions";
import type { Account, AzureAccount, GhEnv, PlanSummary, GaReport, GaCardDefinition } from "./types";
import type { GithubSession } from "./api";
import type { PrerequisiteAssessment } from "./assessPrerequisites";
import { createGaCardModel } from "./createGaCardModel";
import { useBaseGithubActionsAccess, type BaseGithubActionsAccessContext } from "./useBaseGithubActionsAccess";
import { useDeploymentPlan, type GaOperation } from "./useDeploymentPlan";
import { createInitialState, getBaseCardContext, reducer } from "./stateMachine";

export interface UseBaseGithubActions {
  baseCardContext: BaseCardContext<Lifecycle> & { done: boolean };
  privateContext: BaseGithubActionsAccessContext & {
    baseCardContext: UseBaseGithubActions["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    cardDef: GaCardDefinition;
    report: GaReport;
    latestSha?: string;
    actionPrerequisites: PrerequisiteAssessment;
    planPermissions: UseAzurePermissions;
    deployDisabled: boolean;
    deployedEnv: Record<string, string> | null;
    variableValues: Record<string, string>;
    account: Account | null;
    repoName: string;
    selectedEnv: GhEnv | null;
    onVariableConfirmed: (key: string, value: string) => void;
    trackDeploy?: (start: (isCurrent: () => boolean) => Promise<boolean>) => Promise<void>;
    onPlanSummary: (summary: PlanSummary) => void;
    onRunStatusUpdate: () => Promise<void>;
    statusUpdateRunning: boolean;
    statusUpdateCountdown: number;
    statusUpdateDisabled: boolean;
    runError: string | null;
    branchError: boolean;
    retryBranches: () => void;
    azureAccount: AzureAccount | null;
    operation: GaOperation;
    githubSession: GithubSession | null;
    githubSessionKey: string | null;
  };
}

function initialState(cardDef: GaCardDefinition) {
  const state = createInitialState(cardDef.cardId, cardDef.label);
  return { ...state, baseCardContext: { ...state.baseCardContext, prerequisiteIds: cardDef.prerequisiteIds, deploymentDir: cardDef.dir } };
}

export function useBaseGithubActionsMachine(appCtx: AppContext, cardDef: GaCardDefinition): UseBaseGithubActions {
  const [state, dispatch] = useReducer(reducer, cardDef, initialState);
  const { appContext, unmet, blockedSummary } = useCardAppContext(appCtx, cardDef);

  const login = appContext.cards.github_login_v2;
  const githubToken = login?.initialised ? login.githubToken : null;
  const githubMode = login?.initialised ? login.githubMode : null;
  const githubSession = useMemo(() => githubToken && githubMode ? { token: githubToken, mode: githubMode } : null, [githubToken, githubMode]);
  const githubSessionKey = useMemo(() => githubSession ? crypto.randomUUID() : null, [githubSession]);
  const repoCard = appContext.cards.repo_v2;
  const repository = repoCard?.initialised ? repoCard.githubRepository : null;
  const azureCard = appContext.cards.azure_login_v2;
  const azureAccount = azureCard?.initialised ? azureCard.azureAccount : null;
  const githubApi = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const repoApi = useMemo(() => githubSession ? createRepoApi(githubSession.token, githubSession.mode) : null, [githubSession]);
  const variables = useGithubVariablesV2({ target: repository, api: githubApi });
  const branchQuery = useQuery({
    queryKey: ["ga-card", "branches", githubSessionKey, repository?.account.id, repository?.repository.name],
    enabled: !!repoApi && !!repository,
    retry: false,
    queryFn: () => repoApi!.fetchBranches(repository!.account, repository!.repository.name),
  });
  const selectedEnv = repository ? { ...repository.environment, url: repository.environment.settingsUrl } : null;
  const account = repository?.account ?? null;
  const repoName = repository?.repository.name ?? "";
  const cardDefinitions = useMemo(() => [cardDef], [cardDef]);
  const plan = useDeploymentPlan({
    account,
    repoName: repoName || null,
    cardDefinitions,
    selectedEnv,
    branches: branchQuery.data ?? [],
    branchMatchError: branchQuery.isError ? "Unable to load repository branches" : null,
    envReady: !!repository && !!githubSession && branchQuery.isSuccess,
    githubSession,
    githubSessionKey,
  });
  const { setReportSummary } = plan;
  const onPlanSummary = useCallback((planSummary: PlanSummary) => setReportSummary(cardDef.dir, planSummary), [setReportSummary, cardDef.dir]);
  const access = useBaseGithubActionsAccess({ cardDef, variableValues: variables.values, azureAccount });

  const {
    report,
    effectiveStatus,
    actionPrerequisites,
    run,
    running,
    runError,
    deployDisabled,
    statusUpdateDisabled: modelStatusUpdateDisabled,
    lifecycle,
    summary,
  } = createGaCardModel({
    cardDef,
    plan,
    variableValues: variables.values,
    unmet,
    blockedSummary,
    loading: variables.loading || branchQuery.isLoading || plan.reportsLoading,
    accessError: access.managementAccess?.status === "error",
    branchError: branchQuery.isError,
  });
  const planPermissions = useAzurePermissions({
    azureAccount,
    spClientId: variables.values.AZURE_PLAN_CLIENT_ID ?? "",
    tenantId: variables.values.AZURE_TENANT_ID || undefined,
    permissions: cardDef.planAccess.graphPermissions,
  });
  const statusUpdateDisabled = modelStatusUpdateDisabled || variables.loading || plan.reportsLoading || !branchQuery.isSuccess
    || !planPermissions.ready || access.planAccess?.status !== "ready" || !!access.planAppError || access.providers?.status !== "ready";

  if (state.lifecycle !== lifecycle) dispatch({ type: "transition", lifecycle });
  const baseCardContext = { ...getBaseCardContext(state), summary, unmetCardPrerequisites: unmet };

  useEffect(() => {
    appCtx.update(cardDef.cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: state.lifecycle,
      permissions: { status: "partial", azure: {
        tokenScopes: cardDef.planAccess.appConsent,
        resourceAccess: cardDef.deployAccess(variables.values),
        planApplicationGraphPermissions: cardDef.planAccess.graphPermissions,
      } },
    });
  }, [appCtx, cardDef, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, state.lifecycle, variables.values]);

  const trackDeploy = !deployDisabled && effectiveStatus === "success" && report.runId && selectedEnv
    ? async (start: (isCurrent: () => boolean) => Promise<boolean>) => { await plan.deployCard(cardDef.dir, start); }
    : undefined;

  return {
    baseCardContext,
    privateContext: {
      ...access,
      baseCardContext,
      appContext,
      cardDef,
      report,
      latestSha: plan.latestSha,
      actionPrerequisites,
      planPermissions,
      deployDisabled,
      deployedEnv: plan.deployedEnv,
      variableValues: variables.values,
      account,
      repoName,
      selectedEnv,
      onVariableConfirmed: variables.onConfirmed,
      trackDeploy,
      onPlanSummary,
      onRunStatusUpdate: async () => {
        if (!statusUpdateDisabled) await plan.onRun(cardDef.dir);
      },
      statusUpdateRunning: running,
      statusUpdateCountdown: run?.state === "active" ? run.countdown : 0,
      statusUpdateDisabled,
      runError,
      branchError: branchQuery.isError,
      retryBranches: () => void branchQuery.refetch(),
      azureAccount,
      operation: run ?? { state: "idle" },
      githubSession,
      githubSessionKey,
    },
  };
}
