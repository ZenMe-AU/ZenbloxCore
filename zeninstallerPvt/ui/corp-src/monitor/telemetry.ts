/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { getAppInsights } from "./applicationInsights";
import { createRandomUuid } from "../logic/randomUuid";
import _ from "lodash";

export const logPageView = (name: string, properties?: Record<string, unknown>) => {
  const appInsights = getAppInsights();
  if (!appInsights) return;
  //const operationId = appInsights.context.telemetryTrace.traceID;
  const operationId = appInsights.getTraceCtx().getTraceId();
  const correlationId = operationId;
  name = _.camelCase(document.title) || "pageView:" + name;
  appInsights.trackPageView({
    name: "page" + _.upperFirst(name) + "View",
    uri: window.location.pathname,
    properties: {
      appSource: "frontend",
      correlationId: correlationId,
      ...properties,
    },
  });
  console.log("Logging page view:", name, properties, operationId);
};

export const logEvent = (eventName: string, properties?: Record<string, unknown>) => {
  const actionType = "click";
  const actionDescription = "";
  const parentId = "UnknownParent";
  const pageName = document.title || window.location.pathname;
  const appInsights = getAppInsights();
  if (!appInsights) return;
  const userId = appInsights.context.user.id || "anonymous";
  const operationId = appInsights.getTraceCtx().getTraceId();
  const sessionId = appInsights.context?.sessionManager?.automaticSession?.id;
  const correlationId = operationId;

  appInsights.trackEvent({
    name: eventName,
    properties: {
      pageName,
      parentId,
      actionType,
      actionDescription,
      user_Id: userId,
      session_Id: sessionId,
      operation_Id: operationId,
      correlationId: correlationId,
      appSource: "frontend",
      ...properties,
    },
  });
};

export const setUserContext = (userId: string) => {
  const appInsights = getAppInsights();
  appInsights?.setAuthenticatedUserContext(userId);
};

export const clearUserContext = () => {
  const appInsights = getAppInsights();
  appInsights?.clearAuthenticatedUserContext();
};

export function setOperationId(operationId?: string): string {
  const appInsights = getAppInsights();
  const traceId = operationId || createRandomUuid().replace(/-/g, "");
  if (!appInsights) return traceId;
  appInsights.getTraceCtx().traceId = traceId;
  appInsights.addTelemetryInitializer((envelope) => {
    envelope.tags = envelope.tags || {};
    envelope.tags["ai.operation.id"] = traceId;
    envelope.tags["ai.operation.parentId"] = traceId;
  });
  return traceId;
}

export function getOperationId(): string | undefined {
  const appInsights = getAppInsights();
  return appInsights?.getTraceCtx()?.getTraceId();
}
