/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext, SensitiveToken } from "../appContext";
import { useAvdGalleryV2 } from "../cards/AvdGalleryV2/useAvdGalleryV2";
import { coreInfraCardId, initialCardContext, initialState, reducer, repoCardId } from "../cards/AvdGalleryV2/stateMachine";
import { checkPrerequisites } from "../components/useBaseCard";

const { deploymentHook, variablesHook } = vi.hoisted(() => ({
  deploymentHook: vi.fn(),
  variablesHook: vi.fn(),
}));

vi.mock("../hooks/util/usePrivAvdDeploy", () => ({
  usePrivAvdDeploy: deploymentHook,
}));

vi.mock("../hooks/useGithubVariablesV2", () => ({
  useGithubVariablesV2: variablesHook,
}));

describe("AvdGalleryV2", () => {
  let appStore: ReturnType<typeof createAppContext>;

  beforeEach(() => {
    deploymentHook.mockReturnValue({
      done: false,
      status: "idle",
      summary: "Not deployed",
      report: null,
      deploying: false,
      error: null,
      terminal: {},
      deploy: vi.fn(),
    });
    variablesHook.mockReturnValue({
      values: {},
      loading: false,
      refreshing: false,
      error: false,
      onRefresh: vi.fn(),
      onConfirmed: vi.fn(),
      api: null,
      target: null,
    });
    appStore = createAppContext();
    appStore.update("github_login_v2", {
      title: "GitHub Login 2",
      currentBaseCardStatus: "complete",
      currentStatus: "signed-in",
      githubAccount: { login: "example" },
      githubToken: new SensitiveToken("token"),
      githubMode: "direct",
    });
    appStore.update(repoCardId, {
      title: "Repository & environment 2",
      prerequisiteIds: ["github_login_v2"],
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
      githubRepository: {
        account: { id: 1, login: "example", type: "User", htmlUrl: "https://github.com/example" },
        repository: { id: 2, name: "repo", htmlUrl: "https://github.com/example/repo" },
        environment: { id: 3, name: "prod", settingsUrl: "https://github.com/example/repo/settings/environments/1" },
      },
    });
    appStore.update(coreInfraCardId, {
      title: "Private hosting environment 2",
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
    });
  });

  it("returns only the BaseCard and private contexts", async () => {
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(Object.keys(card ?? {})).toEqual(["baseCardContext", "privateContext"]);
    expect(card?.baseCardContext).toMatchObject({ cardId: "avd_gallery_v2", lifecycle: "ready" });
    expect(card?.baseCardContext.done).toBe(false);
    expect(appStore.getSnapshot().cards.avd_gallery_v2).toMatchObject({
      initialised: true,
      currentBaseCardStatus: "ready",
    });
    await act(async () => root.unmount());
  });

  it("shows action lifecycle while a re-deploy is running", async () => {
    deploymentHook.mockReturnValue({
      done: false,
      status: "loading",
      summary: "Deploying...",
      report: null,
      deploying: true,
      error: null,
      terminal: {},
      deploy: vi.fn(),
    });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(card?.baseCardContext).toMatchObject({
      lifecycle: "action",
      summary: "Deploying...",
    });
    await act(async () => root.unmount());
  });

  it("shows loading lifecycle while deployment variables load", async () => {
    variablesHook.mockReturnValue({
      values: {},
      loading: true,
      refreshing: false,
      error: false,
      onRefresh: vi.fn(),
      onConfirmed: vi.fn(),
      api: null,
      target: null,
    });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(card?.baseCardContext).toMatchObject({
      lifecycle: "loading",
      summary: "Loading deployment status...",
    });
    await act(async () => root.unmount());
  });

  it("shows an error lifecycle when GitHub variables fail to load", async () => {
    variablesHook.mockReturnValue({
      values: {},
      loading: false,
      refreshing: false,
      error: true,
      onRefresh: vi.fn(),
      onConfirmed: vi.fn(),
      api: null,
      target: null,
    });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(card?.baseCardContext).toMatchObject({
      lifecycle: "error",
      summary: "Couldn't load GitHub variables",
      done: false,
    });
    await act(async () => root.unmount());
  });

  it("uses the shared blocked lifecycle for unmet prerequisites", async () => {
    appStore.update(repoCardId, {
      title: "Repository & environment 2",
      prerequisiteIds: ["github_login_v2"],
      currentBaseCardStatus: "ready",
      currentStatus: "idle",
      githubRepository: null,
    });
    let card: ReturnType<typeof useAvdGalleryV2> | undefined;
    function Harness() {
      card = useAvdGalleryV2(appStore);
      return null;
    }

    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(card?.baseCardContext.lifecycle).toBe("blocked");
    expect(card?.baseCardContext.unmetCardPrerequisites).toContain(repoCardId);
    await act(async () => root.unmount());
  });

  it("waits for Private hosting environment 2 in AppContext", () => {
    appStore.update(coreInfraCardId, {
      title: "Private hosting environment 2",
      currentBaseCardStatus: "ready",
      currentStatus: "ready",
    });
    expect(checkPrerequisites(appStore.getSnapshot(), initialCardContext)).toEqual([coreInfraCardId]);
  });

  it("syncs prerequisite state without losing its public context", () => {
    const blocked = reducer(initialState, {
      type: "sync",
      lifecycle: "blocked",
      unmetCardPrerequisites: ["repo_v2"],
    });
    expect(blocked.lifecycle).toBe("blocked");
    expect(blocked.baseCardContext.unmetCardPrerequisites).toEqual(["repo_v2"]);

    const ready = reducer(blocked, {
      type: "sync",
      lifecycle: "ready",
      unmetCardPrerequisites: [],
    });
    expect(ready.lifecycle).toBe("ready");
    expect(ready.baseCardContext.prerequisiteIds).toEqual(["github_login_v2", "repo_v2", "core_infra_v2"]);
  });
});
