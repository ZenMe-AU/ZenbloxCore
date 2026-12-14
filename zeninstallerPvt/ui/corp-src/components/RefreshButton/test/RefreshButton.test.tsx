/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import RefreshButton from "../../RefreshButton";

it("keeps icon-only refresh accessible and reflects busy and result states", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const onClick = vi.fn();
  try {
    await act(async () => root.render(<RefreshButton iconOnly label="Refresh users" busy={false} result={null} onClick={onClick} />));
    const button = container.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toBe("Refresh users");
    expect(button.textContent).toBe("");
    await act(async () => button.click());
    expect(onClick).toHaveBeenCalledOnce();
    await act(async () => root.render(<RefreshButton iconOnly label="Refresh users" busy result={null} onClick={onClick} />));
    expect(button.disabled).toBe(true);
    await act(async () => root.render(<RefreshButton iconOnly label="Refresh users" busy={false} result="failed" onClick={onClick} />));
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-label")).toBe("Failed");
    expect(button.querySelector('[data-testid="ErrorOutlineIcon"]')).not.toBeNull();
  } finally {
    await act(async () => root.unmount());
  }
});

it("shows the refresh label by default while supporting a descriptive accessible name", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () => root.render(<RefreshButton ariaLabel="Refresh users" busy={false} result={null} onClick={vi.fn()} />));
    const button = container.querySelector("button")!;
    expect(button.textContent).toBe("Refresh");
    expect(button.getAttribute("aria-label")).toBe("Refresh users");
  } finally {
    await act(async () => root.unmount());
  }
});
