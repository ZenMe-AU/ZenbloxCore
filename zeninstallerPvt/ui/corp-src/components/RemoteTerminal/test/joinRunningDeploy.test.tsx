/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Account, GhEnv } from "../../../types";
import type { GithubSession } from "../../baseGithubActions/api";
import { SensitiveToken } from "../../../appContext";

const mocks = vi.hoisted(() => ({ find: vi.fn(), reconnect: vi.fn(), negotiate: vi.fn(), register: vi.fn(), remove: vi.fn(), dispatch: vi.fn() }));
vi.mock("../../baseGithubActions/api", () => ({ triggerRemoteLogin: mocks.dispatch }));
vi.mock("../api", () => ({
  fetchRunSession: mocks.find,
  reconnectSession: mocks.reconnect,
  negotiateSession: mocks.negotiate,
  registerSession: mocks.register,
  deleteSession: mocks.remove,
}));
vi.mock("@xterm/xterm", () => ({
  Terminal: class {
    options = {};
    text = "";
    buffer = { active: { length: 1, getLine: () => ({ translateToString: () => this.text }) } };
    write(data: string, callback?: () => void) { this.text += data; callback?.(); }
    dispose() {}
  },
}));

import { useRemoteTerminal } from "../useRemoteTerminal";

class Socket {
  static OPEN = 1;
  readyState = Socket.OPEN;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  send = vi.fn();
  close = vi.fn();
}

const SESSION = "11111111-2222-3333-4444-555555555555";
const account = { login: "owner", id: 1 } as Account;
const githubSession = { token: new SensitiveToken("gh"), mode: "direct" } as GithubSession;
const deviceCode = { cloud: "azure", url: "https://microsoft.com/devicelogin", code: "ABCD1234" };

let root: Root;
let sockets: Socket[];
let terminal: ReturnType<typeof useRemoteTerminal>;

function Harness({ runId, env = 1 }: { runId?: string; env?: number }) {
  const current = useRemoteTerminal({
    apiUrl: "https://core.example", account, repoName: "repo", workflowId: "deploy.yml", dir: "CloudFront", planRunId: "plan-1",
    selectedEnv: { id: env, name: "PROD" } as GhEnv, activeRunId: runId, githubSession,
  });
  useEffect(() => { terminal = current; });
  return null;
}
const render = (props: Parameters<typeof Harness>[0]) => act(async () => root.render(<Harness {...props} />));
const receive = (frame: object) => act(async () => sockets.at(-1)!.onmessage?.({ data: JSON.stringify(frame) }));
const joined = () => receive({ type: "ack", success: true });
const fromGroup = (message: object) => receive({ type: "message", group: terminal.sessionId, data: JSON.stringify(message) });
const sent = () => sockets.at(-1)!.send.mock.calls.map(([frame]) => JSON.parse(JSON.parse(frame).data).type);
const text = () => (terminal.terminal as unknown as { text: string } | null)?.text;

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset().mockResolvedValue(undefined));
  mocks.find.mockResolvedValue({ status: "found", sessionId: SESSION });
  mocks.reconnect.mockResolvedValue("wss://example.webpubsub.azure.com/client");
  mocks.negotiate.mockResolvedValue("wss://example.webpubsub.azure.com/client");
  sockets = [];
  vi.stubGlobal("WebSocket", class extends Socket { constructor() { super(); sockets.push(this); } });
  root = createRoot(document.createElement("div"));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("joins a running deploy's session by its id and shows what the runner sends next", async () => {
  await render({ runId: "51" });
  expect(mocks.find).toHaveBeenCalledWith("gh", account, "repo", "51");
  expect(mocks.reconnect).toHaveBeenCalledWith("https://core.example", SESSION, undefined);
  await joined();
  expect(terminal).toMatchObject({ status: "connected", runnerJoined: false, hasOutput: false, canStop: true });

  await fromGroup({ type: "terminal", data: "enter the code ABCD1234" });
  await fromGroup({ type: "deviceCode", ...deviceCode });
  expect(text()).toBe("enter the code ABCD1234");
  expect(terminal).toMatchObject({ status: "connected", deviceCode, runnerJoined: true, hasOutput: true });
  expect(terminal.sendInput("hi")).toBe(true);
  expect(mocks.register).not.toHaveBeenCalled();
  expect(mocks.dispatch).not.toHaveBeenCalled();
});

it("waits for a run that hasn't started", async () => {
  vi.useFakeTimers();
  mocks.find.mockResolvedValueOnce({ status: "pending" });
  await render({ runId: "51" });
  expect(mocks.reconnect).not.toHaveBeenCalled();
  await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
  expect(mocks.reconnect).toHaveBeenCalledOnce();
});

it("stays idle when the session is gone", async () => {
  mocks.reconnect.mockResolvedValue(null);
  await render({ runId: "51" });
  expect(terminal).toMatchObject({ status: "idle", terminal: null, error: null });
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("leaves a joined session running when the target changes or the card unmounts", async () => {
  await render({ runId: "51" });
  await joined();
  await fromGroup({ type: "deviceCode", ...deviceCode });
  mocks.find.mockResolvedValue({ status: "none" });
  await render({ runId: undefined, env: 2 });
  expect(sent()).not.toContain("endSession");
  expect(mocks.remove).not.toHaveBeenCalled();
  expect(terminal.status).toBe("idle");
});

it("closes when another browser ends the session", async () => {
  await render({ runId: "51" });
  await joined();
  await fromGroup({ type: "deviceCode", ...deviceCode });
  await fromGroup({ type: "endSession" });
  expect(terminal).toMatchObject({ status: "closed", outcome: "stopped", deviceCode: null, canStop: false });
});

it("leaves a session its runner never answered in once the run ends, but keeps an answered one on screen", async () => {
  for (const [answered, status] of [[false, "idle"], [true, "connected"]] as const) {
    await render({ runId: "51" });
    await joined();
    if (answered) await fromGroup({ type: "deviceCode", ...deviceCode });
    await render({});
    expect(terminal.status).toBe(status);
  }
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("doesn't look for a session while its own is open, and keeps it joinable on unmount", async () => {
  await render({});
  await act(async () => { await terminal.start(); });
  await render({ runId: "51" });
  expect(mocks.find).not.toHaveBeenCalled();
  await act(async () => root.unmount());
  expect(mocks.remove).not.toHaveBeenCalled();
  root = createRoot(document.createElement("div"));
});
