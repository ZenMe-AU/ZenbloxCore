/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { defineConfig, defineProject } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";

export default defineConfig({
  test: {
    projects: [
      defineProject({
        esbuild: { jsx: "automatic" },
        optimizeDeps: {
          include: ["react", "react-dom", "react-dom/client", "react/jsx-dev-runtime"],
        },
        test: {
          name: "unit",
          include: [
            "*-src/test/**/*.test.{ts,tsx,js,jsx}",
            "*-src/cards/*/test/**/*.test.{ts,tsx,js,jsx}",
            "*-src/{api,auth,components,hooks,integration,logic,monitor,page}/**/test/**/*.test.{ts,tsx,js,jsx}",
          ],
          exclude: ["**/*.browser.test.{ts,tsx,js,jsx}"],
          environment: "jsdom",
          setupFiles: ["./vitest.setup.js", "./vitest.monitor.setup.ts"],
          globals: true,
        },
      }),
      defineProject({
        esbuild: { jsx: "automatic" },
        optimizeDeps: {
          include: ["react", "react-dom", "react-dom/client", "react/jsx-dev-runtime"],
        },
        test: {
          name: "web",
          include: ["*-src/test/**/*.browser.test.{ts,tsx,js,jsx}", "*-src/cards/*/test/**/*.browser.test.{ts,tsx,js,jsx}", "*-src/components/**/test/**/*.browser.test.{ts,tsx,js,jsx}"],
          setupFiles: ["./vitest.monitor.setup.ts"],
          browser: {
            enabled: true,
            ui: false,
            provider: playwright({
              launchOptions: { args: ["--window-size=1280,900"] },
            }),
            instances: [{ browser: "chromium" }],
          },
          globals: true,
        },
      }),
      defineProject({
        test: {
          name: "functions",
          include: ["backend/src/**/*.{test}.{ts,tsx,js,jsx}"],
          environment: "node",
          globals: true,
        },
      }),
    ],
    passWithNoTests: true,
  },
});
