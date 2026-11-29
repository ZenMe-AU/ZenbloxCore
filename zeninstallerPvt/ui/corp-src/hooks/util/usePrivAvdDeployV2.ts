/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useMemo } from "react";
import { createGithubApi } from "../../api/github";
import type { AppContext } from "../../appContext";
import { useGithubVariablesV2 } from "../useGithubVariablesV2";
import type { Account, GhEnv } from "../../types";
import { usePrivAvdDeploy } from "./usePrivAvdDeploy";

export function usePrivAvdDeployV2(
  appContext: ReturnType<AppContext["getSnapshot"]>,
  dir: string,
) {
  const githubLogin = appContext.cards.github_login_v2;
  const githubToken = githubLogin?.initialised ? githubLogin.githubToken : null;
  const githubApi = useMemo(() => githubToken ? createGithubApi(githubToken.reveal()) : null, [githubToken]);
  const fetchLog = useMemo(() => async (account: Account, repoName: string, logId: number) => {
    if (!githubApi) throw new Error("Connect to GitHub before loading deployment logs");
    return githubApi.fetchLogArtifact(account, repoName, logId);
  }, [githubApi]);
  const repo = appContext.cards.repo_v2;
  const target = repo?.initialised ? repo.githubRepository : null;
  const selectedEnv: GhEnv | null = target?.environment
    ? { id: target.environment.id, name: target.environment.name, url: target.environment.settingsUrl }
    : null;
  const deployment = usePrivAvdDeploy({
    dir,
    account: target?.account ?? null,
    repoName: target?.repository.name ?? "",
    selectedEnv,
  });
  const variables = useGithubVariablesV2({ target, api: githubApi });
  return { deployment, variables, selectedEnv, fetchLog };
}
