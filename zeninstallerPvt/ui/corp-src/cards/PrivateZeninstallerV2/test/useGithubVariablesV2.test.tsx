/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { clearGithubVariablesCache } from "../../../hooks/useGithubVariablesV2";
import { useGithubVariablesV2, type UseGithubVariablesV2 } from "../useGithubVariablesV2";

it("loads and updates variables in the cache cleared when the GitHub account changes", async () => {
  const fetchVariables = vi.fn(async () => ({ CLIENT_ID: "before" }));
  const api = { fetchVariables, createVariable: vi.fn(), updateVariable: vi.fn(), deleteVariable: vi.fn() };
  const target = {
    account: { id: 1, login: "org", type: "Organization" as const },
    repository: { name: "repo" },
    environment: { name: "dev", settingsUrl: "https://github.com/org/repo/settings/environments/1" },
  };
  const queryClient = new QueryClient();
  let variables: UseGithubVariablesV2 | undefined;
  function Harness() {
    variables = useGithubVariablesV2({ target, api });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  let mounted = false;
  try {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
    mounted = true;
    await vi.waitFor(() => expect(variables?.values).toEqual({ CLIENT_ID: "before" }));
    await act(async () => variables!.onConfirmed("CLIENT_ID", "after"));
    expect(queryClient.getQueryData(["github_variables", 1, "repo", "dev"])).toEqual({ CLIENT_ID: "after" });
    await act(async () => root.unmount());
    mounted = false;
    clearGithubVariablesCache(queryClient);
    expect(queryClient.getQueryData(["github_variables", 1, "repo", "dev"])).toBeUndefined();
  } finally {
    if (mounted) await act(async () => root.unmount());
  }
});
