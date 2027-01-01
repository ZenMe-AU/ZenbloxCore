/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  initialize: vi.fn(),
  load: vi.fn(),
}));
vi.mock("@microsoft/applicationinsights-web", () => ({
  ApplicationInsights: class {
    addTelemetryInitializer = mocks.initialize;
    loadAppInsights = mocks.load;
    config = { endpointUrl: "https://example.in.applicationinsights.azure.com/v2/track", instrumentationKey: "00000000-0000-0000-0000-000000000000" };
  },
}));
vi.unmock("../applicationInsights");
vi.mock("@microsoft/applicationinsights-react-js", () => ({ ReactPlugin: class {} }));
vi.mock("@microsoft/applicationinsights-clickanalytics-js", () => ({
  ClickAnalyticsPlugin: class { identifier = "click"; },
}));

const VALID = "InstrumentationKey=00000000-0000-0000-0000-000000000000;IngestionEndpoint=https://example.in.applicationinsights.azure.com/";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
  vi.clearAllMocks();
});

it("does not print telemetry envelopes by default but still enriches them", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const { initMonitor } = await import("../applicationInsights");
  expect(initMonitor({ page: "corp", connectionString: VALID })).toBe(true);
  const envelope = { tags: {}, baseData: { properties: {} } };
  mocks.initialize.mock.calls[0][0](envelope);
  expect(envelope.tags).toMatchObject({ "ai.cloud.role": "ZenInstallerFrontend", "ai.cloud.roleInstance": "corp" });
  expect(envelope.baseData.properties).toEqual({ appPage: "corp" });
  expect(mocks.load).toHaveBeenCalledOnce();
  expect(log).not.toHaveBeenCalled();
});

it("can explicitly enable telemetry envelope logging", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  const { initMonitor } = await import("../applicationInsights");
  expect(initMonitor({ page: "corp", connectionString: VALID, debug: true })).toBe(true);
  const envelope = { tags: {}, baseData: { properties: {} } };
  mocks.initialize.mock.calls[0][0](envelope);
  expect(log).toHaveBeenCalledWith("[monitor]", envelope);
});

it.each([
  "test",
  "InstrumentationKey=mock",
  "InstrumentationKey=00000000-0000-0000-0000-000000000000;IngestionEndpoint=not-a-url",
])("disables telemetry for the malformed connection string %s", async (connectionString) => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { initMonitor, getAppInsights, isMonitorConfigured } = await import("../applicationInsights");
  expect(initMonitor({ page: "corp", connectionString })).toBe(false);
  expect(getAppInsights()).toBeNull();
  expect(isMonitorConfigured()).toBe(false);
  expect(mocks.load).not.toHaveBeenCalled();
});

it("reports missing configuration without initialising the SDK", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { isMonitorConfigured, getAppInsights } = await import("../applicationInsights");
  expect(isMonitorConfigured()).toBe(false);
  expect(getAppInsights()).toBeNull();
  expect(mocks.load).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith("[monitor] Application Insights connection string is missing.");
});

it("logs the caught SDK initialisation error", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const error = new Error("SDK initialisation failed");
  mocks.load.mockImplementationOnce(() => { throw error; });
  const { initMonitor, isMonitorConfigured } = await import("../applicationInsights");
  expect(initMonitor({ page: "corp", connectionString: VALID })).toBe(false);
  expect(isMonitorConfigured()).toBe(true);
  expect(log).toHaveBeenCalledWith("[monitor] Application Insights SDK initialisation failed:", error);
});

it("waits for the startup event to be accepted by the ingestion endpoint", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const fetch = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ itemsReceived: 1, itemsAccepted: 1 }) });
  vi.stubGlobal("fetch", fetch);
  const { initMonitor, verifyTelemetryConnectivity, isMonitorConfigured } = await import("../applicationInsights");
  initMonitor({ page: "corp", connectionString: VALID });
  await Promise.all([verifyTelemetryConnectivity(), verifyTelemetryConnectivity()]);
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch.mock.calls[0][0]).toBe("https://example.in.applicationinsights.azure.com/v2/track");
  expect(JSON.parse(fetch.mock.calls[0][1].body).data.baseData.name).toBe("applicationStartup");
  expect(isMonitorConfigured()).toBe(true);
});

