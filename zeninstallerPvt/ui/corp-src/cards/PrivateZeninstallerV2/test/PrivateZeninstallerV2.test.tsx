/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { afterEach, expect, it, vi } from "vitest";
import theme from "../../../theme";
import PrivateZeninstallerV2 from "../PrivateZeninstallerV2";

const { context } = vi.hoisted(() => {
  const baseCardContext = { lifecycle: "ready", stateMachine: { currentState: "ready" } };
  const part = {
    status: "warning", summary: "", latest: null, deployed: null, loadingLatest: false, loadingDeployed: false,
    error: null, buildError: null as { message: string; summary: string } | null,
    deployError: null as { message: string; summary: string } | null,
    readError: null as { message: string; summary: string } | null,
    steps: [], building: false, deploying: false, canBuild: false, canDeploy: false, build: vi.fn(), deploy: vi.fn(),
  };
  return {
    context: {
      baseCardContext,
      privateContext: {
        baseCardContext,
        backend: { ...part },
        web: { ...part, staleVariables: [] as string[], showCurrent: false },
        siteBaseUrl: "https://private.example/core/" as string | undefined,
        onPrivateSite: false,
        backendAccess: { status: "ready", missingConsent: [] },
        webAccess: { status: "ready", missingConsent: [] },
        variables: { values: {}, target: null, api: null, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn() },
        githubRepository: { account: { id: 1, login: "org" }, repository: { name: "repo" }, environment: { name: "env" } },
      },
    },
  };
});

vi.mock("../usePrivateZeninstallerV2", () => ({ usePrivateZeninstallerV2: () => context }));
vi.mock("../../../components/baseCard", () => ({ default: ({ children, ribbonButtonsPanel }: { children: ReactNode; ribbonButtonsPanel: ReactNode }) => <>{ribbonButtonsPanel}{children}</> }));
vi.mock("../../../components/AzureAccessCheck/AzureAccessCheck", () => ({ default: () => null }));
afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState(null, "", "/");
});

it("keeps build and deploy errors separate and gives simultaneous actions different IDs", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const { backend, web } = context.privateContext;
  backend.buildError = { summary: "Build error", message: "Backend build details" };
  backend.deployError = { summary: "Deployment error", message: "Backend deploy details" };
  backend.canBuild = true;
  web.canDeploy = true;
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    const table = container.querySelector('table[aria-label="Build and deployment"]')!;
    expect([...table.querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual(["", "Frontend", "Backend"]);
    const rows = table.querySelectorAll("tbody tr");
    expect([...rows].map((row) => row.querySelector("th")?.textContent)).toEqual(["Build", "Deploy"]);
    expect(rows[0].querySelectorAll("td")[1].textContent).toContain("Build error");
    expect(rows[0].querySelectorAll("td")[1].textContent).not.toContain("Deployment error");
    expect(rows[1].querySelectorAll("td")[1].textContent).toContain("Deployment error");
    expect(rows[0].querySelectorAll("td")[0].querySelector('[aria-label="Build frontend"]')).not.toBeNull();
    expect(rows[1].querySelectorAll("td")[0].querySelector('[aria-label="Deploy frontend"]')).not.toBeNull();
    expect(rows[0].querySelectorAll("td")[1].querySelector('[aria-label="Build backend"]')).not.toBeNull();
    expect(rows[1].querySelectorAll("td")[1].querySelector('[aria-label="Deploy backend"]')).not.toBeNull();
    expect(container.textContent).toContain("Backend build details");
    expect(container.textContent).toContain("Backend deploy details");
    await act(async () => {
      (container.querySelector('[aria-label="Build backend"]') as HTMLButtonElement).click();
      (container.querySelector('[aria-label="Deploy frontend"]') as HTMLButtonElement).click();
    });
    const buildId = backend.build.mock.calls[0][0];
    const deployId = web.deploy.mock.calls[0][0];
    expect(buildId).toMatch(/^[a-f0-9]{32}$/);
    expect(deployId).toMatch(/^[a-f0-9]{32}$/);
    expect(buildId).not.toBe(deployId);
  } finally {
    await act(async () => root.unmount());
    backend.buildError = backend.deployError = null;
    backend.canBuild = web.canDeploy = false;
    backend.build.mockClear();
    web.deploy.mockClear();
  }
});

