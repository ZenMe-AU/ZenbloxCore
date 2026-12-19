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
  const part = {
    status: "warning", summary: "", latest: null, deployed: null, loadingLatest: false, loadingDeployed: false,
    error: null, steps: [], canBuild: false, canDeploy: false, build: vi.fn(), deploy: vi.fn(),
  };
  return {
    context: {
      baseCardContext: {},
      privateContext: {
        backend: { ...part },
        web: { ...part, staleVariables: [] as string[], showCurrent: false },
        siteBaseUrl: "https://private.example/core/" as string | undefined,
        access: { status: "ready" },
        variables: { values: {}, target: null, api: null, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn() },
        githubRepository: { account: { id: 1, login: "org" }, repository: { name: "repo" }, environment: { name: "env" } },
      },
    },
  };
});

vi.mock("../usePrivateZeninstallerV2", () => ({ usePrivateZeninstallerV2: () => context }));
vi.mock("../../../components/baseCard", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("../../../components/AzureAccessCheck", () => ({ default: () => null }));
afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState(null, "", "/");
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
        expect(container.querySelector('a[aria-label^="Zeninstaller Private site"]')?.getAttribute("href"))
          .toBe(`${baseUrl}?account=org&env=test`);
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
    const heading = [...container.querySelectorAll("*")].find((element) => element.textContent === "Build settings");
    const field = container.querySelector("#variable-VITE_GITHUB_CLIENT_ID");
    expect(heading).toBeDefined();
    expect(field).not.toBeNull();
    expect(heading!.compareDocumentPosition(instructions[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(instructions[3].compareDocumentPosition(field!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector('a[aria-label^="Zeninstaller Private site"]')?.getAttribute("href"))
      .toBe("https://private.example/core/");
    context.privateContext.siteBaseUrl = undefined;
    await act(async () => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={null!} /></ThemeProvider>));
    expect(container.textContent).toContain("Frontend deployment requires the site URL");
    expect(container.querySelector('a[aria-label^="Zeninstaller Private site"]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    context.privateContext.siteBaseUrl = "https://private.example/core/";
    context.privateContext.web.showCurrent = false;
  }
});
