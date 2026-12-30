/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { createAppContext } from "../../../appContext";
import theme from "../../../theme";
import PrivateZeninstallerV2 from "../PrivateZeninstallerV2";

const { context } = vi.hoisted(() => {
  const baseCardContext = {
    cardId: "private_zeninstaller_v2", title: "Private Zeninstaller", lifecycle: "ready",
    prerequisiteIds: [], unmetCardPrerequisites: [], summary: "Ready",
  };
  const part = {
    latest: null, deployed: null, loadingLatest: false, loadingDeployed: false, steps: [],
    buildError: null, deployError: null, readError: null, failedBuildRunId: null,
    canBuild: true, canDeploy: true, build: vi.fn(), deploy: vi.fn(),
  };
  return { context: {
    baseCardContext,
    privateContext: {
      baseCardContext, appContext: null, backend: { ...part }, web: { ...part, staleVariables: [] },
      backendAccess: { status: "ready", missingConsent: [] }, webAccess: { status: "ready", missingConsent: [] },
      siteBaseUrl: "https://private.example/core/",
      onPrivateSite: false,
      variables: { values: {}, target: null, api: null, loading: false, refreshing: false, error: false, onRefresh: vi.fn(), onConfirmed: vi.fn() },
      githubRepository: { account: { id: 1, login: "org" }, repository: { name: "repo" }, environment: { name: "env" } },
    },
  } };
});

vi.mock("../usePrivateZeninstallerV2", () => ({ usePrivateZeninstallerV2: () => context }));

it.each([1280, 390])("renders both parts and their independent controls at %spx", async (width) => {
  await page.viewport(width, 900);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const store = createAppContext();
  Object.assign(context.privateContext, { appContext: store.getSnapshot() });
  try {
    flushSync(() => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={store} /></ThemeProvider>));
    flushSync(() => container.querySelector<HTMLButtonElement>("#card-title-private_zeninstaller_v2 button")!.click());
    flushSync(() => container.querySelector<HTMLButtonElement>('button[aria-controls="private-zeninstaller-v2-results"]')!.click());
    const heading = container.querySelector<HTMLElement>("#private-zeninstaller-v2-results .MuiTypography-sectionLabel")!;
    expect(heading.textContent).toBe("You are now ready to switch to your own private ZenInstaller website.");
    expect(getComputedStyle(heading).fontWeight).toBe("700");
    const siteLink = container.querySelector<HTMLAnchorElement>('a[aria-label="ZenInstaller Private site (opens in new tab)"]')!;
    const icons = siteLink.querySelectorAll<SVGElement>('[data-testid="OpenInNewIcon"]');
    expect(siteLink.target).toBe("_blank");
    expect(siteLink.rel).toBe("noopener noreferrer");
    expect(icons).toHaveLength(1);
    expect(icons[0].getAttribute("aria-hidden")).toBe("true");
    expect(icons[0].getBoundingClientRect().width).toBeGreaterThan(0);
    const table = container.querySelector<HTMLTableElement>('table[aria-label="Build and deployment"]')!;
    expect(table).not.toBeNull();
    expect([...table.querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual(["", "Frontend", "Backend"]);
    expect([...table.querySelectorAll("tbody th")].map((cell) => cell.textContent)).toEqual(["Build", "Deploy"]);
    for (const label of ["Build backend", "Deploy backend", "Build frontend", "Deploy frontend"]) {
      const button = container.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`);
      expect(button).not.toBeNull();
      expect(button!.getBoundingClientRect().width).toBeGreaterThan(0);
    }
    for (const name of ["frontend", "backend"]) {
      const build = table.querySelector<HTMLButtonElement>(`[aria-label="Build ${name}"]`)!;
      const deploy = table.querySelector<HTMLButtonElement>(`[aria-label="Deploy ${name}"]`)!;
      expect(build.getBoundingClientRect().top).toBeLessThan(deploy.getBoundingClientRect().top);
    }
    expect(container.getBoundingClientRect().right).toBeLessThanOrEqual(width);
    expect(getComputedStyle(table.parentElement!).overflowX).toBe("auto");
    context.privateContext.siteBaseUrl = new URL(import.meta.env.BASE_URL, window.location.origin).href;
    context.privateContext.onPrivateSite = true;
    flushSync(() => root.render(<ThemeProvider theme={theme}><PrivateZeninstallerV2 appCtx={store} /></ThemeProvider>));
    const results = container.querySelector("#private-zeninstaller-v2-results")!;
    expect(results.textContent).toContain("You are currently using your Private ZenInstaller");
    expect(results.querySelector('a[aria-label^="ZenInstaller Private site"]')).toBeNull();
  } finally {
    flushSync(() => root.unmount());
    context.privateContext.siteBaseUrl = "https://private.example/core/";
    context.privateContext.onPrivateSite = false;
    container.remove();
    await page.viewport(1280, 720);
  }
});
