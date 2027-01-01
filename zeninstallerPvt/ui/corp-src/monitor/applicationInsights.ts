/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ApplicationInsights } from "@microsoft/applicationinsights-web";
import { ReactPlugin } from "@microsoft/applicationinsights-react-js";
import { ClickAnalyticsPlugin } from "@microsoft/applicationinsights-clickanalytics-js";

export const reactPlugin = new ReactPlugin();
let appInsights: ApplicationInsights | null = null;
let monitorConfigured = false;
let debugEnabled = false;
let startupCheck: Promise<void> | undefined;
let retryNotBefore = 0;

export interface MonitorOptions {
  page: string; // Page identity attached to every telemetry item (ai.cloud.roleInstance + appPage property)
  connectionString?: string; // Overrides the env-derived connection string. Defaults to import.meta.env.VITE_APPINSIGHTS_CONNECTION_STRING
  role?: string; //  Application Map node name (ai.cloud.role). Defaults to "ZenInstallerFrontend"
  debug?: boolean; // Opt in to logging telemetry envelopes to the console.
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STARTUP_TIMEOUT_MS = 10000;
const RETRY_DELAYS_MS = [1000, 2000];

class MonitoringStartupError extends Error {}

function retryAfterMs(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new MonitoringStartupError("Telemetry startup check timed out."));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, delay);
    function abort() {
      clearTimeout(timer);
      reject(new MonitoringStartupError("Telemetry startup check timed out."));
    }
    signal.addEventListener("abort", abort, { once: true });
  });
}

