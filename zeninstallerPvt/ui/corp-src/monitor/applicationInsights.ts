/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { ApplicationInsights } from "@microsoft/applicationinsights-web";
import { ReactPlugin } from "@microsoft/applicationinsights-react-js";
import { ClickAnalyticsPlugin } from "@microsoft/applicationinsights-clickanalytics-js";

export const reactPlugin = new ReactPlugin();
let appInsights: ApplicationInsights | null = null;
let debugEnabled = false;
let startupCheck: Promise<void> | undefined;

export interface MonitorOptions {
  page: string; // Page identity attached to every telemetry item (ai.cloud.roleInstance + appPage property)
  connectionString?: string; // Overrides the env-derived connection string. Defaults to import.meta.env.VITE_APPINSIGHTS_CONNECTION_STRING
  role?: string; //  Application Map node name (ai.cloud.role). Defaults to "ZenInstallerFrontend"
  debug?: boolean; // Opt in to logging telemetry envelopes to the console.
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class MonitoringStartupError extends Error {}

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
  try {
    const clickPluginInstance = new ClickAnalyticsPlugin();
    const clickPluginConfig = { autoCapture: true };
    const instance = new ApplicationInsights({
      config: {
        connectionString: conn,
        enableAutoRouteTracking: true,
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
  startupCheck = (async () => {
    const instance = getAppInsights();
    if (!instance) throw new MonitoringStartupError("Application Insights is not initialised.");

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new MonitoringStartupError("Telemetry startup check timed out."));
      }, 10000);
    });
    try {
      await Promise.race([timeout, (async () => {
        const [endpoint, key] = await Promise.all([instance.config.endpointUrl, instance.config.instrumentationKey]);
        if (typeof endpoint !== "string" || typeof key !== "string" || !endpoint || !GUID.test(key)) {
          throw new MonitoringStartupError("Telemetry ingestion configuration is unavailable.");
        }
        let response: Response;
        try {
          response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: "Microsoft.ApplicationInsights.Event",
              time: new Date().toISOString(),
              iKey: key,
              data: { baseType: "EventData", baseData: { ver: 2, name: "applicationStartupCheck" } },
            }),
            signal: controller.signal,
          });
        } catch (error) {
          throw new MonitoringStartupError("Telemetry ingestion request failed.", { cause: error });
        }
        if (response.status !== 200) throw new MonitoringStartupError(`Telemetry ingestion returned HTTP ${response.status}.`);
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
  return startupCheck;
}

export function getAppInsights(): ApplicationInsights | null {
  return appInsights;
}

export function isDebugEnabled(): boolean {
  return debugEnabled;
}

initMonitor({ page: "corp" });
