/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

export const GRAPH = "https://graph.microsoft.com/v1.0";
export const ARM = "https://management.azure.com";

// Same message as before; status and Retry-After ride along so a caller can tell throttling from a real failure.
export class AzureHttpError extends Error {
  status: number;
  retryAfterMs?: number;
  constructor(status: number, message: string, retryAfterMs?: number) {
    super(message);
    this.name = "AzureHttpError";
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

// Retry-After is either seconds or an HTTP date.
function retryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const at = Date.parse(header);
  return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
}

// Shared by every Azure REST call, Graph and ARM alike — the base URL is the only difference.
export async function azFetch(token: string, base: string, path: string, options?: RequestInit, correlationId?: string) {
  let headers: HeadersInit = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    ...options?.headers,
  };
  if (correlationId !== undefined) {
    if (!/^[0-9a-f]{32}$/.test(correlationId) || /^0+$/.test(correlationId)) {
      throw new Error("Invalid W3C correlation ID");
    }
    let spanId: string;
    do {
      spanId = Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    } while (/^0+$/.test(spanId));
    const requestHeaders = new Headers(options?.headers);
    if (!requestHeaders.has("Authorization")) requestHeaders.set("Authorization", `Bearer ${token}`);
    if (!requestHeaders.has("Content-Type")) requestHeaders.set("Content-Type", "application/json");
    requestHeaders.set("traceparent", `00-${correlationId}-${spanId}-01`);
    requestHeaders.set("client-request-id", correlationId.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5"));
    headers = requestHeaders;
  }
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new AzureHttpError(res.status, `${res.status} ${path}: ${body}`, retryAfterMs(res.headers?.get?.("Retry-After") ?? null));
  }

  const text = await res.text();
  if (text) {
    try {
      return JSON.parse(text);
    } catch (err) {
      // Name the call and show where it stopped being JSON, instead of a bare position number.
      throw new Error(`${path}: response was not JSON (${(err as Error).message}) — ${text.slice(0, 200)}`);
    }
  }
  if (res.status === 202 || res.status === 204) return null;
  throw new Error(`${res.status} ${path}: expected a JSON body but got none`);
}
