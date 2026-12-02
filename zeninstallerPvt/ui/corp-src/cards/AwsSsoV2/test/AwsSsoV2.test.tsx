/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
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
} from "../../../api/azureGraph";
import { createAppContext } from "../../../appContext";
import { ensureScopeConsent, hasScopeConsent } from "../../../auth/msal";
import { cardId, initialState, reducer } from "../stateMachine";
import { useAwsSsoV2 } from "../useAwsSsoV2";

const variables = vi.hoisted(() => ({
  values: {} as Record<string, string>,
  loading: false,
  error: false,
}));

vi.mock("../../../auth/msal", async (importOriginal) => ({
  ...await importOriginal<object>(),
  hasScopeConsent: vi.fn(),
  ensureScopeConsent: vi.fn(),
}));
vi.mock("../../../api/azureGraph", async (importOriginal) => ({
  ...await importOriginal<object>(),
  addAwsSsoSigningCertificate: vi.fn(),
  configureAwsSsoApp: vi.fn(),
  createAwsSsoApp: vi.fn(),
  ensureAwsSsoGroupAssignment: vi.fn(),
  findAwsSsoApp: vi.fn(),
  getAwsSsoSigningCertificate: vi.fn(),
  getGroupByName: vi.fn(),
  hasAwsSsoRoleClaim: vi.fn(),
  setAwsSsoClaims: vi.fn(),
}));
// Two groups, so the tests cover the card handling a list rather than one name.
vi.mock("../config", async (importOriginal) => {
  const groups = ["PrivilegedAccounts", "CloudAdmins"];
  return { ...await importOriginal<object>(), AWS_SSO_ADMIN_GROUPS: groups };
});
vi.mock("../../../hooks/useGithubVariablesV2", () => ({
  useGithubVariablesV2: ({ target }: { target: unknown }) => ({
    ...variables,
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
  store.update("repo_v2", {
    title: "Repository & environment 2",
    currentBaseCardStatus: "complete",
    currentStatus: "complete",
    githubRepository: repository,
  });
  store.update("create_admin_users_v2", {
    title: "Create admin users 2",
    currentBaseCardStatus: "complete",
    currentStatus: "complete",
  });
}

async function render(store: ReturnType<typeof createAppContext>) {
  let latest: ReturnType<typeof useAwsSsoV2> | undefined;
  const root = createRoot(document.createElement("div"));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Harness() {
    latest = useAwsSsoV2(store);
    return null;
  }
  await act(async () => root.render(
    <QueryClientProvider client={queryClient}>
      <Harness />
    </QueryClientProvider>,
  ));
  return { card: () => latest!, unmount: () => act(async () => root.unmount()) };
}

beforeEach(() => {
  variables.values = {};
  variables.loading = false;
  variables.error = false;
  vi.mocked(hasScopeConsent).mockResolvedValue(true);
  vi.mocked(ensureScopeConsent).mockResolvedValue(true);
  vi.mocked(getGroupByName).mockImplementation(async (_account, name) => ({ id: `id-${name}`, displayName: name }) as never);
  vi.mocked(findAwsSsoApp).mockResolvedValue(null);
  vi.mocked(getAwsSsoSigningCertificate).mockResolvedValue(null);
  vi.mocked(hasAwsSsoRoleClaim).mockResolvedValue(false);
});

it("returns the exact card shape and stays blocked until v2 prerequisites are complete", async () => {
  const rendered = await render(createAppContext());
  try {
    expect(Object.keys(rendered.card())).toEqual(["baseCardContext", "privateContext"]);
    expect(rendered.card().baseCardContext).toMatchObject({
      cardId,
      lifecycle: "blocked",
      unmetCardPrerequisites: ["azure_login_v2", "repo_v2", "create_admin_users_v2"],
      done: false,
    });
  } finally {
    await rendered.unmount();
  }
});

it("requires a valid AWS account ID before checking or configuring Entra", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const rendered = await render(store);
  try {
    expect(rendered.card().baseCardContext).toMatchObject({ lifecycle: "ready", stateMachine: { currentState: "configure" }, done: false });
    expect(hasScopeConsent).not.toHaveBeenCalled();
  } finally {
    await rendered.unmount();
  }
});

it("shows the consent action from the read-only precheck", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  variables.values = { AWS_ACCOUNT_ID: "123456789012" };
  vi.mocked(hasScopeConsent).mockResolvedValue(false);
  const rendered = await render(store);
  try {
    await act(async () => {
      await expect.poll(() => rendered.card().baseCardContext.lifecycle).toBe("action");
    });
    expect(rendered.card().privateContext.precheck).toBe("needs-consent");
    expect(rendered.card().baseCardContext.done).toBe(false);
  } finally {
    await rendered.unmount();
  }
});

it("publishes complete when the existing app, certificate, and role claim are valid", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  variables.values = { AWS_ACCOUNT_ID: "123456789012" };
  vi.mocked(findAwsSsoApp).mockResolvedValue({ appObjectId: "app", spId: "sp" });
  vi.mocked(getAwsSsoSigningCertificate).mockResolvedValue("CERTIFICATE");
  vi.mocked(hasAwsSsoRoleClaim).mockResolvedValue(true);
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

it("runs the card-owned setup steps and publishes completion", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  variables.values = { AWS_ACCOUNT_ID: "123456789012" };
  vi.mocked(createAwsSsoApp).mockResolvedValue({ appObjectId: "app", spId: "sp" });
  vi.mocked(addAwsSsoSigningCertificate).mockResolvedValue("CERTIFICATE");
  vi.mocked(ensureAwsSsoGroupAssignment).mockResolvedValue(true);
  const rendered = await render(store);
  try {
    await act(async () => {
      await expect.poll(() => rendered.card().privateContext.precheck).toBe("ready");
      await rendered.card().privateContext.run();
    });
    expect(configureAwsSsoApp).toHaveBeenCalled();
    expect(ensureAwsSsoGroupAssignment).toHaveBeenCalledWith(expect.anything(), "sp", "id-PrivilegedAccounts", "tenant");
    expect(ensureAwsSsoGroupAssignment).toHaveBeenCalledWith(expect.anything(), "sp", "id-CloudAdmins", "tenant");
    expect(setAwsSsoClaims).toHaveBeenCalledWith(expect.anything(), "sp", expect.objectContaining({
      adminGroupIds: ["id-PrivilegedAccounts", "id-CloudAdmins"],
    }), "tenant");
    expect(rendered.card().privateContext.steps.map((step) => step.status)).toEqual([
      "done", "done", "done", "done", "done",
    ]);
    expect(rendered.card().baseCardContext.lifecycle).toBe("complete");
  } finally {
    await rendered.unmount();
  }
});

it("syncs prerequisites without replacing the public card context", () => {
  const ready = reducer(initialState, {
    type: "sync",
    lifecycle: "configure",
    unmetCardPrerequisites: [],
  });
  expect(ready.baseCardContext.prerequisiteIds).toEqual(["azure_login_v2", "repo_v2", "create_admin_users_v2"]);
  expect(ready.baseCardContext.unmetCardPrerequisites).toEqual([]);
});

it("stays blocked until Create admin users 2 completes, then looks up PrivilegedAccounts", async () => {
  variables.values = { AWS_ACCOUNT_ID: "123456789012" };
  const store = createAppContext();
  completePrerequisites(store);
  store.update("create_admin_users_v2", { title: "Create admin users 2", currentBaseCardStatus: "ready", currentStatus: "ready" });
  const rendered = await render(store);
  try {
    expect(rendered.card().baseCardContext).toMatchObject({ lifecycle: "blocked", unmetCardPrerequisites: ["create_admin_users_v2"] });
    await act(async () => store.update("create_admin_users_v2", { title: "Create admin users 2", currentBaseCardStatus: "complete", currentStatus: "complete" }));
    await vi.waitFor(() => expect(getGroupByName).toHaveBeenCalledWith(expect.anything(), "PrivilegedAccounts", "tenant"));
  } finally {
    await rendered.unmount();
  }
});

it("names the missing admin groups and holds setup back until every group exists", async () => {
  variables.values = { AWS_ACCOUNT_ID: "123456789012" };
  vi.mocked(getGroupByName).mockImplementation(async (_account, name) => (name === "CloudAdmins" ? null : { id: `id-${name}`, displayName: name }) as never);
  const store = createAppContext();
  completePrerequisites(store);
  const rendered = await render(store);
  try {
    await act(async () => {
      await expect.poll(() => rendered.card().privateContext.precheck).toBe("needs-group");
    });
    expect(rendered.card().privateContext.missingGroups).toEqual(["CloudAdmins"]);
    expect(rendered.card().baseCardContext.summary).toBe("Create the CloudAdmins group");
  } finally {
    await rendered.unmount();
  }
});

it("isn't complete while the claim lacks a listed group", async () => {
  variables.values = { AWS_ACCOUNT_ID: "123456789012" };
  vi.mocked(findAwsSsoApp).mockResolvedValue({ appObjectId: "app", spId: "sp" });
  vi.mocked(getAwsSsoSigningCertificate).mockResolvedValue("CERTIFICATE");
  vi.mocked(hasAwsSsoRoleClaim).mockResolvedValue(false);
  const store = createAppContext();
  completePrerequisites(store);
  const rendered = await render(store);
  try {
    await act(async () => {
      await expect.poll(() => rendered.card().privateContext.precheck).toBe("ready");
    });
    expect(hasAwsSsoRoleClaim).toHaveBeenLastCalledWith(expect.anything(), "sp", {
      readOnly: expect.stringContaining("readonly"),
      admin: expect.stringContaining("admin"),
      adminGroupIds: ["id-PrivilegedAccounts", "id-CloudAdmins"],
    }, "tenant");
    expect(rendered.card().baseCardContext.done).toBe(false);
  } finally {
    await rendered.unmount();
  }
});
