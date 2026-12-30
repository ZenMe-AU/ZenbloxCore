/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useMemo, useReducer } from "react";
import { useQuery } from "@tanstack/react-query";
import { findAwsSsoApp, getAwsSsoSigningCertificate } from "../../api/azureGraph";
import { createGithubApi } from "../../api/github";
import type { AppContext, SharedCard } from "../../appContext";
import { useCardAppContext, type BaseCardContext } from "../../components/baseCard/useBaseCard";
import { AWS_SSO_APP_NAME, isAwsAccountId } from "../../config/awsConfig";
import { APP_SCOPES } from "../../config/azureConfig";
import { useGithubVariablesV2, type UseGithubVariablesV2 } from "../../hooks/useGithubVariablesV2";
import { getFederatedSubject } from "../../logic/naming";
import { PIPELINE } from "./pipeline";
import {
  cardId,
  deriveLifecycle,
  getBaseCardContext,
  initialCardContext,
  initialState,
  reducer,
  repoCardId,
  type Lifecycle,
} from "./stateMachine";
import { GITHUB_ROLE_NAME, GITHUB_ROLE_OUTPUT } from "./config";
import { samlStackTemplate } from "./samlStackTemplate";

type PrivateContext = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  tenantId: string | null;
  template: string | null;
  noCertificate: boolean;
  checking: boolean;
  check: () => Promise<void>;
  outputError: string | null;
  error: string | null;
  variables: UseGithubVariablesV2;
};

export interface UseAwsSsoStackV2 {
  baseCardContext: BaseCardContext<Lifecycle> & { done: boolean };
  privateContext: PrivateContext & { baseCardContext: UseAwsSsoStackV2["baseCardContext"] };
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useAwsSsoStackV2(appStore: AppContext): UseAwsSsoStackV2 {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { appContext, unmet, blockedSummary } = useCardAppContext(appStore, initialCardContext);
  const azureLogin = appContext.cards.azure_login_v2;
  const repo = appContext.cards[repoCardId];
  const account = azureLogin?.initialised ? azureLogin.azureAccount : null;
  const tenantId = azureLogin?.initialised ? azureLogin.azureTenantId : null;
  const target = repo?.initialised ? repo.githubRepository : null;

  const certificateQuery = useQuery({
    queryKey: ["aws_sso_stack_v2", "certificate", account?.homeAccountId, tenantId],
    enabled: !!account && !!tenantId && unmet.length === 0,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const app = await findAwsSsoApp(account!, AWS_SSO_APP_NAME, tenantId!);
      return app ? getAwsSsoSigningCertificate(account!, app.spId, tenantId!) : null;
    },
  });

  const githubLogin = appContext.cards.github_login_v2;
  const githubToken = githubLogin?.initialised ? githubLogin.githubToken : null;
  const githubApi = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const variables = useGithubVariablesV2({ target, api: githubApi });
  const certificate = certificateQuery.data ?? null;
  const subjects = target && typeof target.repository.id === "number"
    ? PIPELINE.validEnvs.map((environment) => getFederatedSubject(
        target.account.login,
        target.account.id,
        target.repository.name,
        target.repository.id as number,
        environment,
      ))
    : null;
  const template = certificate && tenantId && subjects
    ? samlStackTemplate(tenantId, certificate, subjects)
    : null;
  const awsAccountId = variables.values.AWS_ACCOUNT_ID ?? "";
  const expectedArn = isAwsAccountId(awsAccountId)
    ? `arn:aws:iam::${awsAccountId}:role/${GITHUB_ROLE_NAME}`
    : null;
  const savedRoleArn = (variables.values.AWS_ROLE_ARN ?? "").trim();
  const done = !!expectedArn && savedRoleArn === expectedArn;
  const outputError = !savedRoleArn || done
    ? null
    : expectedArn
      ? `That is not the ${GITHUB_ROLE_OUTPUT} output for AWS account ${awsAccountId}: expected ${expectedArn}.`
      : "Save AWS_ACCOUNT_ID first, so this ARN can be checked.";
  const queryError = certificateQuery.error ? errorText(certificateQuery.error) : null;
  const variablesError = variables.error ? "Couldn't load the AWS variables from GitHub." : null;
  const error = queryError ?? variablesError;
  const loading = (unmet.length === 0 && certificateQuery.isPending)
    || variables.loading;
  const lifecycle = deriveLifecycle({ unmet, loading, error, template, done });
  const summary = lifecycle === "blocked"
    ? blockedSummary
    : lifecycle === "loading"
      ? "Reading AWS SSO setup..."
      : lifecycle === "error"
        ? error ?? "AWS SSO setup failed"
        : lifecycle === "complete"
          ? "AWS console sign-in and GitHub role are ready"
          : "Create or update the AWS console sign-in stack";
  const baseCardContext = getBaseCardContext(state, summary);

  if (state.lifecycle !== lifecycle || state.baseCardContext.unmetCardPrerequisites.length !== unmet.length
    || state.baseCardContext.unmetCardPrerequisites.some((id, index) => id !== unmet[index])) {
    dispatch({ type: "sync", lifecycle, unmetCardPrerequisites: unmet });
  }

  useEffect(() => {
    appStore.update(cardId, {
      title: baseCardContext.title,
      prerequisiteIds: baseCardContext.prerequisiteIds,
      currentBaseCardStatus: baseCardContext.lifecycle,
      currentStatus: lifecycle,
      roleArn: savedRoleArn || null,
      permissions: { status: "partial", azure: { tokenScopes: APP_SCOPES } },
    } satisfies SharedCard<typeof cardId>);
  }, [appStore, baseCardContext.title, baseCardContext.prerequisiteIds, baseCardContext.lifecycle, lifecycle, savedRoleArn]);

  return {
    baseCardContext,
    privateContext: {
      baseCardContext,
      appContext,
      tenantId,
      template,
      noCertificate: !certificateQuery.isPending && !queryError && certificate === null,
      checking: certificateQuery.isFetching,
      check: async () => { await certificateQuery.refetch(); },
      outputError,
      error,
      variables,
    },
  };
}
