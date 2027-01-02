/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import type { Account, GhEnv } from "../../../types";
import theme from "../../../theme";
import { SensitiveToken } from "../../../appContext";

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  remove: vi.fn().mockResolvedValue(undefined),
  dispatch: vi.fn(),
  negotiate: vi.fn(),
  renderedText: vi.fn(() => ""),
}));
vi.mock("../api", () => ({
  triggerRemoteLogin: mocks.dispatch,
}));
vi.mock("../../RemoteTerminal/api", () => ({
  registerSession: mocks.register,
  deleteSession: mocks.remove,
  negotiateSession: mocks.negotiate,
}));
vi.mock("@xterm/xterm", () => ({
  Terminal: class {
    options = { cursorBlink: true, disableStdin: false };
    constructor(options: object) { Object.assign(this.options, options); }
    onData = vi.fn();
    buffer = { active: { length: 1, getLine: () => ({ translateToString: () => mocks.renderedText() }) } };
    write = vi.fn((_data: string, callback?: () => void) => callback?.());
    dispose() {}
  },
}));

import { useRemoteTerminal } from "../../RemoteTerminal/useRemoteTerminal";

it("sends submitted lines only while connected to a runner and keeps xterm output-only", async () => {
  class Socket {
    static OPEN = 1;
    readyState = Socket.OPEN;
    onmessage: ((event: { data: string }) => void) | null = null;
    onerror: (() => void) | null = null;
    onclose: (() => void) | null = null;
    send = vi.fn();
    close = vi.fn();
  }
  const sockets: Socket[] = [];
  vi.stubGlobal("WebSocket", class extends Socket { constructor() { super(); sockets.push(this); } });
  mocks.register.mockResolvedValue(undefined);
  mocks.dispatch.mockResolvedValue(null);
  mocks.negotiate.mockResolvedValue("wss://example.webpubsub.azure.com/client");
  mocks.renderedText.mockReturnValue("");
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  function Harness() {
    terminal = useRemoteTerminal({
      apiUrl: "https://core.example", account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
    await act(async () => { expect(await terminal.start()).toBe(true); });
    const socket = sockets[0];
    expect(terminal.terminal?.options.disableStdin).toBe(true);
    expect(terminal.terminal?.onData).not.toHaveBeenCalled();
    expect(terminal.canStop).toBe(true);
    expect(terminal.hasOutput).toBe(false);
    expect(terminal.sendInput("early")).toBe(false);
    await act(async () => socket.onmessage?.({ data: JSON.stringify({ type: "ack", success: true }) }));
    expect(terminal.sendInput("waiting")).toBe(false);
    await act(async () => socket.onmessage?.({
      data: JSON.stringify({ type: "message", group: terminal.sessionId, data: { type: "stage", stage: "aws-login" } }),
    }));
    await act(async () => socket.onmessage?.({
      data: JSON.stringify({ type: "message", group: terminal.sessionId, data: { type: "terminal", data: "" } }),
    }));
    expect(terminal.hasOutput).toBe(false);
    await act(async () => socket.onmessage?.({
      data: JSON.stringify({ type: "message", group: terminal.sessionId, data: { type: "terminal", data: "\u001b[2J" } }),
    }));
    expect(terminal.hasOutput).toBe(false);
    mocks.renderedText.mockReturnValue("output");
    await act(async () => socket.onmessage?.({
      data: JSON.stringify({ type: "message", group: terminal.sessionId, data: { type: "terminal", data: "output" } }),
    }));
    expect(terminal.hasOutput).toBe(true);
    expect(terminal.terminal?.write).toHaveBeenCalledWith("output", expect.any(Function));
    expect(terminal.sendInput("hello")).toBe(true);
    expect(JSON.parse(socket.send.mock.calls.at(-1)![0])).toMatchObject({
      group: terminal.sessionId, data: JSON.stringify({ type: "input", data: "hello\r" }),
    });
    expect(terminal.sendInput("")).toBe(true);
    expect(JSON.parse(socket.send.mock.calls.at(-1)![0]).data).toBe(JSON.stringify({ type: "input", data: "\r" }));
    socket.send.mockImplementationOnce(() => { throw new Error("socket closed"); });
    expect(terminal.sendInput("unsent")).toBe(false);
    socket.readyState = 3;
    expect(terminal.sendInput("disconnected")).toBe(false);
    await act(async () => terminal.stop());
    expect(terminal.canStop).toBe(false);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
    mocks.dispatch.mockClear();
    mocks.negotiate.mockClear();
  }
});

it("does not dispatch an abandoned terminal startup after registration finishes", async () => {
  let resolveRegister!: () => void;
  mocks.register.mockImplementation(() => new Promise<void>((resolve) => { resolveRegister = resolve; }));
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  function Harness() {
    terminal = useRemoteTerminal({
      apiUrl: "https://core.example",
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo",
      workflowId: "deploy.yml",
      dir: "SubscriptionBudget",
      planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
  let pending!: Promise<boolean>;
  await act(async () => { pending = terminal.start(); });
  await act(async () => {
    terminal.stop();
    resolveRegister();
    expect(await pending).toBe(false);
  });
  expect(mocks.dispatch).not.toHaveBeenCalled();
  expect(mocks.remove).toHaveBeenCalled();
  await act(async () => root.unmount());
});

it("does not dispatch when operation tracking is replaced during registration", async () => {
  mocks.dispatch.mockClear();
  let resolveRegister!: () => void;
  mocks.register.mockImplementation(() => new Promise<void>((resolve) => { resolveRegister = resolve; }));
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  function Harness() {
    terminal = useRemoteTerminal({
      apiUrl: "https://core.example",
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
  let current = true;
  let pending!: Promise<boolean>;
  await act(async () => { pending = terminal.start(() => current); });
  await act(async () => {
    current = false;
    resolveRegister();
    expect(await pending).toBe(false);
  });
  expect(mocks.dispatch).not.toHaveBeenCalled();
  expect(terminal.status).toBe("closed");
  await act(async () => root.unmount());
});

it("stops a pending terminal startup when the GitHub session changes", async () => {
  mocks.dispatch.mockClear();
  let resolveRegister!: () => void;
  mocks.register.mockImplementation(() => new Promise<void>((resolve) => { resolveRegister = resolve; }));
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  const session = { mode: "direct" as const, token: new SensitiveToken("token") };
  function Harness({ signedIn }: { signedIn: boolean }) {
    terminal = useRemoteTerminal({
      apiUrl: "https://core.example",
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
      githubSession: signedIn ? session : null,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const render = (signedIn: boolean) => root.render(<ThemeProvider theme={theme}><Harness signedIn={signedIn} /></ThemeProvider>);
  await act(async () => render(true));
  let pending!: Promise<boolean>;
  await act(async () => { pending = terminal.start(); });
  await act(async () => render(false));
  await act(async () => {
    resolveRegister();
    expect(await pending).toBe(false);
  });
  expect(mocks.dispatch).not.toHaveBeenCalled();
  expect(terminal.status).toBe("closed");
  await act(async () => root.unmount());
});

it("clears an ended session's terminal, and leaves one that hasn't ended", async () => {
  mocks.dispatch.mockClear();
  let resolveRegister!: () => void;
  mocks.register.mockImplementation(() => new Promise<void>((resolve) => { resolveRegister = resolve; }));
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  const session = { mode: "direct" as const, token: new SensitiveToken("token") };
  function Harness({ signedIn }: { signedIn: boolean }) {
    terminal = useRemoteTerminal({
      apiUrl: "https://core.example",
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
      githubSession: signedIn ? session : null,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const render = (signedIn: boolean) => root.render(<ThemeProvider theme={theme}><Harness signedIn={signedIn} /></ThemeProvider>);
  await act(async () => render(true));
  let pending!: Promise<boolean>;
  await act(async () => { pending = terminal.start(); });
  // Still starting: clearing keeps it.
  await act(async () => terminal.clear());
  expect(terminal.status).toBe("registering");
  expect(terminal.terminal).not.toBeNull();

  // Signing out ends it; then it is cleared.
  await act(async () => render(false));
  await act(async () => {
    resolveRegister();
    await pending;
  });
  expect(terminal.status).toBe("closed");
  await act(async () => terminal.clear());
  expect(terminal.status).toBe("idle");
  expect(terminal.terminal).toBeNull();
  await act(async () => root.unmount());
});

it("deletes the registered session when the dispatch fails", async () => {
  mocks.remove.mockClear();
  mocks.register.mockResolvedValue(undefined);
  mocks.dispatch.mockRejectedValueOnce(new Error("dispatch failed"));
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  function Harness() {
    terminal = useRemoteTerminal({
      apiUrl: "https://core.example",
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
  await act(async () => { expect(await terminal.start()).toBe(false); });
  expect(mocks.remove).toHaveBeenCalledExactlyOnceWith("https://core.example", terminal.sessionId, undefined);
  expect(terminal.status).toBe("error");
  expect(terminal.error).toEqual({ kind: "start-failed" });
  expect(terminal.terminal?.options.disableStdin).toBe(true);
  await act(async () => root.unmount());
});

it("deletes the session once negotiating has failed too many times", async () => {
  vi.useFakeTimers();
  mocks.remove.mockClear();
  mocks.register.mockResolvedValue(undefined);
  mocks.dispatch.mockResolvedValueOnce(undefined);
  mocks.negotiate.mockRejectedValue(new Error("403"));
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  function Harness() {
    terminal = useRemoteTerminal({
      apiUrl: "https://core.example",
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
    await act(async () => { await terminal.start(); });
    expect(terminal.status).toBe("reconnecting");
    expect(mocks.remove).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
    expect(mocks.negotiate).toHaveBeenCalledTimes(11);
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith("https://core.example", terminal.sessionId, undefined);
    expect(terminal.status).toBe("error");
    await act(async () => root.unmount());
  } finally {
    vi.useRealTimers();
  }
});

it("keeps cleanup on the original endpoint when the target changes during registration", async () => {
  mocks.register.mockClear();
  mocks.remove.mockClear();
  mocks.dispatch.mockClear();
  let resolveRegister!: () => void;
  mocks.register.mockImplementation(() => new Promise<void>((resolve) => { resolveRegister = resolve; }));
  const getAzureToken = vi.fn(async () => "original-token");
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  function Harness({ apiUrl }: { apiUrl: string }) {
    terminal = useRemoteTerminal({
      apiUrl,
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
      getAzureToken,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const render = (apiUrl: string) => root.render(<ThemeProvider theme={theme}><Harness apiUrl={apiUrl} /></ThemeProvider>);
  try {
    await act(async () => render("https://original.example"));
    let pending!: Promise<boolean>;
    await act(async () => { pending = terminal.start(); });
    const sessionId = terminal.sessionId;
    expect(mocks.register).toHaveBeenCalledWith("https://original.example", expect.objectContaining({ sessionId }), getAzureToken);
    await act(async () => render("https://replacement.example"));
    await act(async () => {
      resolveRegister();
      expect(await pending).toBe(false);
    });
    expect(mocks.dispatch).not.toHaveBeenCalled();
    for (const args of mocks.remove.mock.calls) {
      expect(args).toEqual(["https://original.example", sessionId, getAzureToken]);
    }
    expect(mocks.remove).toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
  }
});

it("reports a missing Core Infra URL before registration or workflow dispatch", async () => {
  mocks.register.mockClear();
  mocks.dispatch.mockClear();
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  function Harness() {
    terminal = useRemoteTerminal({
      apiUrl: undefined,
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
    await act(async () => { expect(await terminal.start()).toBe(false); });
    expect(terminal.status).toBe("error");
    expect(terminal.error).toEqual({ kind: "api-url-unavailable" });
    expect(mocks.register).not.toHaveBeenCalled();
    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    error.mockRestore();
  }
});