it("shows independent build and deploy progress and read errors", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const { backend, web } = context.privateContext;
  backend.building = true;
  backend.loadingLatest = true;
  web.deploying = true;
  web.loadingDeployed = true;
  web.readError = { summary: "Read error", message: "Frontend read details" };
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    const build = container.querySelector<HTMLButtonElement>('[aria-label="Build backend"]')!;
    const deploy = container.querySelector<HTMLButtonElement>('[aria-label="Deploy frontend"]')!;
    expect(build.disabled).toBe(true);
    expect(build.getAttribute("aria-busy")).toBe("true");
    expect(build.closest("td")?.textContent).toContain("Building...checking...");
    expect(deploy.disabled).toBe(true);
    expect(deploy.getAttribute("aria-busy")).toBe("true");
    expect(deploy.closest("td")?.textContent).toContain("Deploying...checking...Read error");
  } finally {
    await act(async () => root.unmount());
    backend.building = backend.loadingLatest = false;
    web.deploying = web.loadingDeployed = false;
    web.readError = null;
  }
});

it("opens results when ready to switch sites or complete without overriding manual collapse", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const { backendAccess, baseCardContext } = context.privateContext;
  try {
    backendAccess.status = "warning";
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    expect(container.querySelector('[aria-controls="private-zeninstaller-v2-prerequisites"]')?.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector('[aria-controls="private-zeninstaller-v2-results"]')?.getAttribute("aria-expanded")).toBe("false");
    baseCardContext.stateMachine.currentState = "switch-site";
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    const results = container.querySelector('[aria-controls="private-zeninstaller-v2-results"]') as HTMLButtonElement;
    expect(results.getAttribute("aria-expanded")).toBe("true");
    await act(async () => results.click());
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    expect(results.getAttribute("aria-expanded")).toBe("false");
    baseCardContext.lifecycle = "complete";
    baseCardContext.stateMachine.currentState = "complete";
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    expect(results.getAttribute("aria-expanded")).toBe("true");
    await act(async () => results.click());
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    expect(results.getAttribute("aria-expanded")).toBe("false");
  } finally {
    await act(async () => root.unmount());
    backendAccess.status = "ready";
    baseCardContext.lifecycle = "ready";
    baseCardContext.stateMachine.currentState = "ready";
  }
});

it("opens results initially when the deployments already require switching sites", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  context.baseCardContext.stateMachine.currentState = "switch-site";
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    expect(container.querySelector('[aria-controls="private-zeninstaller-v2-results"]')?.getAttribute("aria-expanded")).toBe("true");
  } finally {
    await act(async () => root.unmount());
    context.baseCardContext.stateMachine.currentState = "ready";
  }
});

it("keeps other controls available if a frontend action fails to render", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { web } = context.privateContext;
  Object.defineProperty(web, "deployed", { configurable: true, get: () => { throw new Error("private diagnostic"); } });
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    expect(container.querySelector('[aria-label="Build backend"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="Deploy backend"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="Build frontend"]')).not.toBeNull();
    expect(container.textContent).toContain("Couldn't display frontend deploy action.");
    expect(container.textContent).not.toContain("private diagnostic");
  } finally {
    await act(async () => root.unmount());
    Object.defineProperty(web, "deployed", { configurable: true, writable: true, value: null });
    log.mockRestore();
  }
});

