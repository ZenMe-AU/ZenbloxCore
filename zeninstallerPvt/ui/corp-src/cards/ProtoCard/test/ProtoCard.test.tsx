/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { ApplicationInsights } from "@microsoft/applicationinsights-web";
import { describe, expect, it, vi } from "vitest";
import type { Lifecycle } from "../../../components/baseCard/useBaseCard";
import { createAppContext, SensitiveToken } from "../../../appContext";
import * as collapsiblePanel from "../../../components/CollapsiblePanel/CollapsiblePanel";
import { getAppInsights } from "../../../monitor/applicationInsights";
import theme from "../../../theme";
import ProtoCard from "../ProtoCard";
import { useProtoCard, type UseProtoCard } from "../useProtoCard";
import * as protoHook from "../useProtoCard";
import { getBaseCardContext, initialState, reducer as protoReducer, stateGraph } from "../stateMachine";
import * as protoMachine from "../stateMachine";

type TestAppStore = ReturnType<typeof createAppContext>;
const correlationId = "a".repeat(32);
const systemEvent = { correlationId, systemInitiated: true } as const;

function ProtoCardHarness({ store }: { store: TestAppStore }) {
  return <ThemeProvider theme={theme}><ProtoCard appCtx={store} /></ThemeProvider>;
}

function currentProtoCard(store: TestAppStore) {
  const card = store.getSnapshot().cards.proto_card;
  return card?.initialised ? card : undefined;
}

async function expandProtoCard(container: HTMLElement) {
  const toggle = container.querySelector<HTMLButtonElement>("#card-title-proto_card button");
  expect(toggle).not.toBeNull();
  await act(async () => toggle?.click());
}

async function setPrerequisite(container: HTMLElement, index: number, cardId: string) {
  const select = container.querySelectorAll<HTMLSelectElement>("#proto-card-prerequisites select")[index];
  expect(select).toBeDefined();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, cardId);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function publishGithubLogin(
  store: TestAppStore,
  currentBaseCardStatus: Lifecycle,
  currentStatus: string,
  githubAccount: { login: string } | null = { login: "owner" },
  githubToken: SensitiveToken | null = new SensitiveToken("test-token"),
  githubMode: "direct" | "backend" | null = "direct",
) {
  store.update("github_login_v2", {
    title: "GitHub login 2",
    currentBaseCardStatus,
    currentStatus,
    githubAccount,
    githubToken,
    githubMode,
  });
}

function publishRepo(store: TestAppStore, currentBaseCardStatus: Lifecycle, currentStatus = currentBaseCardStatus) {
  store.update("repo_v2", {
    title: "Repository & environment 2",
    currentBaseCardStatus,
    currentStatus,
    githubRepository: {
      account: { id: 1, login: "owner", type: "User", htmlUrl: "https://github.com/owner" },
      repository: { id: 2, name: "repo", htmlUrl: "https://github.com/owner/repo" },
      environment: { id: 3, name: "PROD", settingsUrl: "https://github.com/owner/repo/settings/environments/3/edit" },
    },
  });
}

function publishProto(store: TestAppStore, currentBaseCardStatus: Lifecycle, currentStatus = currentBaseCardStatus) {
  store.update("proto_card", { title: "ProtoCard", currentBaseCardStatus, currentStatus });
}

