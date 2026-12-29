/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Account } from "../../types";
import type { ApiProvider } from "./github";

type VariableApi = Pick<ApiProvider, "fetchVariables" | "createVariable" | "updateVariable" | "deleteVariable">;
type GithubTarget = Readonly<{
  account: Account;
  repository: Readonly<{ name: string }>;
  environment: Readonly<{ name: string; settingsUrl: string }>;
}>;

export type UseGithubVariablesV2 = {
  values: Record<string, string>;
  loading: boolean;
  refreshing: boolean;
  error: boolean;
  onRefresh: () => Promise<void>;
  onConfirmed: (key: string, value: string) => void;
  api: VariableApi | null;
  target: GithubTarget | null;
};

const emptyVariables: Record<string, string> = {};

export function useGithubVariablesV2({ target, api }: { target: GithubTarget | null; api: VariableApi | null }): UseGithubVariablesV2 {
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => [
    "github_variables", // The app clears this cache on GitHub account changes; other cards also update it.
    target?.account.id,
    target?.repository.name,
    target?.environment.name,
  ] as const, [target?.account.id, target?.repository.name, target?.environment.name]);
  const query = useQuery({
    queryKey,
    enabled: !!target && !!api,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: () => api!.fetchVariables(target!.account, target!.repository.name, target!.environment.name),
  });

  const onRefresh = useCallback(async () => {
    if (!target || !api) return;
    await query.refetch();
  }, [api, query, target]);

  const onConfirmed = useCallback((key: string, value: string) => {
    queryClient.setQueryData<Record<string, string>>(queryKey, (previous = emptyVariables) => ({ ...previous, [key]: value }));
  }, [queryClient, queryKey]);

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
