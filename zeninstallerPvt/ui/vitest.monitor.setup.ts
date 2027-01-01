/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { vi } from "vitest";

// Tests have monitoring configured unless they say otherwise.
vi.mock("./corp-src/monitor/applicationInsights", async (importOriginal) => ({
  ...await importOriginal<typeof import("./corp-src/monitor/applicationInsights")>(),
  getAppInsights: vi.fn(() => ({})),
  isMonitorConfigured: vi.fn(() => true),
  verifyTelemetryConnectivity: vi.fn(async () => {}),
}));
