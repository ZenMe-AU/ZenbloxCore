/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CardResourceAccessRequest, GaReport } from "../types";
import type { UseDeploymentPlan } from "../useDeploymentPlan";
import theme from "../../../theme";
import { createAppContext, SensitiveToken, type AppContext } from "../../../appContext";

const mocks = vi.hoisted(() => ({
  createVariable: vi.fn(),
  fetchCurrentStep: vi.fn(),
  fetchLogArtifact: vi.fn(),
  fetchPlan: vi.fn(),
  updateVariable: vi.fn(),
  remoteStart: vi.fn(),
  remoteStop: vi.fn(),
  remoteHook: vi.fn(),
  remoteState: { status: "idle", runnerJoined: false, stage: null, loggedIn: [], error: null, outcome: null, hasOutput: false, canStop: false },
  getToken: vi.fn(async () => "azure-token"),
  onConfirmed: vi.fn(),
  variables: {} as Record<string, string>,
  plan: {} as Partial<UseDeploymentPlan>,
  planPermissions: { ready: true, missing: [] as string[] | null, error: null as string | null },
  planAccessStatus: "ready",
  planConsent: [] as string[],
  planApp: {} as { id?: string; error?: string },
  accessRequest: vi.fn(),
  providerStatus: "ready",
  unregisteredProviders: [] as string[],
  unregisteredManagementProviders: [] as string[],
  registerProviders: vi.fn(),
}));

vi.mock("../api", () => ({
  createVariable: mocks.createVariable,
  fetchCurrentStep: mocks.fetchCurrentStep,
  fetchLogArtifact: mocks.fetchLogArtifact,
  fetchPlan: mocks.fetchPlan,
  updateVariable: mocks.updateVariable,
}));

vi.mock("../../../api/github", () => ({ createGithubApi: () => ({}) }));
vi.mock("../../../cards/RepoV2/api", () => ({
  createRepoApi: () => ({ fetchBranches: async () => [{ name: "PROD", commit: "latest", protected: false }] }),
}));

vi.mock("../../../hooks/useGithubVariablesV2", () => ({
  useGithubVariablesV2: () => ({
    values: mocks.variables,
    loading: false,
    refreshing: false,
    error: false,
    onRefresh: vi.fn(),
    onConfirmed: mocks.onConfirmed,
  }),
}));

vi.mock("../../../auth/msal", async (importOriginal) => ({ ...await importOriginal<object>(), getToken: mocks.getToken }));

vi.mock("../useDeploymentPlan", () => ({
  useDeploymentPlan: () => mocks.plan,
}));

vi.mock("../../../hooks/util/useAzurePermissions", () => ({
  useAzurePermissions: () => ({ ...mocks.planPermissions, granting: false, grant: vi.fn() }),
  useServicePrincipalId: () => mocks.planApp,
}));

vi.mock("../../../hooks/util/useAzureCardAccess", () => ({
  useCardResourceAccess: (_target: unknown, request: CardResourceAccessRequest) => {
    mocks.accessRequest(request);
    return {
      status: request.armRoles.some((role) => role.objectId) ? mocks.planAccessStatus : mocks.unregisteredManagementProviders.length ? "warning" : "ready",
      error: null,
      failureKind: null,
      retry: vi.fn(),
      check: vi.fn(),
      reportFailure: vi.fn(),
      missingRoles: null,
      missingEntra: null,
      unregisteredProviders: request.armRoles.some((role) => role.objectId) ? [] : mocks.unregisteredManagementProviders,
      registeringProviders: false,
      registerProviders: vi.fn(),
      missingConsent: isPlanCheck(request) ? mocks.planConsent : [],
      grantConsent: vi.fn(),
    };
  },
}));

vi.mock("../../../hooks/util/useProviderRegistration", () => ({
  useUnregisteredProviders: () => ({
    status: mocks.providerStatus,
    error: null,
    unregistered: mocks.unregisteredProviders,
    registering: false,
    register: mocks.registerProviders,
    retry: vi.fn(),
  }),
}));

vi.mock("../../RemoteTerminal/useRemoteTerminal", () => ({
  useRemoteTerminal: (options: unknown) => {
    mocks.remoteHook(options);
    return {
      start: mocks.remoteStart,
      stop: mocks.remoteStop,
      terminal: null,
      resize: vi.fn(),
      sessionId: null,
      deviceCode: null,
      ...mocks.remoteState,
    };
  },
}));

vi.mock("../../RemoteTerminal/RemoteTerminal", () => ({
  default: ({ session }: { session: { hasOutput: boolean } }) => session.hasOutput ? <div data-testid="ga-remote-terminal">Remote terminal</div> : null,
}));

