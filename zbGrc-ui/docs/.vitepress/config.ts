/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { defineConfig } from "vitepress";

export default defineConfig({
  title: "zb GRC",
  description: "Governance, risk and compliance workspace",
  base: "/",
  outDir: "../dist",
  themeConfig: {
    search: { provider: "local" },
    outline: { level: [2, 3] },
  },
});
