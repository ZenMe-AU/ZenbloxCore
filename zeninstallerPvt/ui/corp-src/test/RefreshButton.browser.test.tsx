/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Button, ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import RefreshButton from "../components/RefreshButton";
import theme from "../theme";

it.each(["light", "dark"] as const)("uses the outlined secondary-action styling in %s mode", async (mode) => {
  await page.viewport(390, 720);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const storageKey = `refresh-button-test-${mode}`;
  localStorage.removeItem(storageKey);
  try {
    flushSync(() => root.render(
      <ThemeProvider theme={theme} defaultMode={mode} modeStorageKey={storageKey}>
        <RefreshButton busy={false} result={null} onClick={vi.fn()} />
        <RefreshButton iconOnly label="Refresh users" busy={false} result={null} onClick={vi.fn()} />
        <Button variant="outlined">Reference</Button>
        <RefreshButton busy={false} result="done" onClick={vi.fn()} />
        <Button variant="outlined" color="success">Success</Button>
        <RefreshButton busy={false} result="failed" onClick={vi.fn()} />
        <Button variant="outlined" color="error">Error</Button>
        <RefreshButton busy result={null} onClick={vi.fn()} />
        <Button variant="outlined" disabled>Disabled</Button>
      </ThemeProvider>
    ));
    await expect.poll(() => document.documentElement.getAttribute("data-mui-color-scheme")).toBe(mode);
    const buttons = container.querySelectorAll("button");
    const matchesReference = (actual: HTMLButtonElement, reference: HTMLButtonElement) => {
      const style = getComputedStyle(actual);
      const expected = getComputedStyle(reference);
      for (const property of ["color", "backgroundColor", "borderColor", "borderStyle", "borderWidth", "borderRadius", "fontSize", "fontWeight", "padding", "minHeight"] as const) {
        expect(style[property], property).toBe(expected[property]);
      }
    };
    matchesReference(buttons[0], buttons[2]);
    matchesReference(buttons[1], buttons[2]);
    matchesReference(buttons[3], buttons[4]);
    matchesReference(buttons[5], buttons[6]);
    matchesReference(buttons[7], buttons[8]);
    expect(buttons[0].textContent).toBe("Refresh");
    expect(buttons[1].textContent).toBe("");
    expect(buttons[1].getAttribute("aria-label")).toBe("Refresh users");
    expect(getComputedStyle(buttons[0].querySelector("svg")!).strokeWidth).toBe("0.7px");
  } finally {
    flushSync(() => root.unmount());
    container.remove();
    localStorage.removeItem(storageKey);
    await page.viewport(1280, 720);
  }
});
