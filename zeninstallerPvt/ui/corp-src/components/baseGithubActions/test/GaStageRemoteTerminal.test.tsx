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
    onData() {}
    dispose() {}
  },
}));

import { useRemoteTerminal } from "../../RemoteTerminal/useRemoteTerminal";

it("does not dispatch an abandoned terminal startup after registration finishes", async () => {
  let resolveRegister!: () => void;
  mocks.register.mockImplementation(() => new Promise<void>((resolve) => { resolveRegister = resolve; }));
  let terminal!: ReturnType<typeof useRemoteTerminal>;
  function Harness() {
    terminal = useRemoteTerminal({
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
      account: { login: "owner", id: 1 } as Account,
      repoName: "repo", workflowId: "deploy.yml", dir: "SubscriptionBudget", planRunId: "plan-1",
      selectedEnv: { id: 1, name: "PROD" } as GhEnv,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
  await act(async () => { expect(await terminal.start()).toBe(false); });
  expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(terminal.sessionId, undefined);
  expect(terminal.status).toBe("error");
  expect(terminal.error).toBe("dispatch failed");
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
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(terminal.sessionId, undefined);
    expect(terminal.status).toBe("error");
    await act(async () => root.unmount());
  } finally {
    vi.useRealTimers();
  }
});