import GaCloudFront from "../../../cards/GaCloudFront/GaCloudFront";
import { GA_CLOUDFRONT_CARD_ID } from "../../../cards/GaCloudFront/config";
import GaSubscriptionBudget from "../../../cards/GaSubscriptionBudget/GaSubscriptionBudget";
import { GA_SUBSCRIPTION_BUDGET_CARD_ID, GA_SUBSCRIPTION_BUDGET_DEFINITION } from "../../../cards/GaSubscriptionBudget/config";
import { useBaseGithubActionsMachine, type UseBaseGithubActions } from "../useBaseGithubActionsMachine";
import { APP_SCOPES } from "../../../config/azureConfig";

// Only the plan check asks for the app consent.
const isPlanCheck = (request: CardResourceAccessRequest) => request.appConsent.includes(APP_SCOPES[0]);
const lastPlanRequest = () => mocks.accessRequest.mock.calls.map(([request]) => request as CardResourceAccessRequest).filter(isPlanCheck).at(-1);

const account = { id: 1, login: "owner", type: "Organization" as const, htmlUrl: "https://github.example/owner" };
const githubSession = { token: new SensitiveToken("v2-token"), mode: "direct" as const };
const baseVariables = {
  AZURE_CLIENT_ID: "client",
  AZURE_PLAN_CLIENT_ID: "plan-client",
  AZURE_SUBSCRIPTION_ID: "subscription",
  AZURE_TENANT_ID: "tenant",
  AWS_ROLE_ARN: "arn:aws:iam::123456789012:role/github",
  TF_STATE_RESOURCE_GROUP: "state-rg",
  TF_STATE_STORAGE_ACCOUNT: "stateaccount",
};
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function plan(report: Partial<GaReport> = {}, overrides: Partial<UseDeploymentPlan> = {}): Partial<UseDeploymentPlan> {
  return {
    latestSha: "latest",
    reports: [
      { stage: "SubscriptionBudget", status: "pending", ...report } as GaReport,
      { stage: "CloudFront", status: "pending", ...report } as GaReport,
    ],
    reportSummaries: {},
    hasPlan: true,
    reportsLoading: false,
    reportsError: false,
    retryReports: vi.fn(),
    runs: {},
    deployedEnv: null,
    planEnvironmentStatus: "ready",
    retryPlanEnvironment: vi.fn(),
    onRun: vi.fn(),
    deployCard: vi.fn(async (_dir: string, start: (isCurrent: () => boolean) => Promise<boolean>) => { await start(() => true); }),
    forcePlan: vi.fn(),
    forceDeploy: vi.fn(),
    forceIdle: vi.fn(),
    forceError: vi.fn(),
    setReportSummary: vi.fn(),
    ...overrides,
  };
}

function publishPrerequisites(appCtx: AppContext) {
  const complete = { currentBaseCardStatus: "complete", currentStatus: "complete" } as const;
  appCtx.update("github_login_v2", { title: "GitHub Login 2", ...complete, githubAccount: { login: "owner" }, githubToken: githubSession.token, githubMode: githubSession.mode });
  appCtx.update("repo_v2", {
    title: "Repository & environment 2",
    ...complete,
    githubRepository: {
      account,
      repository: { id: 7, name: "repo", htmlUrl: "https://github.example/owner/repo" },
      environment: { id: 1, name: "PROD", settingsUrl: "https://github.example/env" },
    },
  });
  appCtx.update("azure_login_v2", {
    title: "Azure login 2",
    ...complete,
    azureAccount: { homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant", localAccountId: "local", username: "user@example.com" },
    azureTenantId: "tenant",
  });
  appCtx.update("core_infra_v2", { title: "Private hosting environment 2", ...complete, corpName: "corp", dnsName: "corp.example", location: "australiaeast" });
  appCtx.update("azure_subscription_v2", {
    title: "Choose Azure subscription 2",
    ...complete,
    azureSubscription: { id: "subscription", displayName: "Subscription", tenantId: "tenant" },
    tenantId: "tenant",
    subscriptionId: "subscription",
  });
  appCtx.update("azure_app_registration_v2", { title: "Azure app registration 2", ...complete, azureClientId: "client", planClientId: "plan-client" });
  appCtx.update("aws_sso_stack_v2", { title: "AWS SSO stack 2", ...complete, roleArn: baseVariables.AWS_ROLE_ARN });
}

function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </QueryClientProvider>
  );
}

