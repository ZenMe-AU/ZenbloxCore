/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken } from "../../../appContext";
import { useProtoCard, type UseProtoCard } from "../../../cards/ProtoCard/useProtoCard";
import theme from "../../../theme";
import BaseCard from "../BaseCard";
import type { BaseCardContext } from "../../basecardlifecycle";

const graph = {
  ready: { label: "Ready", baseCardLifecycle: "ready", transitions: [] },
} as const;

async function showInfo(container: HTMLElement) {
  const title = container.querySelector("#card-title-proto_card")!;
  await act(async () => title.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true })));
  await act(async () => document.body.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!.click());
}

it("renders independent, initially open info sections below the card content and redacts credentials", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const appContext = createAppContext().getSnapshot();
  const baseCardContext = {
    cardId: "proto_card", title: "Test", lifecycle: "ready", prerequisiteIds: [],
    stateMachine: { graph, currentState: "ready" },
  } satisfies BaseCardContext<"ready">;
  const privateContext = {
    baseCardContext, appContext, dispatch: () => {}, token: "raw-secret",
    wrapped: new SensitiveToken("wrapped-secret"), display: "visible-data",
  };
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <BaseCard baseCardContext={baseCardContext} privateContext={privateContext} appContext={appContext} expanded>
          <p>Card content</p>
        </BaseCard>
      </ThemeProvider>,
    ));
    await showInfo(container);
    const content = container.querySelector("#card-content-proto_card")!;
    expect(content.firstElementChild?.textContent).toBe("Card content");
    for (const section of ["state", "dependencies", "contexts"]) {
      expect(container.querySelector(`[aria-controls="proto_card-info-${section}"]`)?.getAttribute("aria-expanded")).toBe("true");
    }
    const privateViewer = container.querySelector('[aria-label="privateContext JSON"]')!;
    expect(privateViewer.textContent).toContain("[REDACTED]");
    expect(privateViewer.textContent).toContain("visible-data");
    expect(privateViewer.textContent).not.toContain("raw-secret");
    expect(privateViewer.textContent).not.toContain("wrapped-secret");
    expect(privateViewer.textContent).not.toContain("dispatch");
    expect(privateViewer.textContent).not.toContain("baseCardContext");
    expect(privateViewer.textContent).not.toContain("appContext");
    expect(container.querySelector("#proto_card-info-state svg")).not.toBeNull();
    expect(container.querySelector("#proto_card-info-dependencies")?.textContent).toContain("No prerequisites");
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-controls="proto_card-info-contexts"]')!.click());
    expect(container.querySelector('[aria-controls="proto_card-info-contexts"]')?.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector('[aria-controls="proto_card-info-state"]')?.getAttribute("aria-expanded")).toBe("true");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it.each(["loading", "blocked"] as const)("shows info below %s content without a state machine", async (lifecycle) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <BaseCard baseCardContext={{ cardId: "proto_card", title: "Test", lifecycle, prerequisiteIds: [] }} expanded>
          <p>Card content</p>
        </BaseCard>
      </ThemeProvider>,
    ));
    await showInfo(container);
    const content = container.querySelector("#card-content-proto_card")!;
    expect(content.firstElementChild?.textContent).toContain(lifecycle === "loading" ? "Loading" : "prerequisites");
    expect(content.lastElementChild?.textContent).toContain("State diagram unavailable");
    expect(content.lastElementChild?.textContent).toContain("Context unavailable");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("reports an unserializable context without hiding card content", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const circular: { self?: object } = {};
  circular.self = circular;
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <BaseCard baseCardContext={{ cardId: "proto_card", title: "Test", lifecycle: "ready", prerequisiteIds: [] }} privateContext={circular} expanded>
          <p>Card content</p>
        </BaseCard>
      </ThemeProvider>,
    ));
    await showInfo(container);
    expect(container.textContent).toContain("Card content");
    expect(container.textContent).toContain("This context cannot be displayed.");
    expect(consoleError).toHaveBeenCalledWith("Card info context serialization failed.");
  } finally {
    await act(async () => root.unmount());
    consoleError.mockRestore();
    container.remove();
  }
});

it("isolates and retries a card-info render failure without restarting card content", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container, { onCaughtError: vi.fn() });
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const action = vi.fn();
  let broken = true;
  const baseCardContext = {
    cardId: "proto_card", title: "Test", lifecycle: "ready", prerequisiteIds: [],
    get stateMachine() {
      if (broken) throw new Error("sensitive info");
      return { graph, currentState: "ready" as const };
    },
  } satisfies BaseCardContext<"ready">;
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <BaseCard baseCardContext={baseCardContext} expanded>
          <button onClick={action}>Card action</button>
        </BaseCard>
      </ThemeProvider>,
    ));
    await showInfo(container);
    expect(container.textContent).toContain("Couldn't display card info.");
    const diagnostic = consoleError.mock.calls.find(([message]) => message === "BaseCard: section render failed");
    expect(diagnostic?.[1]).toMatchObject({
      cardId: "proto_card", section: "card info", systemInitiated: true,
      correlationId: expect.stringMatching(/^[0-9a-f]{32}$/),
    });
    expect(JSON.stringify(diagnostic)).not.toContain("sensitive info");
    broken = false;
    await act(async () => [...container.querySelectorAll("button")].find((button) => button.textContent === "Try displaying again")!.click());
    expect(container.textContent).toContain("Card ID: proto_card");
    expect(container.textContent).toContain("Card action");
    expect(action).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    consoleError.mockRestore();
    container.remove();
  }
});

it("keeps the hook's context references current after state and app updates", async () => {
  const store = createAppContext();
  const container = document.createElement("div");
  const root = createRoot(container);
  let latest: UseProtoCard | undefined;
  function Harness() {
    latest = useProtoCard(store);
    return null;
  }
  try {
    await act(async () => root.render(<Harness />));
    const previousBase = latest!.baseCardContext;
    await act(async () => latest!.privateContext.dispatch({ type: "check-prerequisites" }));
    expect(latest!.baseCardContext).not.toBe(previousBase);
    expect(latest!.privateContext.baseCardContext).toBe(latest!.baseCardContext);
    await act(async () => store.update("github_login_v2", {
      title: "GitHub", currentBaseCardStatus: "ready", currentStatus: "ready",
    }));
    expect(latest!.privateContext.appContext).toBe(store.getSnapshot());
  } finally {
    await act(async () => root.unmount());
  }
});
