/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { describe, it, expect, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@mui/material";
import App from "../App";
import { createAppContext } from "../appContext";
import { getAppProgress } from "../appProgress";
import theme from "../theme";
import { verifyTelemetryConnectivity } from "../monitor/applicationInsights";

vi.mock("../appContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../appContext")>();
  return { ...actual, createAppContext: vi.fn(actual.createAppContext) };
});

describe("App - Home Page", () => {
  it("waits for telemetry acceptance before mounting the dashboard", async () => {
    let accept = () => {};
    vi.mocked(verifyTelemetryConnectivity).mockImplementationOnce(() => new Promise<void>((resolve) => { accept = resolve; }));
    vi.mocked(createAppContext).mockClear();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const queryClient = new QueryClient();
    try {
      await act(async () => root.render(
        <QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><App /></ThemeProvider></QueryClientProvider>
      ));
      expect(container.textContent).toContain("Checking application startup");
      expect(createAppContext).not.toHaveBeenCalled();
      await act(async () => accept());
      await expect.poll(() => container.querySelector("#card-github_login_v2")).not.toBeNull();
      expect(createAppContext).toHaveBeenCalled();
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      container.remove();
    }
  });

  it("does not mount the dashboard when startup checks fail", async () => {
    const error = new Error("Startup failure");
    vi.mocked(verifyTelemetryConnectivity).mockRejectedValueOnce(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createAppContext).mockClear();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => root.render(
        <QueryClientProvider client={new QueryClient()}><ThemeProvider theme={theme}><App /></ThemeProvider></QueryClientProvider>
      ));
      await expect.poll(() => container.textContent).toContain("The page is unavailable");
      expect(container.querySelector("main h1")?.textContent).toBe("Unavailable");
      expect(container.querySelector('[role="alert"]')?.textContent).toContain("Check the browser console for details.");
      expect(container.querySelector('[id^="card-"]')).toBeNull();
      expect(container.textContent).not.toContain("force unlock");
      expect(createAppContext).not.toHaveBeenCalled();
      expect(log).toHaveBeenCalledWith("[startup] Application startup check failed:", error);
    } finally {
      log.mockRestore();
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("rechecks startup without opening the dashboard until telemetry is accepted", async () => {
    const error = new Error("Startup failure");
    const verify = vi.mocked(verifyTelemetryConnectivity);
    verify.mockClear().mockRejectedValueOnce(error).mockRejectedValueOnce(error).mockResolvedValueOnce(undefined);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createAppContext).mockClear();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => root.render(
        <QueryClientProvider client={new QueryClient()}><ThemeProvider theme={theme}><App /></ThemeProvider></QueryClientProvider>
      ));
      await expect.poll(() => container.textContent).toContain("The page is unavailable");
      const retry = () => [...container.querySelectorAll("button")].find((button) => button.textContent?.includes("Retry startup"))!;
      await act(async () => retry().click());
      await expect.poll(() => verify).toHaveBeenCalledTimes(2);
      await expect.poll(() => container.textContent).toContain("The page is unavailable");
      expect(createAppContext).not.toHaveBeenCalled();
      await act(async () => retry().click());
      await expect.poll(() => container.querySelector("#card-github_login_v2")).not.toBeNull();
      expect(verify).toHaveBeenCalledTimes(3);
    } finally {
      log.mockRestore();
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("waits for an off-path card to refresh before showing goal progress", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const queryClient = new QueryClient();
    try {
      await act(async () => root.render(
        <QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><App /></ThemeProvider></QueryClientProvider>
      ));
      const store = vi.mocked(createAppContext).mock.results.at(-1)!.value;
      await expect.poll(() => {
        const progress = getAppProgress(store.getSnapshot(), "conditional_access_v2");
        return progress.missing.length === 0 && !progress.error && !progress.registering && progress.refreshingTitles.length === 0;
      }, { timeout: 10000 }).toBe(true);
      await expect.poll(() => container.querySelector('[aria-label="Deployment setup progress"][role="progressbar"]')).not.toBeNull();
      const pass = store.getSnapshot().cards.access_pass_v2;
      if (!pass?.initialised) throw new Error("Access Pass did not register");
      await act(async () => store.update("access_pass_v2", { ...pass, currentBaseCardStatus: "loading" }));
      expect(container.querySelector('[role="progressbar"]')?.getAttribute("aria-label")).toContain(pass.title);
      expect(container.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBeNull();
      await act(async () => store.update("access_pass_v2", pass));
      const progress = getAppProgress(store.getSnapshot(), "conditional_access_v2");
      expect(progress.cards.map((card) => card.id)).toEqual([
        "azure_login_v2", "github_login_v2", "repo_v2", "azure_subscription_v2", "conditional_access_v2",
      ]);
      const expected = Math.round(progress.cards.filter((card) => card.lifecycle === "complete").length / progress.cards.length * 100);
      await expect.poll(() => container.querySelector('[aria-label="Deployment setup progress"][role="progressbar"]')?.getAttribute("aria-valuenow")).toBe(String(expected));
      const login = store.getSnapshot().cards.github_login_v2;
      if (!login?.initialised) throw new Error("GitHub login did not register");
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await act(async () => store.update("github_login_v2", { ...login, prerequisiteIds: ["proto_card"] }));
        await expect.poll(() => container.querySelector('[role="alert"]')?.textContent ?? "", { timeout: 5000 }).toContain("Unable to calculate progress");
        expect(container.querySelector('[role="progressbar"]')).toBeNull();
        expect(consoleError).toHaveBeenCalledWith("Deployment progress dependency error:", "Cards did not register: proto_card.");
        await act(async () => store.update("github_login_v2", login));
        await expect.poll(() => container.querySelector('[aria-label="Deployment setup progress"][role="progressbar"]')).not.toBeNull();
      } finally {
        consoleError.mockRestore();
      }
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      container.remove();
    }
  });

  it("renders V2 cards without archived legacy cards", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const queryClient = new QueryClient();
    try {
      await act(async () => root.render(
        <QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><App /></ThemeProvider></QueryClientProvider>
      ));
      await expect.poll(() => container.querySelector("#card-access_pass")).toBeNull();
      expect(container.querySelector("#card-privavd_gallery")).toBeNull();
      expect(container.querySelector("#card-aws_login")).toBeNull();
      expect(container.querySelector("#card-aws_sso")).toBeNull();
      expect(container.querySelector("#card-aws_sso_stack")).toBeNull();
      expect(container.querySelector("#card-privavd_image")).toBeNull();
      expect(container.querySelector("#card-privavd_paw")).toBeNull();
      for (const id of ["github_login", "repo", "azure_login", "azure_subscription", "azure_app_registration", "core_infra", "dns_verify", "create_admin_users", "private_zeninstaller", "global_groups"]) {
        expect(container.querySelector(`#card-${id}`)).toBeNull();
      }
      for (const id of ["github_login_v2", "repo_v2", "azure_login_v2", "azure_subscription_v2", "azure_app_registration_v2", "core_infra_v2", "dns_verify_v2", "create_admin_users_v2", "private_zeninstaller_v2"]) {
        expect(container.querySelectorAll(`#card-${id}`)).toHaveLength(1);
      }
      expect(container.querySelectorAll("#card-access_pass_v2")).toHaveLength(1);
      expect(container.querySelectorAll("#card-paw_image_v2")).toHaveLength(1);
      expect(container.querySelectorAll("#card-paw_deploy_v2")).toHaveLength(1);
      expect(container.querySelector("#card-title-access_pass_v2")?.textContent).toContain("Access pass 2");
      expect(container.querySelector("#card-title-aws_sso_v2")?.textContent).toContain("AWS App Registration 2");
      expect(container.querySelector("#card-title-aws_sso_stack_v2")?.textContent).toContain("AWS Single Sign-on Stack 2");
      const store = vi.mocked(createAppContext).mock.results.at(-1)!.value;
      expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({
        initialised: true, currentBaseCardStatus: "blocked", currentStatus: "blocked",
      });
      expect(store.getSnapshot().cards.aws_sso_stack_v2).toMatchObject({
        initialised: true, currentBaseCardStatus: "blocked", currentStatus: "blocked",
      });
      expect(store.getSnapshot().cards.aws_sso_v2).toMatchObject({
        initialised: true, currentBaseCardStatus: "blocked", currentStatus: "blocked",
      });
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      container.remove();
    }
  });

  it("should render without crashing", () => {
    const container = document.createElement("div");
    const root = createRoot(container);

    expect(() => {
      root.render(<QueryClientProvider client={new QueryClient()}><App /></QueryClientProvider>);
    }).not.toThrow();

    root.unmount();
  });

  it("should have a DOM container", () => {
    const container = document.createElement("div");
    expect(container).toBeTruthy();
  });

  it("renders both stages only as explicit GA cards", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => {
        root.render(
          <QueryClientProvider client={new QueryClient()}>
            <ThemeProvider theme={theme}><App /></ThemeProvider>
          </QueryClientProvider>
        );
      });

      await expect.poll(() => container.querySelectorAll("#card-GA_SubscriptionBudget").length).toBe(1);
      expect(container.querySelectorAll("#card-GA_CloudFront")).toHaveLength(1);
      expect(container.querySelector("#card-stage_SubscriptionBudget")).toBeNull();
      expect(container.querySelector("#card-stage_CloudFront")).toBeNull();
      const titleButton = container.querySelector<HTMLButtonElement>("#card-title-GA_SubscriptionBudget button")!;
      await act(async () => titleButton.click());
      await expect.poll(() => titleButton.getAttribute("aria-expanded")).toBe("true");
    } finally {
      root.unmount();
      container.remove();
    }
  });

  it("opens the V2 repository from an Actions prerequisite", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const queryClient = new QueryClient();
    try {
      await act(async () => root.render(
        <QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><App /></ThemeProvider></QueryClientProvider>
      ));
      const repoButton = container.querySelector<HTMLButtonElement>("#card-title-repo_v2 button")!;
      if (repoButton.getAttribute("aria-expanded") === "true") await act(async () => repoButton.click());
      await act(async () => container.querySelector<HTMLButtonElement>("#card-title-GA_SubscriptionBudget button")?.click());
      const requirement = [...container.querySelectorAll<HTMLButtonElement>("#card-GA_SubscriptionBudget button")]
        .find((button) => button.textContent?.includes("Repository & environment 2"));
      expect(requirement).toBeDefined();
      await act(async () => requirement!.click());
      await expect.poll(() => repoButton.getAttribute("aria-expanded")).toBe("true");
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      container.remove();
    }
  });

  it("publishes opted-in cards and updates their status after render", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    vi.mocked(createAppContext).mockClear();
    try {
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <ThemeProvider theme={theme}><App /></ThemeProvider>
        </QueryClientProvider>
      );
      await expect.poll(() => vi.mocked(createAppContext).mock.results.at(-1)?.value.getSnapshot().cards.repo_v2).toMatchObject({
        initialised: true, title: "Repository & environment 2",
      });
      const store = vi.mocked(createAppContext).mock.results.at(-1)!.value;
      expect(store.getSnapshot().cards.repo).toBeUndefined();
      expect(store.getSnapshot().cards.github_signup).toBeUndefined();
      expect(container.querySelector("#card-title-github_login")).toBeNull();
      expect(container.querySelector("#card-title-github_login_v2")?.textContent).toContain("GitHub Login 2");
      expect(store.getSnapshot().cards.github_login).toBeUndefined();
      await expect.poll(() => store.getSnapshot().cards.github_login_v2).toMatchObject({
        initialised: true, title: "GitHub Login 2", currentBaseCardStatus: "ready", currentStatus: "ready", githubAccount: null, githubToken: null,
      });
      expect(container.querySelector("#card-title-repo_v2")?.textContent).toContain("Repository & environment 2");
      await expect.poll(() => store.getSnapshot().cards.repo_v2).toMatchObject({
        initialised: true, title: "Repository & environment 2", currentBaseCardStatus: "blocked", currentStatus: "blocked",
      });
      expect(store.getSnapshot().cards.azure_login).toBeUndefined();
      expect(container.querySelector("#card-proto_card")).toBeNull();
      expect(store.getSnapshot().cards.proto_card).toBeUndefined();
    } finally {
      root.unmount();
      container.remove();
    }
  });
});