// Same rules as the Playwright environment smoke test: a GUID key, and every endpoint an HTTP(S) URL.
function isValidConnectionString(connectionString: string): boolean {
  const settings = connectionString.split(";").filter(Boolean).map((setting) => {
    const separator = setting.indexOf("=");
    return separator < 0 ? ["", ""] : [setting.slice(0, separator).trim().toLowerCase(), setting.slice(separator + 1).trim()];
  });
  const key = settings.find(([name]) => name === "instrumentationkey")?.[1] ?? "";
  return GUID.test(key) && settings.every(([name, value]) => !name.endsWith("endpoint") || (/^https?:\/\//.test(value) && URL.canParse(value)));
}

export function initMonitor({ page, connectionString, role = "ZenInstallerFrontend", debug }: MonitorOptions): boolean {
  if (debug !== undefined) debugEnabled = debug;
  if (appInsights) return true;
  const conn = connectionString || import.meta.env.VITE_APPINSIGHTS_CONNECTION_STRING || "";
  if (!conn) {
    console.error("[monitor] Application Insights connection string is missing.");
    return false;
  }
  if (!isValidConnectionString(conn)) {
    console.error("[monitor] Application Insights connection string needs a GUID InstrumentationKey and HTTP(S) endpoints — telemetry disabled");
    return false;
  }
  monitorConfigured = true;
  try {
    const clickPluginInstance = new ClickAnalyticsPlugin();
    const clickPluginConfig = { autoCapture: true };
    const instance = new ApplicationInsights({
      config: {
        connectionString: conn,
        enableAutoRouteTracking: true,
        disablePageUnloadEvents: ["unload"],
        samplingPercentage: 100,
        extensions: [reactPlugin, clickPluginInstance],
        extensionConfig: {
          [clickPluginInstance.identifier]: clickPluginConfig,
        },
      },
    });
    instance.addTelemetryInitializer((envelope) => {
      envelope.tags = envelope.tags || {};
      envelope.tags["ai.cloud.role"] = role;
      envelope.tags["ai.cloud.roleInstance"] = page;
      if (envelope.baseData) {
        envelope.baseData.properties = { ...envelope.baseData.properties, appPage: page };
      }
      if (debugEnabled) console.log("[monitor]", envelope);
    });
    instance.loadAppInsights();
    appInsights = instance;
    if (debugEnabled) console.info(`[monitor] initialized — page="${page}" role="${role}"`);
    return true;
  } catch (error) {
    console.error("[monitor] Application Insights SDK initialisation failed:", error);
    return false;
  }
}

export function verifyTelemetryConnectivity(): Promise<void> {
  if (startupCheck) return startupCheck;
  const check = (async () => {
    const instance = getAppInsights();
    if (!instance) throw new MonitoringStartupError("Application Insights is not initialised.");

    const controller = new AbortController();
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new MonitoringStartupError("Telemetry startup check timed out."));
      }, STARTUP_TIMEOUT_MS);
    });
    try {
      await Promise.race([timeout, (async () => {
        const cooldown = retryNotBefore - Date.now();
        if (cooldown > 0) {
          if (Date.now() + cooldown >= deadline) {
            throw new MonitoringStartupError(`Telemetry ingestion requested a retry after ${Math.ceil(cooldown / 1000)} seconds.`);
          }
          await waitForRetry(cooldown, controller.signal);
        }
        const [endpoint, key] = await Promise.all([instance.config.endpointUrl, instance.config.instrumentationKey]);
        if (typeof endpoint !== "string" || typeof key !== "string" || !endpoint || !GUID.test(key)) {
          throw new MonitoringStartupError("Telemetry ingestion configuration is unavailable.");
        }
        const body = JSON.stringify({
          name: "Microsoft.ApplicationInsights.Event",
          time: new Date().toISOString(),
          iKey: key,
          data: { baseType: "EventData", baseData: { ver: 2, name: "applicationStartup" } },
        });
        let response: Response | undefined;
        for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
          try {
            response = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body,
              signal: controller.signal,
            });
          } catch (error) {
            throw new MonitoringStartupError("Telemetry ingestion request failed.", { cause: error });
          }
          if (response.status === 200) break;
          if (![429, 500, 503].includes(response.status)) {
            throw new MonitoringStartupError(`Telemetry ingestion returned HTTP ${response.status}.`);
          }
          const serverDelay = retryAfterMs(response.headers.get("Retry-After"));
          if (serverDelay !== undefined) retryNotBefore = Math.max(retryNotBefore, Date.now() + serverDelay);
          if (attempt === RETRY_DELAYS_MS.length) {
            throw new MonitoringStartupError(`Telemetry ingestion returned HTTP ${response.status}.`);
          }
          const delay = Math.max(RETRY_DELAYS_MS[attempt], serverDelay ?? 0);
          if (Date.now() + delay >= deadline) {
            throw new MonitoringStartupError(`Telemetry ingestion returned HTTP ${response.status}; retry exceeds the startup timeout.`);
          }
          console.warn(`[monitor] Telemetry ingestion returned HTTP ${response.status}; retrying in ${delay}ms.`);
          await waitForRetry(delay, controller.signal);
        }
        if (!response) throw new MonitoringStartupError("Telemetry ingestion returned no response.");
        let result: unknown;
        try {
          result = await response.json();
        } catch (error) {
          throw new MonitoringStartupError("Telemetry ingestion returned an invalid response.", { cause: error });
        }
        if (!result || typeof result !== "object" || !("itemsReceived" in result) || !("itemsAccepted" in result)
          || result.itemsReceived !== 1 || result.itemsAccepted !== 1) {
          throw new MonitoringStartupError("Telemetry startup event was not accepted.");
        }
      })()]);
    } catch (error) {
      throw new MonitoringStartupError("Monitoring startup check failed.", { cause: error });
    } finally {
      clearTimeout(timer);
    }
  })();
  startupCheck = check.catch((error: unknown) => {
    startupCheck = undefined;
    throw error;
  });
  return startupCheck;
}

export function getAppInsights(): ApplicationInsights | null {
  return appInsights;
}

export function isMonitorConfigured(): boolean {
  return monitorConfigured;
}

export function isDebugEnabled(): boolean {
  return debugEnabled;
}

initMonitor({ page: "corp" });