describe("ProtoCard state machine", () => {
  const appStore = createAppContext();
  // URL writes start Application Insights timers, which would break the timer counts below.
  appStore.updateUrl = () => {};
  it("checks prerequisites before entering ready or blocked and guards operations", () => {
    expect(initialState.lifecycle).toBe("loading");
    expect(() => protoReducer(initialState, { type: "transition", lifecycle: "complete", correlationId })).toThrow();
    const ready = protoReducer(initialState, { type: "check-prerequisites", ...systemEvent });
    expect(getBaseCardContext(ready)).toMatchObject({ cardId: "proto_card", summary: "Ready to proceed", lifecycle: "ready", unmetCardPrerequisites: [] });
    const checking = protoReducer(ready, { type: "sync-card-prerequisites", unmet: ["repo_v2", "azure_login_v2"], ...systemEvent });
    expect(getBaseCardContext(checking)).toMatchObject({ lifecycle: "loading", unmetCardPrerequisites: ["repo_v2", "azure_login_v2"] });
    const blocked = protoReducer(checking, { type: "check-prerequisites", ...systemEvent });
    expect(getBaseCardContext(blocked)).toMatchObject({ lifecycle: "blocked", summary: "Blocked due to incomplete prerequisites", unmetCardPrerequisites: ["repo_v2", "azure_login_v2"] });
    expect(() => protoReducer(blocked, { type: "transition", lifecycle: "complete", correlationId })).toThrow();
    expect(blocked.baseCardContext.unmetCardPrerequisites).toEqual(["repo_v2", "azure_login_v2"]);
    const available = protoReducer(protoReducer(blocked, { type: "sync-card-prerequisites", unmet: [], ...systemEvent }), { type: "check-prerequisites", ...systemEvent });
    const action = protoReducer(available, { type: "transition", lifecycle: "action", correlationId });
    const commit = protoReducer(action, { type: "transition", lifecycle: "commit", correlationId });
    const complete = protoReducer(commit, { type: "transition", lifecycle: "complete", correlationId });
    expect(getBaseCardContext(complete)).toMatchObject({ lifecycle: "complete", done: true });
    const rechecking = protoReducer(complete, { type: "sync-card-prerequisites", unmet: ["repo_v2"], ...systemEvent });
    expect(getBaseCardContext(rechecking)).toMatchObject({ lifecycle: "loading", done: false });
    expect(getBaseCardContext(protoReducer(rechecking, { type: "check-prerequisites", ...systemEvent })).lifecycle).toBe("blocked");
    expect(protoReducer(ready, { type: "check-prerequisites", ...systemEvent })).toBe(ready);
    const missingRepo = protoReducer(initialState, { type: "sync-card-prerequisites", unmet: ["repo_v2"], ...systemEvent });
    for (const lifecycle of ["action", "commit"] as const) {
      expect(protoReducer(initialState, { type: "transition", lifecycle, correlationId }).lifecycle).toBe(lifecycle);
      expect(() => protoReducer(missingRepo, { type: "transition", lifecycle, correlationId })).toThrow();
    }
    expect(stateGraph.blocked.transitions).toContain("forceUnlocked");
    const forceUnlocked = protoReducer(blocked, { type: "transition", lifecycle: "forceUnlocked", correlationId });
    expect(protoReducer(forceUnlocked, { type: "transition", lifecycle: "blocked", correlationId }).lifecycle).toBe("blocked");
  });

  it("resets the lifecycle when card prerequisites change", () => {
    const customized = { ...initialState, baseCardContext: { ...initialState.baseCardContext, title: "Custom title" } };
    const ready = protoReducer(customized, { type: "check-prerequisites", ...systemEvent });
    const action = protoReducer(ready, { type: "transition", lifecycle: "action", correlationId });
    const commit = protoReducer(action, { type: "transition", lifecycle: "commit", correlationId });
    for (const state of [ready, action, commit]) {
      expect(() => protoReducer(state, { type: "transition", lifecycle: "loading", correlationId })).toThrow();
      const missingRepo = protoReducer(state, { type: "sync-card-prerequisites", unmet: ["repo_v2"], ...systemEvent });
      expect(getBaseCardContext(missingRepo)).toMatchObject({ title: "Custom title", lifecycle: "loading", unmetCardPrerequisites: ["repo_v2"] });
      expect(getBaseCardContext(protoReducer(missingRepo, { type: "check-prerequisites", ...systemEvent }))).toMatchObject({ title: "Custom title", lifecycle: "blocked" });
    }
  });

  it("shows a loading layout instead of blocked or interactive content while checking", async () => {
    vi.useFakeTimers();
    const store = createAppContext();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => root.render(<ProtoCardHarness store={store} />));
      await expandProtoCard(container);
      const content = container.querySelector("#card-content-proto_card");
      expect(container.querySelector("#card-title-proto_card")?.textContent).toContain("Checking prerequisites...");
      expect(container.querySelector("#card-title-proto_card")?.textContent).toContain("ProtoCard");
      expect(content?.querySelector('[role="status"]')?.textContent).toBe("Loading...");
      expect(content?.querySelector(".MuiCircularProgress-root")).not.toBeNull();
      expect(content?.textContent).not.toContain("force unlock");
      expect(content?.querySelector('[aria-label="Lifecycle diagram"]')).toBeNull();
    } finally {
      await act(async () => root.unmount());
      container.remove();
      vi.useRealTimers();
    }
  });

  it("offers force unlock when a card prerequisite blocks the card", async () => {
    vi.useFakeTimers();
    const store = createAppContext();
    publishGithubLogin(store, "complete", "signed-in");
    publishRepo(store, "ready");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      await act(async () => root.render(<ProtoCardHarness store={store} />));
      await expandProtoCard(container);
      await act(async () => vi.advanceTimersByTime(2000));
      await setPrerequisite(container, 0, "repo_v2");
      await act(async () => vi.advanceTimersByTime(2000));
      expect(container.textContent).toContain("repo_v2");
      expect(container.querySelector('input[type="checkbox"]')).toBeNull();
      const unlock = container.querySelector<HTMLButtonElement>("button.MuiLink-root");
      expect(unlock).not.toBeNull();
      await act(async () => unlock?.click());
      expect(container.textContent).toContain("This card is force-unlocked; its prerequisites are still incomplete.");
      const undo = [...container.querySelectorAll<HTMLButtonElement>("button.MuiLink-root")]
        .find((button) => button.textContent?.includes("Click to undo"));
      await act(async () => undo?.click());
      expect(container.textContent).toContain("The following prerequisites are incomplete");
      await act(async () => publishRepo(store, "complete"));
      await act(async () => vi.advanceTimersByTime(2000));
      expect(currentProtoCard(store)?.currentBaseCardStatus).toBe("ready");
      expect(container.textContent).not.toContain("This card is force-unlocked;");
    } finally {
      await act(async () => root.unmount());
      container.remove();
      vi.useRealTimers();
    }
  });

  it("restarts the loading delay when prerequisites change and cancels it on unmount", async () => {
    vi.useFakeTimers();
    const container = document.createElement("div");
    const root = createRoot(container);
    let latest: UseProtoCard | undefined;
    function Harness() {
      const card = useProtoCard(appStore);
      useLayoutEffect(() => { latest = card; }, [card]);
      return null;
    }

    try {
      await act(async () => root.render(<Harness />));
      await act(async () => appStore.update("repo_v2", { title: "Repo", currentBaseCardStatus: "ready", currentStatus: "ready", githubRepository: null }));
      await act(async () => vi.advanceTimersByTime(1500));
      await act(async () => latest?.dispatch({ type: "card-prerequisite", index: 0, cardId: "repo_v2", correlationId }));
      await act(async () => vi.advanceTimersByTime(1999));
      expect(latest?.baseCardContext.lifecycle).toBe("loading");
      await act(async () => vi.advanceTimersByTime(1));
      expect(latest?.baseCardContext.lifecycle).toBe("blocked");
      await act(async () => latest?.dispatch({ type: "card-prerequisite", index: 0, cardId: "", correlationId }));
      expect(latest?.baseCardContext.lifecycle).toBe("loading");
      await act(async () => root.unmount());
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      await act(async () => root.unmount());
      vi.useRealTimers();
    }
  });

  it("checks both editable card IDs against live completion and reacts to changes", async () => {
    vi.useFakeTimers();
    const store = createAppContext();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    async function selectPrerequisite(index: number, value: string) {
      await setPrerequisite(container, index, value);
      expect(currentProtoCard(store)?.currentBaseCardStatus).toBe("loading");
      expect(container.querySelector("#proto-card-prerequisites")).toBeNull();
      expect(container.querySelectorAll("select")).toHaveLength(0);
    }
    async function openPrerequisites() {
      const toggle = container.querySelector<HTMLButtonElement>('[aria-controls="proto-card-prerequisites"]');
      expect(toggle).not.toBeNull();
      if (toggle?.getAttribute("aria-expanded") === "false") await act(async () => toggle.click());
    }
    try {
      publishGithubLogin(store, "complete", "signed-in");
      publishRepo(store, "ready");
      publishProto(store, "complete");
      await act(async () => root.render(<ProtoCardHarness store={store} />));
      await expandProtoCard(container);
      await act(async () => vi.advanceTimersByTime(2000));
      const panel = container.querySelector("#proto-card-prerequisites")!;
      expect(container.querySelectorAll("select")).toHaveLength(2);
      expect(panel.querySelectorAll("select")).toHaveLength(2);
      expect(panel.querySelector('input[type="checkbox"]')).toBeNull();
      expect([...panel.querySelectorAll("button")].find((button) => button.textContent === "Block")).toBeUndefined();
      const prerequisiteSelect = panel.querySelector<HTMLSelectElement>("select")!;
      expect([...prerequisiteSelect.options].map((option) => option.value)).toContain("github_login_v2");
      expect([...prerequisiteSelect.options].map((option) => option.value)).toContain("repo_v2");
      expect([...prerequisiteSelect.options].map((option) => option.value)).not.toContain("unknown_card");
      expect([...prerequisiteSelect.options].map((option) => option.value)).not.toContain("proto_card");
      await selectPrerequisite(0, "github_login_v2");
      await act(async () => vi.advanceTimersByTime(2000));
      expect(currentProtoCard(store)?.currentBaseCardStatus).toBe("ready");
      await selectPrerequisite(1, "repo_v2");
      await act(async () => vi.advanceTimersByTime(2000));
      expect(currentProtoCard(store)).toMatchObject({ currentBaseCardStatus: "blocked" });
      expect(container.textContent).toContain("repo_v2");
      await act(async () => publishRepo(store, "complete"));
      expect(currentProtoCard(store)?.currentBaseCardStatus).toBe("loading");
      await act(async () => vi.advanceTimersByTime(2000));
      expect(currentProtoCard(store)?.currentBaseCardStatus).toBe("ready");
      await act(async () => publishGithubLogin(store, "error", "expired"));
      expect(currentProtoCard(store)?.currentBaseCardStatus).toBe("loading");
      await act(async () => vi.advanceTimersByTime(2000));
      expect(currentProtoCard(store)).toMatchObject({ currentBaseCardStatus: "blocked" });
      expect(container.querySelectorAll("select")).toHaveLength(0);
      await act(async () => container.querySelector<HTMLButtonElement>("button.MuiLink-root")?.click());
      await openPrerequisites();
      const selects = container.querySelectorAll<HTMLSelectElement>("select");
      expect([...selects[0].options].map((option) => option.value)).not.toContain("unknown_card");
      expect([...selects[0].options].map((option) => option.value)).not.toContain("proto_card");
      await setPrerequisite(container, 0, "repo_v2");
      await act(async () => vi.advanceTimersByTime(2000));
      expect(currentProtoCard(store)?.currentBaseCardStatus).toBe("ready");
    } finally {
      await act(async () => root.unmount());
      container.remove();
      vi.useRealTimers();
    }
  });

  it.each(["action", "commit"] as const)("cancels the loading check after transitioning to %s", async (lifecycle) => {
    vi.useFakeTimers();
    const container = document.createElement("div");
    const root = createRoot(container);
    let latest: UseProtoCard | undefined;
    function Harness() {
      const card = useProtoCard(appStore);
      useLayoutEffect(() => { latest = card; }, [card]);
      return null;
    }

    try {
      await act(async () => root.render(<Harness />));
      await act(async () => latest?.dispatch({ type: "transition", lifecycle, correlationId }));
      expect(latest?.baseCardContext.lifecycle).toBe(lifecycle);
      expect(vi.getTimerCount()).toBe(0);
      await act(async () => vi.advanceTimersByTime(2000));
      expect(latest?.baseCardContext.lifecycle).toBe(lifecycle);
    } finally {
      await act(async () => root.unmount());
      vi.useRealTimers();
    }
  });

  it("expands panels for outstanding work, completed results, and card-result errors", async () => {
    vi.useFakeTimers();
    const store = createAppContext();
    const container = document.createElement("div");
    const root = createRoot(container);
    const expanded = (name: string) => container.querySelector(`[aria-controls="proto-card-${name}"]`)?.getAttribute("aria-expanded");
    async function transition(label: string) {
      const button = [...container.querySelectorAll<HTMLButtonElement>('[aria-label="Actions"] button')]
        .find((button) => button.textContent === label)!;
      await act(async () => button.click());
    }
    try {
      await act(async () => root.render(<ProtoCardHarness store={store} />));
      await expandProtoCard(container);
      await act(async () => vi.advanceTimersByTime(2000));
      expect(expanded("prerequisites")).toBe("true");
      expect(expanded("results")).toBe("false");
      await transition("Action");
      expect(expanded("prerequisites")).toBe("false");
      await transition("Commit");
      expect(expanded("results")).toBe("true");
      expect(container.querySelector("#proto-card-results")?.textContent).toContain("Results will be shown here...");
      await act(async () => container.querySelector<HTMLButtonElement>('[aria-controls="proto-card-results"]')!.click());
      expect(expanded("results")).toBe("false");
      await transition("Complete");
      expect(expanded("results")).toBe("true");
      await transition("Loading");
      await act(async () => vi.advanceTimersByTime(2000));
      expect(expanded("results")).toBe("false");
      await transition("Error");
      expect(expanded("results")).toBe("true");
    } finally {
      await act(async () => root.unmount());
      vi.useRealTimers();
    }
  });

  it("uses a separate W3C correlation ID for each action and system check", async () => {
    vi.useFakeTimers();
    const reducer = vi.spyOn(protoMachine, "reducer");
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(<ProtoCardHarness store={createAppContext()} />));
      await expandProtoCard(container);
      await act(async () => vi.advanceTimersByTime(2000));
      for (const label of ["Action", "Commit"]) {
        const button = [...container.querySelectorAll<HTMLButtonElement>('[aria-label="Actions"] button')]
          .find((item) => item.textContent === label)!;
        await act(async () => button.click());
      }
      const events = reducer.mock.calls.map(([, event]) => event);
      const actions = events.filter((event) => event.type === "transition");
      const checks = events.filter((event) => event.type === "check-prerequisites");
      expect(new Set(actions.map((event) => event.correlationId)).size).toBe(2);
      expect(checks.length).toBeGreaterThan(0);
      for (const event of [...actions, ...checks]) expect(event.correlationId).toMatch(/^[0-9a-f]{32}$/);
      expect(checks.every((event) => event.systemInitiated)).toBe(true);
    } finally {
      await act(async () => root.unmount());
      reducer.mockRestore();
      vi.useRealTimers();
    }
  });

  it("propagates a prerequisite edit's correlation ID into its follow-up check", async () => {
    vi.useFakeTimers();
    const reducer = vi.spyOn(protoMachine, "reducer");
    const store = createAppContext();
    publishRepo(store, "complete");
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(<ProtoCardHarness store={store} />));
      await expandProtoCard(container);
      await act(async () => vi.advanceTimersByTime(2000));
      await setPrerequisite(container, 0, "repo_v2");
      await act(async () => vi.advanceTimersByTime(2000));
      const events = reducer.mock.calls.map(([, event]) => event);
      const edit = events.find((event) => event.type === "card-prerequisite");
      expect(edit?.correlationId).toMatch(/^[0-9a-f]{32}$/);
      expect(events).toContainEqual(expect.objectContaining({
        type: "check-prerequisites", correlationId: edit?.correlationId, systemInitiated: false,
      }));
    } finally {
      await act(async () => root.unmount());
      reducer.mockRestore();
      vi.useRealTimers();
    }
  });

  it("uses a new system correlation ID when a dependency changes during a user-initiated check", async () => {
    vi.useFakeTimers();
    const reducer = vi.spyOn(protoMachine, "reducer");
    const store = createAppContext();
    publishRepo(store, "complete");
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(<ProtoCardHarness store={store} />));
      await expandProtoCard(container);
      await act(async () => vi.advanceTimersByTime(2000));
      await setPrerequisite(container, 0, "repo_v2");
      await act(async () => publishRepo(store, "ready"));
      await act(async () => vi.advanceTimersByTime(2000));
      const events = reducer.mock.calls.map(([, event]) => event);
      const edit = events.find((event) => event.type === "card-prerequisite");
      const sync = events.filter((event) => event.type === "sync-card-prerequisites").at(-1);
      expect(sync).toMatchObject({ systemInitiated: true, unmet: ["repo_v2"] });
      expect(sync?.correlationId).toMatch(/^[0-9a-f]{32}$/);
      expect(sync?.correlationId).not.toBe(edit?.correlationId);
      expect(events).toContainEqual(expect.objectContaining({
        type: "check-prerequisites", correlationId: sync?.correlationId, systemInitiated: true,
      }));
    } finally {
      await act(async () => root.unmount());
      reducer.mockRestore();
      vi.useRealTimers();
    }
  });

  it.each(["unknown", "safe"] as const)("isolates a section render failure and logs the %s error safely", async (kind) => {
    vi.useFakeTimers();
    const trackException = vi.fn();
    const monitor = vi.mocked(getAppInsights);
    const previousMonitor = monitor.getMockImplementation();
    monitor.mockReturnValue(Object.assign(new ApplicationInsights({ config: {} }), { trackException }));
    const error = kind === "safe"
      ? new protoMachine.InvalidTransitionError("ready", "commit", correlationId)
      : new Error("sensitive-example");
    const OriginalPanel = collapsiblePanel.default;
    const panel = vi.spyOn(collapsiblePanel, "default").mockImplementation((props) => {
      if (props.label === "Prerequisites") throw error;
      return <OriginalPanel {...props} />;
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(<ProtoCardHarness store={createAppContext()} />));
      await expandProtoCard(container);
      await act(async () => vi.advanceTimersByTime(2000));
      expect(container.textContent).toContain("Error in Prerequisites");
      expect(container.textContent).not.toContain("sensitive-example");
      expect(container.querySelector('[aria-label="Actions"]')).not.toBeNull();
      expect(container.querySelector('[aria-controls="proto-card-results"]')).not.toBeNull();
      const diagnostic = logged.mock.calls.find(([message]) => message === "[ProtoCard Prerequisites]");
      expect(diagnostic?.[2]).toMatchObject({
        section: "Prerequisites",
        systemInitiated: kind === "unknown",
        error: kind === "safe" ? error : { name: "UnexpectedError" },
      });
      if (kind === "safe") expect(diagnostic?.[2].error).toBe(error);
      else expect(JSON.stringify(diagnostic?.[2])).not.toContain("sensitive-example");
      expect(trackException).toHaveBeenCalledWith(expect.objectContaining({
        exception: kind === "safe" ? error : expect.objectContaining({ message: "ProtoCard render error" }),
        properties: expect.objectContaining({ cardId: "proto_card", section: "Prerequisites", systemInitiated: kind === "unknown" }),
      }));
    } finally {
      await act(async () => root.unmount());
      panel.mockRestore();
      logged.mockRestore();
      if (previousMonitor) monitor.mockImplementation(previousMonitor);
      vi.useRealTimers();
    }
  });

  it("isolates entrypoint failures even when telemetry cannot be recorded", async () => {
    const hook = vi.spyOn(protoHook, "useProtoCard").mockImplementation(() => {
      throw new Error("sensitive-example");
    });
    const monitor = vi.mocked(getAppInsights);
    const previousMonitor = monitor.getMockImplementation();
    monitor.mockImplementation(() => { throw new Error("telemetry failure"); });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(
        <><ProtoCardHarness store={createAppContext({}, true)} /><span>Other content</span></>,
      ));
      expect(container.textContent).toContain("Error in ProtoCard");
      expect(container.textContent).toContain("Other content");
      expect(container.textContent).not.toContain("sensitive-example");
      expect(logged).toHaveBeenCalledWith(
        "[ProtoCard] Could not record failure telemetry.",
        expect.objectContaining({ correlationId: expect.stringMatching(/^[0-9a-f]{32}$/) }),
      );
    } finally {
      await act(async () => root.unmount());
      hook.mockRestore();
      logged.mockRestore();
      if (previousMonitor) monitor.mockImplementation(previousMonitor);
    }
  });

  it("reports a synchronous action failure without exposing its details", async () => {
    vi.useFakeTimers();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => root.render(<ProtoCardHarness store={createAppContext()} />));
      await expandProtoCard(container);
      await act(async () => vi.advanceTimersByTime(2000));
      const random = vi.spyOn(crypto, "randomUUID").mockImplementationOnce(() => { throw new Error("sensitive-example"); });
      const button = [...container.querySelectorAll<HTMLButtonElement>('[aria-label="Actions"] button')]
        .find((item) => item.textContent === "Action")!;
      try {
        await act(async () => button.click());
        expect(container.textContent).toContain("An unexpected error occurred");
        expect(container.textContent).not.toContain("sensitive-example");
        const diagnostic = logged.mock.calls.find(([message]) => message === "[ProtoCard ActionContent]");
        expect(diagnostic?.[2]).toMatchObject({ systemInitiated: false, error: { name: "UnexpectedError" } });
      } finally {
        random.mockRestore();
      }
    } finally {
      await act(async () => root.unmount());
      logged.mockRestore();
      vi.useRealTimers();
    }
  });

});
