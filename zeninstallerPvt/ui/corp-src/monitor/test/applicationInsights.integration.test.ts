/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";

vi.unmock("../applicationInsights");

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("uses the SDK-resolved ingestion endpoint and key for the startup test", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const fetch = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ itemsReceived: 1, itemsAccepted: 1 }) });
  vi.stubGlobal("fetch", fetch);
  const windowEvents = vi.spyOn(window, "addEventListener");
  const documentEvents = vi.spyOn(document, "addEventListener");
  const { initMonitor, verifyTelemetryConnectivity, getAppInsights } = await import("../applicationInsights");
  expect(initMonitor({
    page: "corp",
    connectionString: "InstrumentationKey=00000000-0000-0000-0000-000000000000;IngestionEndpoint=https://example.in.applicationinsights.azure.com/",
  })).toBe(true);

  try {
    await verifyTelemetryConnectivity();
    const request = fetch.mock.calls.find(([url]) => url === "https://example.in.applicationinsights.azure.com/v2/track");
    if (!request) throw new Error("The ingestion startup request was not sent.");
    expect(JSON.parse(request[1].body).iKey).toBe("00000000-0000-0000-0000-000000000000");
    const registeredEvents = [...windowEvents.mock.calls, ...documentEvents.mock.calls].map(([event]) => event);
    expect(registeredEvents).not.toContain("unload");
    expect(registeredEvents).toContain("pagehide");
    expect(registeredEvents).toContain("visibilitychange");
  } finally {
    getAppInsights()?.unload(false);
  }
});
