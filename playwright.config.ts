/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

/// <reference types="node" />

import { defineConfig, devices } from "@playwright/test";
import * as dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.NODE_ENV = process.env.NODE_ENV || "dev";
// Enable Playwright API logs for normal and coverage runs, preserving other namespaces.
process.env.DEBUG = [process.env.DEBUG, "pw:api"].filter(Boolean).join(",");
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({
  path: [
    path.resolve(currentDirectory, ".env"),
    path.resolve(currentDirectory, "zeninstallerPvt/ui/.env"),
    path.resolve(currentDirectory, "zeninstallerPvt/ui/pwtests/.env"),
  ],
});
const baseURL = process.env.BASE_URL || "http://localhost:5174/core/";
const serverPort = new URL(baseURL).port || "5174";

export default defineConfig({
  testDir: currentDirectory,
  testIgnore: ["**/pwtests/corp-src/archive/**", "**/corp-src/archive/**"],
  outputDir: path.resolve(currentDirectory, "pwtest-results"),
  updateSnapshots: process.env.CI ? "none" : "missing",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  //globalSetup: "./zeninstallerPvt/ui/pwtests/coverage/global-setup.mjs",
  reporter: [
    ["line"], // Prints a line-by-line output of test steps in the terminal.
    [
      "monocart-reporter",
      {
        name: "Playwright Report",
        outputFile: "./pwtest-results/report.html",
        coverage: {
          outputDir: "./pwtest-results/coverage",
          reports: [
            ["v8"], // Generates a V8 coverage-data.js
            ["v8-json"], // Generates a V8 coverage-report.json
            ["console-summary"], // Prints a summary in your terminal
          ],
        },
      },
    ],
  ],

  timeout: 60_000,
  expect: {
    timeout: 10_000,

    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      scale: "css",
      maxDiffPixelRatio: 0.02,
      pathTemplate: "{testDir}/{arg}{ext}",
    },
  },

  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    testIdAttribute: "data-id",
  },

  projects: [
    {
      name: "Playwright Project",
      testMatch: "**/pwtests/**/*.{spec,setup}.{ts,mts}",
      fullyParallel: true,
      workers: 2,
      retries: 1,
      use: {
        ...devices["Desktop Chrome"],
      },
    },
    ...(process.env.UX_BROWSERS === "1" ? (["firefox", "webkit"] as const).map((browserName) => ({
      name: `ux-${browserName}`,
      testMatch: "**/zeninstallerPvt/ui/pwtests/corp-src/mock-tests/CardAccessibility.spec.mts",
      grep: /@ux-smoke/,
      retries: 0,
      workers: 2,
      use: { browserName, viewport: { width: 1280, height: 900 } },
    })) : []),
  ],

  /**
   * Start the server automatically
   */
  webServer: {
    command: `pnpm run dev --port ${serverPort}`,
    url: baseURL,
    cwd: path.resolve(currentDirectory, "zeninstallerPvt/ui"),
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