async function renderCard({ prerequisites = true } = {}) {
  const appCtx = createAppContext();
  if (prerequisites) publishPrerequisites(appCtx);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<Providers><GaSubscriptionBudget appCtx={appCtx} /></Providers>);
  });
  await act(async () => container.querySelector<HTMLButtonElement>(`#card-title-${GA_SUBSCRIPTION_BUDGET_CARD_ID} button`)?.click());
  return { appCtx, container, root };
}

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement | undefined {
  return [...container.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent?.includes(name));
}

describe("GA cards", () => {
  let root: Root | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
    mocks.variables = { ...baseVariables, CONTACT_EMAILS: "owner@example.com" };
    mocks.plan = plan();
    mocks.planPermissions = { ready: true, missing: [], error: null };
    mocks.planAccessStatus = "ready";
    mocks.planConsent = [];
    mocks.planApp = { id: "plan-app-object-id" };
    mocks.providerStatus = "ready";
    mocks.unregisteredProviders = [];
    mocks.unregisteredManagementProviders = [];
    mocks.fetchPlan.mockResolvedValue({ resource_changes: [] });
    mocks.fetchLogArtifact.mockResolvedValue("failure output");
    mocks.fetchCurrentStep.mockReset().mockResolvedValue(null);
    mocks.remoteStart.mockResolvedValue(true);
    Object.assign(mocks.remoteState, { status: "idle", runnerJoined: false, stage: null, loggedIn: [], error: null, outcome: null, hasOutput: false, canStop: false });
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = undefined;
    document.body.replaceChildren();
  });

  it("returns exactly baseCardContext and privateContext", async () => {
    const appCtx = createAppContext();
    const onCard = vi.fn<(card: UseBaseGithubActions) => void>();
    function Probe() {
      const card = useBaseGithubActionsMachine(appCtx, GA_SUBSCRIPTION_BUDGET_DEFINITION);
      useEffect(() => onCard(card));
      return null;
    }
    const container = document.createElement("div");
    root = createRoot(container);
    await act(async () => root!.render(<Providers><Probe /></Providers>));

    expect(Object.keys(onCard.mock.lastCall![0])).toEqual(["baseCardContext", "privateContext"]);
    expect(appCtx.getSnapshot().cards[GA_SUBSCRIPTION_BUDGET_CARD_ID]).toMatchObject({
      permissions: { status: "partial", azure: {
        tokenScopes: APP_SCOPES,
        planApplicationGraphPermissions: GA_SUBSCRIPTION_BUDGET_DEFINITION.planAccess.graphPermissions,
        resourceAccess: GA_SUBSCRIPTION_BUDGET_DEFINITION.deployAccess(mocks.variables),
      } },
    });
  });

  it("retains the transcript until Azure and optional AWS sign-in finish", async () => {
    mocks.plan = plan({}, { runs: { SubscriptionBudget: { state: "active", kind: "deploy", countdown: 30, retryCount: 0 } } });
    Object.assign(mocks.remoteState, { status: "connected", runnerJoined: true, stage: "aws-login", loggedIn: ["azure"], canStop: true });
    const card = await renderCard();
    root = card.root;
    const rerender = () => act(async () => root!.render(<Providers><GaSubscriptionBudget appCtx={card.appCtx} /></Providers>));
    expect(card.container.textContent).toContain("AWS Login");
    expect(card.container.querySelector('[data-testid="ga-remote-terminal"]')).toBeNull();
    await act(async () => card.container.querySelector<HTMLButtonElement>('[aria-label="End terminal session"]')!.click());
    expect(mocks.remoteStop).toHaveBeenCalledOnce();

    Object.assign(mocks.remoteState, { hasOutput: true, canStop: false, status: "closed", outcome: "stopped" });
    await rerender();
    expect(card.container.querySelector('[data-testid="ga-remote-terminal"]')).not.toBeNull();
    expect(card.container.textContent).not.toContain("The workflow will continue on its own.");

    Object.assign(mocks.remoteState, { status: "error", outcome: "failed", error: { kind: "login-failed", cloud: "aws", exitCode: 9 } });
    await rerender();
    expect(card.container.textContent).toContain("AWS login failed (exit 9)");
    expect(card.container.querySelector('[data-testid="ga-remote-terminal"]')).not.toBeNull();

    Object.assign(mocks.remoteState, { status: "closed", outcome: "completed", error: null, loggedIn: [] });
    await rerender();
    expect(card.container.querySelector('[data-testid="ga-remote-terminal"]')).not.toBeNull();
    expect(card.container.textContent).not.toContain("The workflow will continue on its own.");

    Object.assign(mocks.remoteState, { loggedIn: ["azure"] });
    await rerender();
    expect(card.container.querySelector('[data-testid="ga-remote-terminal"]')).toBeNull();
    expect(card.container.textContent).toContain("Azure sign-in completed. The workflow will continue on its own.");

    Object.assign(mocks.remoteState, { loggedIn: ["azure", "aws"] });
    await rerender();
    expect(card.container.querySelector('[data-testid="ga-remote-terminal"]')).toBeNull();
    expect(card.container.textContent).toContain("Azure and AWS sign-in completed. The workflow will continue on its own.");
    expect(card.container.textContent).not.toContain("Deploy succeeded");

    mocks.plan = plan();
    await rerender();
    expect(card.container.textContent).toContain("Azure and AWS sign-in completed.");
    expect(card.container.textContent).not.toContain("The workflow will continue on its own.");

    Object.assign(mocks.remoteState, { status: "error", outcome: "failed", error: { kind: "api-url-unavailable" }, loggedIn: [], hasOutput: false });
    await rerender();
    expect(card.container.textContent).toContain("Core Infra API URL is unavailable.");
  });

  it("keeps concrete card anchors and remote-terminal dispatch identities distinct", async () => {
    const appCtx = createAppContext();
    publishPrerequisites(appCtx);
    const container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(
        <Providers>
          <GaSubscriptionBudget appCtx={appCtx} />
          <GaCloudFront appCtx={appCtx} />
        </Providers>
      );
    });

    expect(container.querySelector(`#card-${GA_SUBSCRIPTION_BUDGET_CARD_ID}`)).not.toBeNull();
    expect(container.querySelector(`#card-${GA_CLOUDFRONT_CARD_ID}`)).not.toBeNull();
    expect(mocks.remoteHook).toHaveBeenCalledWith(expect.objectContaining({ dir: "SubscriptionBudget", workflowId: "deploy.yml" }));
    expect(mocks.remoteHook).toHaveBeenCalledWith(expect.objectContaining({ dir: "CloudFront", workflowId: "deploy.yml" }));
  });

  it.each([
    ["budget", GaSubscriptionBudget, GA_SUBSCRIPTION_BUDGET_CARD_ID],
    ["CloudFront", GaCloudFront, GA_CLOUDFRONT_CARD_ID],
  ])("keeps %s loading until prerequisites settle and clears force-unlock", async (_name, Card, cardId) => {
    const appCtx = createAppContext();
    const published: string[] = [];
    appCtx.subscribe((event) => {
      if ("cardId" in event && event.cardId === cardId) {
        const card = appCtx.getSnapshot().cards[cardId];
        if (card?.initialised) published.push(card.currentBaseCardStatus);
      }
    });
    const container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(<Providers><Card appCtx={appCtx} /></Providers>));
    await act(async () => container.querySelector<HTMLButtonElement>(`#card-title-${cardId} button`)?.click());
    expect(published[0]).toBe("loading");
    expect(container.textContent).toContain("Loading...");
    expect(container.textContent).not.toContain("force unlock this card");

    await act(async () => {
      publishPrerequisites(appCtx);
      const core = appCtx.getSnapshot().cards.core_infra_v2;
      if (!core?.initialised) throw new Error("Missing core prerequisite");
      appCtx.update("core_infra_v2", { ...core, currentBaseCardStatus: "loading" });
    });
    expect(appCtx.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "loading" });
    expect(container.textContent).not.toContain("force unlock this card");

    await act(async () => {
      const core = appCtx.getSnapshot().cards.core_infra_v2;
      if (!core?.initialised) throw new Error("Missing core prerequisite");
      appCtx.update("core_infra_v2", { ...core, currentBaseCardStatus: "ready" });
    });
    expect(appCtx.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "blocked" });
    await act(async () => buttonNamed(container, "click here to force unlock this card")?.click());
    expect(container.textContent).toContain("This card is force-unlocked");

    await act(async () => {
      const core = appCtx.getSnapshot().cards.core_infra_v2;
      if (!core?.initialised) throw new Error("Missing core prerequisite");
      appCtx.update("core_infra_v2", { ...core, currentBaseCardStatus: "loading" });
    });
    expect(appCtx.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "loading" });
    expect(container.textContent).not.toContain("This card is force-unlocked");

    await act(async () => {
      const core = appCtx.getSnapshot().cards.core_infra_v2;
      if (!core?.initialised) throw new Error("Missing core prerequisite");
      appCtx.update("core_infra_v2", { ...core, currentBaseCardStatus: "ready" });
    });
    expect(container.textContent).toContain("force unlock this card");
    expect(container.textContent).not.toContain("This card is force-unlocked");
    await act(async () => publishPrerequisites(appCtx));
    await expect.poll(() => appCtx.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "ready" });
  });

  it.each([
    ["budget", GaSubscriptionBudget, GA_SUBSCRIPTION_BUDGET_CARD_ID],
    ["CloudFront", GaCloudFront, GA_CLOUDFRONT_CARD_ID],
  ])("publishes %s as loading first even when prerequisites are ready", async (_name, Card, cardId) => {
    const appCtx = createAppContext();
    publishPrerequisites(appCtx);
    const published: string[] = [];
    appCtx.subscribe((event) => {
      if ("cardId" in event && event.cardId === cardId) {
        const card = appCtx.getSnapshot().cards[cardId];
        if (card?.initialised) published.push(card.currentBaseCardStatus);
      }
    });
    root = createRoot(document.createElement("div"));
    await act(async () => root!.render(<Providers><Card appCtx={appCtx} /></Providers>));
    expect(published[0]).toBe("loading");
    await expect.poll(() => appCtx.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "ready" });
  });

  it("asks for missing card variables without blocking the card", async () => {
    mocks.variables = { ...baseVariables };
    const rendered = await renderCard();
    root = rendered.root;

    expect(rendered.container.textContent).toContain("CONTACT_EMAILS not set");
    expect(rendered.container.querySelector("#GA_SubscriptionBudget-variable-CONTACT_EMAILS")).not.toBeNull();
    expect(buttonNamed(rendered.container, "Create plan")?.disabled).toBe(true);
  });

  it("creates a plan when none exists", async () => {
    const rendered = await renderCard();
    root = rendered.root;

    await expect.poll(() => buttonNamed(rendered.container, "Create plan")?.disabled).toBe(false);
    await act(async () => buttonNamed(rendered.container, "Create plan")?.click());
    expect(mocks.plan.onRun).toHaveBeenCalledOnce();
    expect(mocks.plan.onRun).toHaveBeenCalledWith("SubscriptionBudget");
  });

  it("warns about the unregistered budget provider and offers registration", async () => {
    mocks.providerStatus = "unregistered";
    mocks.unregisteredProviders = ["Microsoft.Consumption"];
    mocks.unregisteredManagementProviders = ["Microsoft.Storage"];
    const rendered = await renderCard();
    root = rendered.root;

    expect(rendered.container.textContent).toContain("Register these Azure resource providers before planning: Microsoft.Consumption.");
    expect(buttonNamed(rendered.container, "Create plan")?.disabled).toBe(true);
    await act(async () => buttonNamed(rendered.container, "Register providers")?.click());
    expect(mocks.registerProviders).toHaveBeenCalledOnce();
    expect(mocks.plan.onRun).not.toHaveBeenCalled();
  });

  it("uses one plan action for changed inputs and explains what it does", async () => {
    mocks.variables = { ...baseVariables, CONTACT_EMAILS: "new@example.com" };
    mocks.plan = plan({ status: "success", runId: "plan-1" }, { deployedEnv: { ...baseVariables, CONTACT_EMAILS: "old@example.com" } });
    const rendered = await renderCard();
    root = rendered.root;

    expect(rendered.container.querySelector<HTMLInputElement>("#GA_SubscriptionBudget-variable-CONTACT_EMAILS")?.value).toBe("new@example.com");
    expect(rendered.container.textContent).toContain("Run GitHub Actions to generate a plan. This does not deploy changes.");
    expect(buttonNamed(rendered.container, "Refresh plan")).toBeUndefined();
    expect(buttonNamed(rendered.container, "Create plan")).toBeUndefined();
    await expect.poll(() => buttonNamed(rendered.container, "Update plan")?.disabled).toBe(false);
    await act(async () => buttonNamed(rendered.container, "Update plan")?.click());
    expect(mocks.plan.onRun).toHaveBeenCalledWith("SubscriptionBudget");
  });

  it.each([
    ["pending Graph permissions", () => { mocks.planPermissions = { ready: false, missing: null, error: null }; }],
    ["failed Graph permissions", () => { mocks.planPermissions = { ready: false, missing: null, error: "Check failed" }; }],
    ["missing Graph permissions", () => { mocks.planPermissions = { ready: false, missing: ["permission"], error: null }; }],
    ["idle plan access", () => { mocks.planAccessStatus = "idle"; }],
    ["unchecked plan access", () => { mocks.planAccessStatus = "checking"; }],
    ["missing plan access", () => { mocks.planAccessStatus = "warning"; }],
    ["failed plan access", () => { mocks.planAccessStatus = "error"; }],
    ["idle providers", () => { mocks.providerStatus = "idle"; }],
    ["unchecked providers", () => { mocks.providerStatus = "checking"; }],
    ["unregistered providers", () => { mocks.providerStatus = "unregistered"; }],
    ["failed provider check", () => { mocks.providerStatus = "error"; }],
  ])("blocks the plan button and handler for %s", async (_label, block) => {
    block();
    const appCtx = createAppContext();
    publishPrerequisites(appCtx);
    const onCard = vi.fn<(card: UseBaseGithubActions) => void>();
    function Probe() {
      const card = useBaseGithubActionsMachine(appCtx, GA_SUBSCRIPTION_BUDGET_DEFINITION);
      useEffect(() => onCard(card));
      return null;
    }
    const container = document.createElement("div");
    root = createRoot(container);
    await act(async () => root!.render(<Providers><Probe /><GaSubscriptionBudget appCtx={appCtx} /></Providers>));
    await act(async () => container.querySelector<HTMLButtonElement>(`#card-title-${GA_SUBSCRIPTION_BUDGET_CARD_ID} button`)?.click());
    expect(buttonNamed(container, "Create plan")?.disabled).toBe(true);
    await act(async () => onCard.mock.lastCall![0].privateContext.onRunStatusUpdate());
    expect(mocks.plan.onRun).not.toHaveBeenCalled();
  });

  it("updates an edited card variable and confirms it with the owner", async () => {
    mocks.variables = { ...baseVariables, CONTACT_EMAILS: "old@example.com" };
    const rendered = await renderCard();
    root = rendered.root;

    const input = rendered.container.querySelector<HTMLInputElement>("#GA_SubscriptionBudget-variable-CONTACT_EMAILS")!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "new@example.com");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => buttonNamed(rendered.container, "Update 1 variable")?.click());

    expect(mocks.updateVariable).toHaveBeenCalledWith(account, "repo", "CONTACT_EMAILS", "new@example.com", "PROD", githubSession);
    expect(mocks.onConfirmed).toHaveBeenCalledWith("CONTACT_EMAILS", "new@example.com");
  });

  it("keeps an edited contact after a failed save and allows retry", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.variables = { ...baseVariables, CONTACT_EMAILS: "old@example.com" };
    mocks.updateVariable.mockRejectedValueOnce(new Error("sensitive response")).mockResolvedValueOnce(undefined);
    const rendered = await renderCard();
    root = rendered.root;
    const input = rendered.container.querySelector<HTMLInputElement>("#GA_SubscriptionBudget-variable-CONTACT_EMAILS")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "new@example.com");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => buttonNamed(rendered.container, "Update 1 variable")?.click());
    expect(rendered.container.textContent).toContain("Update failed");
    expect(input.value).toBe("new@example.com");
    expect(mocks.onConfirmed).not.toHaveBeenCalled();
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain("sensitive response");
    await act(async () => buttonNamed(rendered.container, "Update 1 variable")?.click());
    expect(mocks.onConfirmed).toHaveBeenCalledWith("CONTACT_EMAILS", "new@example.com");
    errorLog.mockRestore();
  });

  it("shows an active plan run and disables duplicate refreshes", async () => {
    mocks.plan = plan({}, { runs: { SubscriptionBudget: { state: "active", kind: "plan", countdown: 30, retryCount: 0 } } });
    const rendered = await renderCard();
    root = rendered.root;

    const button = buttonNamed(rendered.container, "Running...");
    expect(button?.disabled).toBe(true);
    expect(rendered.container.textContent).toContain("Running... 30s");
    expect(rendered.container.textContent).toContain("Plan running...");
  });

  it("loads a successful plan, exposes deploy, and starts terminal tracking", async () => {
    mocks.plan = plan({ status: "success", runId: "plan-1", planJsonId: "artifact-1", planJsonUrl: "https://github.example/plan.json" });
    const rendered = await renderCard();
    root = rendered.root;

    expect(mocks.fetchPlan).toHaveBeenCalledWith("artifact-1", account, "repo", githubSession);
    await expect.poll(() => mocks.plan.setReportSummary).toHaveBeenCalledWith("SubscriptionBudget", { create: 0, update: 0, delete: 0, replace: 0 });
    await expect.poll(() => rendered.container.textContent).toContain("No changes detected.");
    expect(rendered.container.textContent).toContain("Deploy applies this saved plan unchanged");

    await act(async () => [...rendered.container.querySelectorAll("button")].find((button) => button.textContent === "Deploy")?.click());
    expect(mocks.plan.deployCard).toHaveBeenCalledOnce();
    expect(mocks.remoteStart).toHaveBeenCalledOnce();
    const { getAzureToken } = mocks.remoteHook.mock.lastCall![0] as { getAzureToken: (scopes: string[]) => Promise<string> };
    await expect(getAzureToken(["arm"])).resolves.toBe("azure-token");
    expect(mocks.getToken).toHaveBeenCalledWith(expect.objectContaining({ homeAccountId: "home" }), ["arm"], "tenant");
  });

  it("surfaces report failures and offers a recheck", async () => {
    mocks.plan = plan({ status: "deployed" }, { reportsError: true });
    const rendered = await renderCard();
    root = rendered.root;
    expect(rendered.appCtx.getSnapshot().cards[GA_SUBSCRIPTION_BUDGET_CARD_ID]).toMatchObject({ currentBaseCardStatus: "error" });
    expect(rendered.container.textContent).toContain("Unable to load GitHub Actions reports");
    await act(async () => buttonNamed(rendered.container, "Recheck reports")?.click());
    expect(mocks.plan.retryReports).toHaveBeenCalledOnce();
  });

  it.each([
    ["pending", "No plan is available yet"],
    ["success", "Plan details are unavailable"],
    ["failed", "The plan failed"],
  ] as const)("explains unavailable plan details for %s", async (status, message) => {
    mocks.plan = plan({ status });
    const rendered = await renderCard();
    root = rendered.root;
    expect(rendered.container.textContent).toContain(message);
  });

  it.each(["pending", "missing", "error"] as const)("does not deploy while plan inputs are %s", async (planEnvironmentStatus) => {
    mocks.plan = plan({ status: "success", runId: "plan-1", planJsonId: "artifact-1" }, { planEnvironmentStatus });
    const rendered = await renderCard();
    root = rendered.root;
    expect(rendered.container.textContent).toContain(planEnvironmentStatus === "pending" ? "Checking the plan inputs" : "plan inputs");
    expect(buttonNamed(rendered.container, "Deploy")).toBeUndefined();
    if (planEnvironmentStatus === "error") {
      await act(async () => buttonNamed(rendered.container, "Recheck plan inputs")?.click());
      expect(mocks.plan.retryPlanEnvironment).toHaveBeenCalledOnce();
    }
    expect(mocks.plan.deployCard).not.toHaveBeenCalled();
  });

  it("does not display a raw plan artifact error", async () => {
    mocks.fetchPlan.mockRejectedValue(new Error("sensitive artifact failure"));
    mocks.plan = plan({ status: "success", runId: "plan-1", planJsonId: "artifact-1" });
    const rendered = await renderCard();
    root = rendered.root;
    await expect.poll(() => rendered.container.textContent).toContain("Couldn't read the plan details");
    expect(rendered.container.textContent).not.toContain("sensitive artifact failure");
  });

  it("gives the terminal the running deploy to join, but not a running plan", async () => {
    for (const [kind, activeRunId] of [["deploy", "51"], ["plan", undefined]] as const) {
      mocks.plan = plan({}, { runs: { SubscriptionBudget: { state: "active", kind, countdown: 30, retryCount: 0, runId: "51" } } });
      mocks.remoteHook.mockClear();
      const rendered = await renderCard();
      const calls = mocks.remoteHook.mock.calls.map(([options]) => options as { dir: string; activeRunId?: string });
      expect(calls.filter(({ dir }) => dir === "SubscriptionBudget").at(-1)?.activeRunId).toBe(activeRunId);
      await act(async () => rendered.root.unmount());
    }
  });

  it("shows the step a running deploy is on, but not a running plan's or one it can't read", async () => {
    const stepShown = async (kind: "deploy" | "plan") => {
      queryClient.clear();
      mocks.plan = plan({}, { runs: { SubscriptionBudget: { state: "active", kind, countdown: 30, retryCount: 0, runId: "51" } } });
      const rendered = await renderCard();
      await act(async () => new Promise((resolve) => setTimeout(resolve)));
      const text = rendered.container.textContent;
      await act(async () => rendered.root.unmount());
      return text?.includes("Current step: Run ./.github/actions/remote-login");
    };
    mocks.fetchCurrentStep.mockResolvedValue("Run ./.github/actions/remote-login");
    expect(await stepShown("plan")).toBe(false);
    expect(mocks.fetchCurrentStep).not.toHaveBeenCalled();
    expect(await stepShown("deploy")).toBe(true);
    expect(mocks.fetchCurrentStep).toHaveBeenCalledWith(account, "repo", "51", githubSession);
    mocks.fetchCurrentStep.mockRejectedValue(new Error("offline"));
    expect(await stepShown("deploy")).toBe(false);
  });

  it("links its ribbon to the plan and deploy workflows, then to their last runs, or the current one while running", async () => {
    const actions = "https://github.com/owner/repo/actions";
    const planned = { status: "success", runId: "plan-1", deployStatus: "success", deployRunId: "deploy-1" } as const;
    const links = async (current: Partial<UseDeploymentPlan>) => {
      mocks.plan = current;
      const rendered = await renderCard();
      const found = [...rendered.container.querySelectorAll<HTMLAnchorElement>(`#card-${GA_SUBSCRIPTION_BUDGET_CARD_ID} a`)]
        .filter((link) => /workflow/.test(link.textContent ?? "")).map((link) => [link.textContent, link.getAttribute("href")]);
      await act(async () => rendered.root.unmount());
      return found;
    };
    const running = (kind: "plan" | "deploy", runId: string | null) =>
      plan(planned, { runs: { SubscriptionBudget: { state: "active", kind, countdown: 30, retryCount: 0, runId } } });

    expect(await links(plan())).toEqual([
      ["Open plan workflow in GitHub", `${actions}/workflows/plan.yml`],
      ["Open deploy workflow in GitHub", `${actions}/workflows/deploy.yml`],
    ]);
    expect(await links(plan(planned))).toEqual([
      ["Open latest plan workflow run", `${actions}/runs/plan-1`],
      ["Open latest deploy workflow run", `${actions}/runs/deploy-1`],
    ]);
    expect(await links(running("plan", "plan-2"))).toEqual([
      ["Open current plan workflow run", `${actions}/runs/plan-2`],
      ["Open latest deploy workflow run", `${actions}/runs/deploy-1`],
    ]);
    expect(await links(running("deploy", null))).toEqual([
      ["Open latest plan workflow run", `${actions}/runs/plan-1`],
      ["Open deploy workflow in GitHub", `${actions}/workflows/deploy.yml`],
    ]);
  });

  it("loads and reveals failed plan output", async () => {
    mocks.plan = plan({ status: "failed", planLogId: 42 });
    const rendered = await renderCard();
    root = rendered.root;

    expect(rendered.appCtx.getSnapshot().cards[GA_SUBSCRIPTION_BUDGET_CARD_ID]).toMatchObject({ currentBaseCardStatus: "error" });
    expect(mocks.fetchLogArtifact).toHaveBeenCalledWith(account, "repo", 42, githubSession);
    await act(async () => buttonNamed(rendered.container, "view result")?.click());
    await expect.poll(() => rendered.container.textContent).toContain("failure output");
  });

  it("shows failed, completed and cancelled deployment outcomes", async () => {
    mocks.plan = plan({ status: "success", runId: "plan-2", deployStatus: "failed", deployRunId: "deploy-2", deployLogId: 43, deployedAt: 1 });
    const failed = await renderCard();
    root = failed.root;
    expect(mocks.fetchLogArtifact).toHaveBeenCalledWith(account, "repo", 43, githubSession);
    expect(failed.container.textContent).toContain("Last Deploy");
    await expect.poll(() => failed.container.textContent).toContain("failure output");
    await act(async () => failed.root.unmount());

    mocks.plan = plan({ status: "deployed", runId: "plan-3", deployStatus: "success", deployRunId: "deploy-3", deployedAt: 1 });
    const completed = await renderCard();
    root = completed.root;
    expect(completed.container.textContent).toContain("Open deployment run in GitHub");
    expect(completed.container.textContent).not.toContain("Cancelled");
    expect(completed.appCtx.getSnapshot().cards[GA_SUBSCRIPTION_BUDGET_CARD_ID]).toMatchObject({ currentBaseCardStatus: "complete" });
    await act(async () => completed.root.unmount());

    mocks.plan = plan({ status: "success", runId: "plan-4", deployStatus: "cancelled", deployRunId: "deploy-4", deployedAt: 1 });
    const cancelled = await renderCard();
    root = cancelled.root;
    expect(cancelled.container.textContent).toContain("Cancelled");
  });

  it("checks consent before the plan app is found, without checking any roles", async () => {
    mocks.planApp = {};
    root = (await renderCard()).root;

    expect(lastPlanRequest()).toMatchObject({ appConsent: APP_SCOPES, armRoles: [] });
  });

  it("leaves out the roles whose variables aren't known, instead of checking the signed-in user", async () => {
    mocks.variables = { ...mocks.variables, TF_STATE_STORAGE_ACCOUNT: "" };
    root = (await renderCard()).root;

    expect(lastPlanRequest()?.armRoles).toEqual([{ scope: "subscription", objectId: "plan-app-object-id", actions: ["*/read"] }]);
  });

  it("asks for missing consent instead of showing the failed plan app lookup", async () => {
    mocks.planConsent = APP_SCOPES;
    mocks.planApp = { error: "invalid_grant: AADSTS65001" };
    const card = await renderCard();
    root = card.root;

    expect(card.container.textContent).not.toContain("AADSTS65001");
  });
});
