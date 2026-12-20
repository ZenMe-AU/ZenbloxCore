/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { useGithubVariablesV2, type UseGithubVariablesV2 } from "../useGithubVariablesV2";

it("loads variables once, skips window-focus refetches, and reloads only when the user refreshes", async () => {
  const fetchVariables = vi.fn(async () => ({ AZURE_SUBSCRIPTION_ID: "sub" }));
  const api = { fetchVariables, createVariable: vi.fn(), updateVariable: vi.fn(), deleteVariable: vi.fn() };
  const target = {
    account: { id: 1, login: "example", type: "User", htmlUrl: "https://github.com/example" },
    repository: { id: 2, name: "repo", htmlUrl: "https://github.com/example/repo" },
    environment: { id: 3, name: "prod", settingsUrl: "https://github.com/example/repo/settings/environments/3" },
  } as Parameters<typeof useGithubVariablesV2>[0]["target"];
  let variables: UseGithubVariablesV2 | undefined;
  function Harness() {
    variables = useGithubVariablesV2({ target, api });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<QueryClientProvider client={new QueryClient()}><Harness /></QueryClientProvider>));
  await vi.waitFor(() => expect(variables!.values).toEqual({ AZURE_SUBSCRIPTION_ID: "sub" }));
  expect(fetchVariables).toHaveBeenCalledTimes(1);

  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  expect(fetchVariables).toHaveBeenCalledTimes(1);

  await act(async () => variables!.onRefresh());
  expect(fetchVariables).toHaveBeenCalledTimes(2);
  focusManager.setFocused(undefined);
  await act(async () => root.unmount());
});
