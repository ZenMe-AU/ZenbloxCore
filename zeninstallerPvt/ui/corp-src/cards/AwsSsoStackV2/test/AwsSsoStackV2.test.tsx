/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { findAwsSsoApp, getAwsSsoSigningCertificate } from "../../../api/azureGraph";
import { createAppContext } from "../../../appContext";
import { checkPrerequisites } from "../../../components/useBaseCard";
import { awsSsoCardId, cardId, initialCardContext, initialState, reducer, repoCardId } from "../stateMachine";
import { useAwsSsoStackV2 } from "../useAwsSsoStackV2";

const variableState = vi.hoisted(() => ({
  values: {} as Record<string, string>,
  loading: false,
  error: false,
}));

vi.mock("../../../api/azureGraph", async (importOriginal) => ({
  ...await importOriginal<object>(),
  findAwsSsoApp: vi.fn(),
  getAwsSsoSigningCertificate: vi.fn(),
}));
vi.mock("../../../hooks/useGithubVariablesV2", () => ({
  useGithubVariablesV2: ({ target }: { target: unknown }) => ({
    ...variableState,
    refreshing: false,
    onRefresh: vi.fn(),
    onConfirmed: vi.fn(),
    api: null,
    target,
  }),
}));

const repository = {
  account: { login: "example", type: "User", id: 1, htmlUrl: "https://github.com/example" },
  repository: { id: 2, name: "repo", htmlUrl: "https://github.com/example/repo" },
  environment: { id: 3, name: "prod", settingsUrl: "https://github.com/example/repo/settings/environments/3" },
} as const;

function completePrerequisites(store: ReturnType<typeof createAppContext>) {
  store.update("azure_login_v2", {
    title: "Azure login 2",
    prerequisiteIds: [],
    currentBaseCardStatus: "complete",
    currentStatus: "tenant-confirmed",
    azureAccount: {
      homeAccountId: "home",
      environment: "login.microsoftonline.com",
      tenantId: "tenant",
      localAccountId: "local",
      username: "user@example.com",
    },
    azureTenantId: "tenant",
  });
  store.update(repoCardId, {
    title: "Repository & environment 2",
    currentBaseCardStatus: "complete",
    currentStatus: "complete",
    githubRepository: repository,
  });
  store.update(awsSsoCardId, {
    title: "AWS App Registration 2",
    prerequisiteIds: ["azure_login_v2", "repo_v2"],
    currentBaseCardStatus: "complete",
    currentStatus: "complete",
  });
}

async function render(store: ReturnType<typeof createAppContext>) {
  let latest: ReturnType<typeof useAwsSsoStackV2> | undefined;
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.createElement("div"));
  function Harness() {
    latest = useAwsSsoStackV2(store);
    return null;
  }
  await act(async () => root.render(
    <QueryClientProvider client={queryClient}>
      <Harness />
    </QueryClientProvider>,
  ));
  return {
    card: () => latest!,
    unmount: () => act(async () => root.unmount()),
  };
}

beforeEach(() => {
  variableState.values = {};
  variableState.loading = false;
  variableState.error = false;
  vi.mocked(findAwsSsoApp).mockResolvedValue({ spId: "service-principal" } as never);
  vi.mocked(getAwsSsoSigningCertificate).mockResolvedValue("CERTIFICATE");
});

it("returns the exact card shape and stays blocked until v2 prerequisites are complete", async () => {
  const store = createAppContext();
  const rendered = await render(store);
  try {
    expect(Object.keys(rendered.card())).toEqual(["baseCardContext", "privateContext"]);
    expect(rendered.card().baseCardContext).toMatchObject({
      cardId,
      lifecycle: "blocked",
      unmetCardPrerequisites: [awsSsoCardId, repoCardId],
      done: false,
    });
    expect(checkPrerequisites(store.getSnapshot(), initialCardContext)).toEqual([awsSsoCardId, repoCardId]);
  } finally {
    await rendered.unmount();
  }
});

it("builds the template and remains actionable until the stack output is saved", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  variableState.values = { AWS_ACCOUNT_ID: "123456789012" };
  const rendered = await render(store);
  try {
    await act(async () => {
      await expect.poll(() => rendered.card().baseCardContext.lifecycle).toBe("action");
    });
    expect(rendered.card().privateContext.template).toContain("CERTIFICATE");
    expect(rendered.card().privateContext.template).toContain("environment:PROD");
    expect(rendered.card().baseCardContext.done).toBe(false);
  } finally {
    await rendered.unmount();
  }
});

it("publishes complete only when the saved role ARN matches the stack output", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  variableState.values = {
    AWS_ACCOUNT_ID: "123456789012",
    AWS_ROLE_ARN: "arn:aws:iam::123456789012:role/zeninstaller-github",
  };
  const rendered = await render(store);
  try {
    await act(async () => {
      await expect.poll(() => rendered.card().baseCardContext.lifecycle).toBe("complete");
    });
    expect(rendered.card().baseCardContext.done).toBe(true);
    expect(store.getSnapshot().cards[cardId]).toMatchObject({
      initialised: true,
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
    });
  } finally {
    await rendered.unmount();
  }
});

it("surfaces missing certificates and query failures without fabricating completion", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  vi.mocked(getAwsSsoSigningCertificate).mockResolvedValueOnce(null);
  const missing = await render(store);
  try {
    await act(async () => {
      await expect.poll(() => missing.card().baseCardContext.lifecycle).toBe("ready");
    });
    expect(missing.card().privateContext.noCertificate).toBe(true);
  } finally {
    await missing.unmount();
  }

  vi.mocked(findAwsSsoApp).mockRejectedValueOnce(new Error("Certificate lookup failed"));
  const failedStore = createAppContext();
  completePrerequisites(failedStore);
  const failed = await render(failedStore);
  try {
    await act(async () => {
      await expect.poll(() => failed.card().baseCardContext.lifecycle).toBe("error");
    });
    expect(failed.card().privateContext.error).toBe("Certificate lookup failed");
    expect(failed.card().baseCardContext.done).toBe(false);
  } finally {
    await failed.unmount();
  }
});

it("keeps prerequisite ids while syncing lifecycle state", () => {
  const next = reducer(initialState, {
    type: "sync",
    lifecycle: "action",
    unmetCardPrerequisites: [],
  });
  expect(next.baseCardContext.prerequisiteIds).toEqual([awsSsoCardId, repoCardId]);
  expect(next.baseCardContext.unmetCardPrerequisites).toEqual([]);
});