it.each([
  ["seconds", "2"],
  ["HTTP date", "Thu, 01 Jan 2026 00:00:02 GMT"],
])("retries a transient response after Retry-After in %s, using the same startup event", async (_format, retryAfter) => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503, headers: { "Retry-After": retryAfter } }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ itemsReceived: 1, itemsAccepted: 1 }), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  const { initMonitor, verifyTelemetryConnectivity } = await import("../applicationInsights");
  initMonitor({ page: "corp", connectionString: VALID });
  const first = verifyTelemetryConnectivity();
  const second = verifyTelemetryConnectivity();
  await vi.advanceTimersByTimeAsync(1999);
  expect(fetch).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(1);
  await expect(Promise.all([first, second])).resolves.toEqual([undefined, undefined]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0][1].body).toBe(fetch.mock.calls[1][1].body);
  expect(warn).toHaveBeenCalledWith("[monitor] Telemetry ingestion returned HTTP 503; retrying in 2000ms.");
});

it("does not retry before a Retry-After beyond the startup deadline", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "60" } }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ itemsReceived: 1, itemsAccepted: 1 }), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  const { initMonitor, verifyTelemetryConnectivity } = await import("../applicationInsights");
  initMonitor({ page: "corp", connectionString: VALID });
  await expect(verifyTelemetryConnectivity()).rejects.toMatchObject({
    cause: expect.objectContaining({ message: expect.stringContaining("retry exceeds the startup timeout") }),
  });
  expect(fetch).toHaveBeenCalledOnce();
  await expect(verifyTelemetryConnectivity()).rejects.toMatchObject({
    cause: expect.objectContaining({ message: "Telemetry ingestion requested a retry after 60 seconds." }),
  });
  expect(fetch).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(60000);
  await expect(verifyTelemetryConnectivity()).resolves.toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("stops after three rejected transient responses", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
  vi.stubGlobal("fetch", fetch);
  const { initMonitor, verifyTelemetryConnectivity } = await import("../applicationInsights");
  initMonitor({ page: "corp", connectionString: VALID });
  const result = expect(verifyTelemetryConnectivity()).rejects.toThrow("Monitoring startup check failed.");
  await vi.advanceTimersByTimeAsync(3000);
  await result;
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("allows a later check after a failed request without retrying an ambiguous network failure", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const fetch = vi.fn().mockRejectedValueOnce(new TypeError("Network request failed"))
    .mockResolvedValueOnce(new Response(JSON.stringify({ itemsReceived: 1, itemsAccepted: 1 }), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  const { initMonitor, verifyTelemetryConnectivity } = await import("../applicationInsights");
  initMonitor({ page: "corp", connectionString: VALID });
  await expect(verifyTelemetryConnectivity()).rejects.toThrow("Monitoring startup check failed.");
  expect(fetch).toHaveBeenCalledOnce();
  await expect(verifyTelemetryConnectivity()).resolves.toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("fails startup when monitoring is not initialised", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const { verifyTelemetryConnectivity } = await import("../applicationInsights");
  await expect(verifyTelemetryConnectivity()).rejects.toThrow("Application Insights is not initialised.");
  expect(fetch).not.toHaveBeenCalled();
});

it("preserves the original error from a failed ingestion request", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const cause = new TypeError("Network request failed");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(cause));
  const { initMonitor, verifyTelemetryConnectivity } = await import("../applicationInsights");
  initMonitor({ page: "corp", connectionString: VALID });
  await expect(verifyTelemetryConnectivity()).rejects.toMatchObject({
    message: "Monitoring startup check failed.",
    cause: expect.objectContaining({ message: "Telemetry ingestion request failed.", cause }),
  });
});

it.each([
  { status: 206, body: { itemsReceived: 1, itemsAccepted: 0 } },
  { status: 200, body: { itemsReceived: 1, itemsAccepted: 0 } },
])("rejects an unaccepted startup event", async ({ status, body }) => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status, json: async () => body }));
  const { initMonitor, verifyTelemetryConnectivity } = await import("../applicationInsights");
  initMonitor({ page: "corp", connectionString: VALID });
  await expect(verifyTelemetryConnectivity()).rejects.toThrow("Monitoring startup check failed.");
});

it("times out and aborts a startup request", async () => {
  vi.stubEnv("VITE_APPINSIGHTS_CONNECTION_STRING", "");
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  const fetch = vi.fn().mockReturnValue(new Promise(() => {}));
  vi.stubGlobal("fetch", fetch);
  const { initMonitor, verifyTelemetryConnectivity } = await import("../applicationInsights");
  initMonitor({ page: "corp", connectionString: VALID });
  const result = expect(verifyTelemetryConnectivity()).rejects.toThrow("Monitoring startup check failed.");
  await vi.advanceTimersByTimeAsync(10000);
  await result;
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  fetch.mockResolvedValueOnce(new Response(JSON.stringify({ itemsReceived: 1, itemsAccepted: 1 }), { status: 200 }));
  await expect(verifyTelemetryConnectivity()).resolves.toBeUndefined();
});
