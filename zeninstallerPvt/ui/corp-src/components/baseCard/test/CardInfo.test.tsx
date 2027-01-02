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
import { serializeContext } from "../serializeContext";
import type { BaseCardContext } from "../basecardlifecycle";

const graph = {
  ready: { label: "Ready", baseCardLifecycle: "ready", transitions: [] },
} as const;

it("omits only root private-context references before serializing", () => {
  const circular: { self?: object } = {};
  circular.self = circular;
  expect(serializeContext({
    baseCardContext: circular,
    appContext: circular,
    get dispatch() { throw new Error("excluded reference was accessed"); },
    toJSON: () => ({ appContext: "not-shown" }),
    nested: { appContext: "retained", dispatch: "retained" },
  }, true)).toEqual({ value: { nested: { appContext: "retained", dispatch: "retained" } } });
});

it("preserves ordinary field values and respects sensitive objects' JSON serialization", () => {
  expect(serializeContext({
    tokenScopes: ["User.Read"],
    passwordPolicy: "enabled",
    value: new SensitiveToken("wrapped-secret"),
  })).toEqual({ value: {
    tokenScopes: ["User.Read"],
    passwordPolicy: "enabled",
    value: "[REDACTED]",
  } });
});

async function showInfo(container: HTMLElement) {
  const title = container.querySelector("#card-title-proto_card")!;
  await act(async () => title.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true })));
  await act(async () => document.body.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!.click());
}

it("renders independent, initially open info sections below the card content and protects wrapped credentials", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const appContext = createAppContext().getSnapshot();
  const baseCardContext = {
    cardId: "proto_card", title: "Test", lifecycle: "ready", prerequisiteIds: [],
    stateMachine: { graph, currentState: "ready" },
  } satisfies BaseCardContext<"ready">;
  const privateContext = {
    baseCardContext, appContext, dispatch: "not-shown", token: new SensitiveToken("token-secret"),
    tokenScopes: "User.Read", wrapped: new SensitiveToken("wrapped-secret"), display: "visible-data",
  };
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <BaseCard baseCardContext={baseCardContext} privateContext={privateContext} appContext={appContext} expanded>
          <p>Card content</p>
        </BaseCard>
      </ThemeProvider>,
    ));
    expect(container.querySelector("#card-title-proto_card span[title]")?.getAttribute("title")).toBe("Test (proto_card)");
    await showInfo(container);
    const content = container.querySelector("#card-content-proto_card")!;
    expect(content.firstElementChild?.textContent).toBe("Card content");
    for (const section of ["state", "dependencies", "contexts"]) {
      expect(container.querySelector(`[aria-controls="proto_card-info-${section}"]`)?.getAttribute("aria-expanded")).toBe("true");
    }
    const privateViewer = container.querySelector('[aria-label="privateContext JSON"]')!;
    expect(privateViewer.textContent).toContain("[REDACTED]");
    expect(privateViewer.textContent).toContain("visible-data");
    expect(privateViewer.textContent).toContain("User.Read");
    expect(privateViewer.textContent).not.toContain("token-secret");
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

it.each(["circular", "bigint"] as const)("reports a %s context serialization failure without hiding card content", async (kind) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const circular: { self?: object } = {};
  circular.self = circular;
  try {
    await act(async () => root.render(
      <ThemeProvider theme={theme}>
        <BaseCard baseCardContext={{ cardId: "proto_card", title: "Test", lifecycle: "ready", prerequisiteIds: [] }} privateContext={kind === "circular" ? circular : { value: BigInt(1) }} expanded>
          <p>Card content</p>
        </BaseCard>
      </ThemeProvider>,
    ));
    await showInfo(container);
    expect(container.textContent).toContain("Card content");
    expect(container.textContent).toContain("This context cannot be displayed.");
    expect(consoleError).toHaveBeenCalledWith("Context serialization failed.");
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
    await act(async () => latest!.dispatch({ type: "check-prerequisites", correlationId: "a".repeat(32), systemInitiated: true }));
    expect(latest!.baseCardContext).not.toBe(previousBase);
    await act(async () => store.update("github_login_v2", {
      title: "GitHub", currentBaseCardStatus: "ready", currentStatus: "ready",
    }));
    expect(latest!.appContext).toBe(store.getSnapshot());
  } finally {
    await act(async () => root.unmount());
  }
});
