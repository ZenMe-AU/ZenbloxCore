/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { expect, it } from "vitest";
import Header from "../Header";
import theme from "../../../../theme";

it("shows the decorative Zenblox logo beside the page title", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><Header /></ThemeProvider>));
    const logo = container.querySelector("header img");
    expect(logo?.getAttribute("src")).toBe(`${import.meta.env.BASE_URL}Zenblox-logo.png`);
    expect(logo?.getAttribute("alt")).toBe("");
    expect(logo?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector("h1")?.textContent).toBe(document.title);
  } finally {
    await act(async () => root.unmount());
  }
});
