/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { ThemeProvider } from "@mui/material";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { createAppContext, SensitiveToken } from "../../../appContext";
import theme from "../../../theme";
import ProtoCard from "../ProtoCard";

it.each([1280, 390])("stacks local JSON contexts beside appContext with collapsible nodes at %spx", async (width) => {
  await page.viewport(width, 900);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const store = createAppContext();
  store.update("github_login_v2", {
    title: "GitHub login",
    currentBaseCardStatus: "complete",
    currentStatus: "signed-in",
    githubAccount: null,
    githubToken: new SensitiveToken("test-secret-must-stay-hidden"),
    githubMode: "direct",
  });
  try {
    flushSync(() => root.render(<ThemeProvider theme={theme}><ProtoCard appCtx={store} /></ThemeProvider>));
    flushSync(() => container.querySelector<HTMLButtonElement>("#card-title-proto_card button")!.click());
    await expect.poll(() => container.querySelector<HTMLButtonElement>('[aria-controls="proto-card-results"]'), { timeout: 5000 }).not.toBeNull();
    flushSync(() => container.querySelector("#card-title-proto_card")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 30, clientY: 40 })));
    flushSync(() => document.body.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!.click());
    const columns = [...container.querySelectorAll<HTMLElement>('#proto_card-info-contexts [role="region"]')];
    expect(columns.map((column) => column.getAttribute("aria-label"))).toEqual([
      "privateContext JSON", "baseCardContext JSON", "appContext JSON",
    ]);
    expect(columns[0].textContent?.replace(/\s/g, "")).toContain("{}");
    expect(columns[0].textContent).not.toContain("dispatch");
    expect(columns[1].textContent).toContain('"cardId"');
    expect(columns[1].textContent).toContain('"proto_card"');
    expect(columns[2].textContent).toContain('"cards"');
    const bounds = columns.map((column) => column.getBoundingClientRect());
    expect(bounds[0].width).toBeGreaterThan(0);
    expect(bounds[1].left).toBe(bounds[0].left);
    expect(bounds[1].top).toBeGreaterThanOrEqual(bounds[0].bottom);
    expect(Math.abs(bounds[2].top - bounds[0].top)).toBeLessThan(1);
    expect(bounds[2].left).toBeGreaterThanOrEqual(bounds[0].right);
    expect(Math.abs(bounds[2].width - bounds[0].width)).toBeLessThan(1);
    const scroller = columns[0].parentElement!.parentElement!.parentElement!;
    expect(getComputedStyle(scroller).overflowX).toBe("auto");
    if (width === 390) expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    for (const label of ["Action", "Commit"]) {
      const button = [...container.querySelectorAll<HTMLButtonElement>('[aria-label="Actions"] button')]
        .find((button) => button.textContent === label)!;
      flushSync(() => button.click());
    }
    expect(container.querySelector('[aria-controls="proto-card-results"]')?.getAttribute("aria-expanded")).toBe("true");
    expect(columns[1].textContent).toContain('"commit"');
    const rootToggle = columns[1].querySelector<HTMLElement>('[aria-label="Toggle JSON node"]')!;
    flushSync(() => rootToggle.click());
    expect(columns[1].textContent).not.toContain('"cardId"');
    flushSync(() => rootToggle.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(columns[1].textContent).toContain('"cardId"');
    expect(columns[2].textContent).not.toContain("[REDACTED]");
    for (const key of ["cards", "github_login_v2"]) {
      const keyNode = [...columns[2].querySelectorAll("span")].find((span) => span.textContent === key)!;
      expect(keyNode).toBeDefined();
      flushSync(() => keyNode.parentElement!.parentElement!.click());
    }
    await expect.poll(() => columns[2].textContent).toContain("[REDACTED]");
    expect(container.textContent).not.toContain("test-secret-must-stay-hidden");
  } finally {
    flushSync(() => root.unmount());
    container.remove();
    await page.viewport(1280, 720);
  }
});
