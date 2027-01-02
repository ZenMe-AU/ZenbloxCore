/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import theme from "../../../theme";
import { initialState } from "../../RemoteTerminal/stateMachine";
import type { UseRemoteTerminal } from "../../RemoteTerminal/useRemoteTerminal";
import { PrivAvdDeployContent } from "../PrivAvdDeployCard";

vi.mock("../../../hooks/util/usePrivAvdDeployV2", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../../hooks/util/usePrivAvdDeployV2")>(),
  usePrivAvdFound: () => ({ data: [], refetch: vi.fn() }),
}));
vi.mock("../../RemoteTerminal/RemoteTerminal", () => ({
  default: ({ session }: { session: { hasOutput: boolean } }) => session.hasOutput ? <div data-testid="remote-terminal" /> : null,
}));

it("renders terminal feedback and keeps failed or stopped transcripts", async () => {
  const session: UseRemoteTerminal = {
    ...initialState, status: "connected", stage: "azure-login", runnerJoined: true,
    terminal: null, canStop: true, start: vi.fn(async () => true), stop: vi.fn(), clear: vi.fn(),
    resize: vi.fn(), sendInput: vi.fn(() => true),
  };
  const props: ComponentProps<typeof PrivAvdDeployContent> = {
    resources: [], account: null, repoName: "", selectedEnv: null,
    variables: { values: {}, loading: false, refreshing: false, error: false, onRefresh: vi.fn(async () => {}), onConfirmed: vi.fn(), api: null, target: null },
    privAvd: { report: null, lastSuccess: undefined, failedStepUrl: null, deploying: true, runningRunId: null, error: null, terminal: session, deploy: vi.fn(async () => {}), refresh: vi.fn(async () => {}), done: false, status: "loading", summary: "" },
    fetchLog: vi.fn(async () => null), saveVariable: vi.fn(async () => {}), deployBlocked: false,
    tenantId: undefined, getAzureToken: vi.fn(async () => "token"),
  };
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const render = () => act(async () => root.render(<ThemeProvider theme={theme}><PrivAvdDeployContent {...props} /></ThemeProvider>));
  try {
    await render();
    expect(container.textContent).toContain("Azure Login");
    expect(container.querySelector('[data-testid="remote-terminal"]')).toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="End terminal session"]')!.click());
    expect(session.stop).toHaveBeenCalledOnce();

    Object.assign(session, { status: "closed", outcome: "stopped", loggedIn: ["azure"], hasOutput: true, canStop: false });
    await render();
    expect(container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();
    expect(container.textContent).not.toContain("The workflow will continue on its own.");

    Object.assign(session, { status: "error", outcome: "failed", error: { kind: "login-failed", cloud: "azure", exitCode: 7 } });
    await render();
    expect(container.textContent).toContain("Azure login failed (exit 7)");
    expect(container.querySelector('[data-testid="remote-terminal"]')).not.toBeNull();

    Object.assign(session, { status: "closed", outcome: "completed", error: null });
    await render();
    expect(container.querySelector('[data-testid="remote-terminal"]')).toBeNull();
    expect(container.textContent).toContain("Azure sign-in completed. The workflow will continue on its own.");
    expect(container.textContent).not.toContain("Deploy succeeded");

    props.privAvd.deploying = false;
    await render();
    expect(container.textContent).not.toContain("The workflow will continue on its own.");

    Object.assign(session, { status: "error", outcome: "failed", error: { kind: "api-url-unavailable" }, loggedIn: [], hasOutput: false });
    await render();
    expect(container.textContent).toContain("Core Infra API URL is unavailable.");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
