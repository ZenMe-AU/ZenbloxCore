/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type { ApiProvider } from "../api";
import { createGithubApi } from "../api/github";
import type { AppContext, AppContextCardId, SensitiveToken, SharedCardDataById } from "../appContext";
import type { Account, GhEnv } from "../types";
import type { UseGithubVariables } from "./useGithubVariables";

// ─── Types ────────────────────────────────────────────────────────────────────

export type VariableApi = Pick<ApiProvider, "fetchVariables" | "createVariable" | "updateVariable" | "deleteVariable" | "fetchLogArtifact">;

// Shaped like Repository & environment 2's published githubRepository, so a card passes that as is.
export type GithubTarget = Readonly<{
  account: Account;
  repository: Readonly<{ name: string }>;
  environment: Readonly<{ name: string; settingsUrl: string }>;
}>;

export type UseGithubVariablesV2Params = {
  target: GithubTarget | null; // Which environment's variables; nothing loads while null.
  api: VariableApi | null; // The card's GitHub session.
};

export interface UseGithubVariablesV2 extends UseGithubVariables {
  api: VariableApi | null; // Saving goes through the same session as loading.
  target: GithubTarget | null;
}

const emptyVariables: Record<string, string> = {};
export const githubVariablesQueryRoot = ["github_variables"] as const;

export function clearGithubVariablesCache(queryClient: QueryClient): void {
  queryClient.removeQueries({ queryKey: githubVariablesQueryRoot });
}

export function useGithubVariablesCacheSession(appStore: AppContext): void {
  const queryClient = useQueryClient();
  const appContext = useSyncExternalStore(appStore.subscribe, appStore.getSnapshot, appStore.getSnapshot);
  const githubLogin = appContext.cards.github_login_v2;
  const currentLogin = githubLogin?.initialised ? githubLogin.githubAccount?.login ?? null : null;
  const previousLogin = useRef<string | null>(null);

  useEffect(() => {
    const previous = previousLogin.current;
    previousLogin.current = currentLogin;
    if (previous && previous !== currentLogin) clearGithubVariablesCache(queryClient);
  }, [currentLogin, queryClient]);
}

// ─── Hooks ────────────────────────────────────────────────────────────────────
export type CardIdSharing<Data> = { [Id in AppContextCardId]: SharedCardDataById[Id] extends Data ? Id : never }[AppContextCardId];
export type GithubTargetCardIds = Readonly<{
  githubLoginCardId: CardIdSharing<{ githubToken: SensitiveToken | null; githubMode: "direct" | "backend" | null }>;
  repoCardId: CardIdSharing<{
    githubRepository: Readonly<{
      account: Account;
      repository: Readonly<{ name: string }>;
      environment: Readonly<{ id: number; name: string; settingsUrl: string }>;
    }> | null;
  }>;
}>;

export function useGithubTargetV2(appContext: ReturnType<AppContext["getSnapshot"]>, { githubLoginCardId, repoCardId }: GithubTargetCardIds, prerequisitesMet: boolean) {
  const githubLogin = appContext.cards[githubLoginCardId];
  const githubToken = githubLogin?.initialised ? githubLogin.githubToken : null;
  const githubMode = githubLogin?.initialised ? githubLogin.githubMode : null;
  const githubApi = useMemo(() => (githubToken ? createGithubApi(githubToken.reveal()) : null), [githubToken]);
  const githubSession = useMemo(() => (githubToken && githubMode ? { token: githubToken, mode: githubMode } : null), [githubToken, githubMode]);
  const fetchLog = useCallback(async (account: Account, repoName: string, logId: number) => {
    if (!githubApi) throw new Error("Connect to GitHub before loading deployment logs");
    return githubApi.fetchLogArtifact(account, repoName, logId);
  }, [githubApi]);
  const repo = appContext.cards[repoCardId];
  const target = prerequisitesMet && repo?.initialised ? repo.githubRepository : null;
  const environment = target?.environment;
  const selectedEnv: GhEnv | null = environment ? { id: environment.id, name: environment.name, url: environment.settingsUrl } : null;
  return { githubApi, githubSession, fetchLog, target, selectedEnv };
}

// useGithubVariables for the V2 cards: the card passes where to read and which GitHub session to read through.
export function useGithubVariablesV2({ target, api }: UseGithubVariablesV2Params): UseGithubVariablesV2 {
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => [
    ...githubVariablesQueryRoot,
    target?.account.id,
    target?.repository.name,
    target?.environment.name,
  ] as const, [target?.account.id, target?.repository.name, target?.environment.name]);
  const query = useQuery({
    queryKey,
    enabled: !!target && !!api,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: "always",
    queryFn: () => api!.fetchVariables(target!.account, target!.repository.name, target!.environment.name),
  });

  const onRefresh = useCallback(async () => {
    if (!target || !api) return;
    await query.refetch();
  }, [api, query, target]);

  const onConfirmed = useCallback(
    (key: string, value: string) => {
      queryClient.setQueryData<Record<string, string>>(queryKey, (previous = emptyVariables) => ({ ...previous, [key]: value }));
    },
    [queryClient, queryKey]
  );

  return {
    values: query.data ?? emptyVariables,
    loading: query.isPending && query.isFetching,
    refreshing: query.isFetching && !query.isPending,
    error: !!query.error,
    onRefresh,
    onConfirmed,
    api,
    target,
  };
}