it("uses the configured frontend path for both the private link and OAuth instructions", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  window.history.replaceState(null, "", "/?account=org&env=test");
  try {
    for (const base of ["/core/", "/another/path/", "/"]) {
      context.privateContext.siteBaseUrl = `https://private.example${base}`;
      for (const showCurrent of [false, true]) {
        context.privateContext.web.showCurrent = showCurrent;
        await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
        const baseUrl = `https://private.example${base}`;
        expect([...container.querySelectorAll("code")].map((element) => element.textContent)).toContain(baseUrl);
        const siteLink = container.querySelector('a[aria-label^="ZenInstaller Private site"]');
        expect(siteLink?.getAttribute("href")).toBe(`${baseUrl}?account=org&env=test`);
        expect(siteLink?.querySelectorAll('[data-testid="OpenInNewIcon"]')).toHaveLength(1);
      }
    }
    context.privateContext.siteBaseUrl = "https://private.example/core/";
    window.history.replaceState(null, "", "/");
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    const instructions = container.querySelectorAll("ol > li");
    expect(instructions).toHaveLength(4);
    expect(instructions[0].querySelector('a[aria-label^="Create a GitHub OAuth app"]')?.getAttribute("href"))
      .toBe("https://github.com/settings/applications/new");
    expect(instructions[2].querySelector("code")?.textContent).toBe("https://private.example/core/");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } }); // jsdom has none.
    for (const [label, value] of [["OAuth app name", "ZenInstaller Private site"], ["private site URL", "https://private.example/core/"]]) {
      await act(async () => container.querySelector<HTMLButtonElement>(`button[aria-label="Copy ${label}"]`)!.click());
      expect(writeText).toHaveBeenLastCalledWith(value);
    }
    Reflect.deleteProperty(navigator, "clipboard");
    const heading = [...container.querySelectorAll("*")].find((element) => element.textContent === "Build settings");
    const field = container.querySelector("#variable-VITE_GITHUB_CLIENT_ID");
    expect(heading).toBeDefined();
    expect(field).not.toBeNull();
    expect(heading!.compareDocumentPosition(instructions[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(instructions[3].compareDocumentPosition(field!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector('a[aria-label^="ZenInstaller Private site"]')?.getAttribute("href"))
      .toBe("https://private.example/core/");
    context.privateContext.siteBaseUrl = undefined;
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    expect(container.textContent).toContain("Frontend deployment requires the site URL");
    expect(container.querySelector('button[aria-label="Copy private site URL"]')).toBeNull();
    expect(container.querySelector('a[aria-label^="ZenInstaller Private site"]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    context.privateContext.siteBaseUrl = "https://private.example/core/";
    context.privateContext.web.showCurrent = false;
  }
});

it("shows the current private-site message only for the matching site and application base", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  vi.stubEnv("BASE_URL", "/core/");
  window.history.replaceState(null, "", "/core/?account=org&env=test#details");
  try {
    for (const [siteBaseUrl, onPrivateSite] of [
      [`${window.location.origin}/core/`, true],
      [`${window.location.origin}/another/`, false],
      ["https://private.example/core/", false],
      [undefined, false],
    ] as const) {
      context.privateContext.siteBaseUrl = siteBaseUrl;
      context.privateContext.onPrivateSite = onPrivateSite;
      await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
      const results = container.querySelector("#private-zeninstaller-v2-results")!;
      expect(results.textContent?.includes("You are currently using your Private ZenInstaller")).toBe(onPrivateSite);
      expect(results.querySelector('a[aria-label^="ZenInstaller Private site"]') !== null).toBe(!!siteBaseUrl && !onPrivateSite);
      if (onPrivateSite) expect(results.textContent).not.toContain("You are now ready to switch");
      else if (siteBaseUrl) expect(results.textContent).toContain("You are now ready to switch");
      else expect(results.textContent).toContain("Waiting for the private site URL");
    }
  } finally {
    await act(async () => root.unmount());
    context.privateContext.siteBaseUrl = "https://private.example/core/";
    context.privateContext.onPrivateSite = false;
  }
});
