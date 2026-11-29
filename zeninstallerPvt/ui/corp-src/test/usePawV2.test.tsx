/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppContext } from "../appContext";
import { usePawImageV2 } from "../cards/PawImageV2/usePawImageV2";
import { usePawDeployV2 } from "../cards/PawDeployV2/usePawDeployV2";
import { cardId as imageCardId, initialCardContext as imageInitial, initialState as imageInitialState, reducer as imageReducer } from "../cards/PawImageV2/stateMachine";
import { cardId as deployCardId, initialCardContext as deployInitial, initialState as deployInitialState, reducer as deployReducer } from "../cards/PawDeployV2/stateMachine";

const runtimeHook = vi.hoisted(() => vi.fn());

vi.mock("../hooks/util/usePrivAvdDeployV2", () => ({
  usePrivAvdDeployV2: runtimeHook,
}));

function runtime(overrides: Record<string, unknown> = {}) {
  return {
    deployment: {
      done: false,
      status: "idle",
      summary: "Not deployed",
      report: null,
      deploying: false,
      error: null,
      terminal: {},
      deploy: vi.fn(),
    },
    variables: {
      values: {},
      loading: false,
      refreshing: false,
      error: false,
      onRefresh: vi.fn(),
      onConfirmed: vi.fn(),
      api: null,
      target: null,
    },
    selectedEnv: null,
    fetchLog: vi.fn(),
    ...overrides,
  };
}

describe("Paw V2 cards", () => {
  let appStore: ReturnType<typeof createAppContext>;

  beforeEach(() => {
    runtimeHook.mockReturnValue(runtime());
    appStore = createAppContext();
  });

  it("PawImageV2 returns the exact card result shape and publishes ready", async () => {
    appStore.update("avd_gallery_v2", {
      title: "PAW image gallery",
      prerequisiteIds: [],
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
    });
    let card: ReturnType<typeof usePawImageV2> | undefined;
    function Harness() {
      card = usePawImageV2(appStore);
      return null;
    }
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(Object.keys(card ?? {})).toEqual(["baseCardContext", "privateContext"]);
    expect(card?.baseCardContext).toMatchObject({ cardId: imageCardId, lifecycle: "ready", done: false });
    expect(appStore.getSnapshot().cards.paw_image_v2).toMatchObject({ initialised: true, currentBaseCardStatus: "ready" });
    await act(async () => root.unmount());
  });

  it("PawImageV2 stays blocked until the gallery is complete", async () => {
    appStore.update("avd_gallery_v2", {
      title: "PAW image gallery",
      prerequisiteIds: [],
      currentBaseCardStatus: "ready",
      currentStatus: "idle",
    });
    let card: ReturnType<typeof usePawImageV2> | undefined;
    function Harness() {
      card = usePawImageV2(appStore);
      return null;
    }
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(card?.baseCardContext).toMatchObject({ lifecycle: "blocked" });
    expect(card?.baseCardContext.unmetCardPrerequisites).toContain("avd_gallery_v2");
    await act(async () => root.unmount());
  });

  it("PawDeployV2 returns the exact card result shape and stays blocked until the image is complete", async () => {
    appStore.update("paw_image_v2", {
      title: "PAW golden image",
      prerequisiteIds: ["avd_gallery_v2"],
      currentBaseCardStatus: "ready",
      currentStatus: "ready",
    });
    let card: ReturnType<typeof usePawDeployV2> | undefined;
    function Harness() {
      card = usePawDeployV2(appStore);
      return null;
    }
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(Object.keys(card ?? {})).toEqual(["baseCardContext", "privateContext"]);
    expect(card?.baseCardContext).toMatchObject({ cardId: deployCardId, lifecycle: "blocked" });
    expect(appStore.getSnapshot().cards.paw_deploy_v2).toMatchObject({ initialised: true, currentBaseCardStatus: "blocked" });
    await act(async () => root.unmount());
  });

  it("PawDeployV2 publishes complete only after deployment succeeds", async () => {
    appStore.update("avd_gallery_v2", {
      title: "PAW image gallery",
      prerequisiteIds: [],
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
    });
    appStore.update("paw_image_v2", {
      title: "PAW golden image",
      prerequisiteIds: ["avd_gallery_v2"],
      currentBaseCardStatus: "complete",
      currentStatus: "complete",
    });
    runtimeHook.mockReturnValue(runtime({
      deployment: {
        done: true,
        status: "complete",
        summary: "Deployed",
        report: null,
        deploying: false,
        error: null,
        terminal: {},
        deploy: vi.fn(),
      },
    }));
    let card: ReturnType<typeof usePawDeployV2> | undefined;
    function Harness() {
      card = usePawDeployV2(appStore);
      return null;
    }
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Harness />));
    expect(card?.baseCardContext).toMatchObject({ lifecycle: "complete", done: true, summary: "Deployed" });
    await act(async () => root.unmount());
  });

  it("Paw V2 state machines sync prerequisites and retain public context", () => {
    const blockedImage = imageReducer(imageInitialState, { type: "sync", lifecycle: "blocked", unmetCardPrerequisites: ["avd_gallery_v2"] });
    expect(blockedImage.baseCardContext).toMatchObject({ ...imageInitial, unmetCardPrerequisites: ["avd_gallery_v2"] });
    const readyImage = imageReducer(blockedImage, { type: "sync", lifecycle: "ready", unmetCardPrerequisites: [] });
    expect(readyImage.baseCardContext.unmetCardPrerequisites).toEqual([]);

    const blockedDeploy = deployReducer(deployInitialState, { type: "sync", lifecycle: "blocked", unmetCardPrerequisites: ["paw_image_v2"] });
    expect(blockedDeploy.baseCardContext).toMatchObject({ ...deployInitial, unmetCardPrerequisites: ["paw_image_v2"] });
    expect(deployReducer(blockedDeploy, { type: "sync", lifecycle: "ready", unmetCardPrerequisites: [] }).lifecycle).toBe("ready");
  });
});
