/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppContext } from "../../../appContext";
import theme from "../../../theme";
import AzureAppRegistrationCardV2 from "../AzureAppRegistrationCardV2";
import { initialCardContext } from "../stateMachine";
import { useAzureAppRegistrationV2, type UseAzureAppRegistrationV2 } from "../useAzureAppRegistrationCardV2";

vi.mock("../useAzureAppRegistrationCardV2", () => ({ useAzureAppRegistrationV2: vi.fn() }));

const store = createAppContext();
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let card: UseAzureAppRegistrationV2;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  card = {
    baseCardContext: { ...initialCardContext, lifecycle: "ready" },
    privateContext: {
      appContext: store.getSnapshot(),
      appName: "github-app",
      setAppName: vi.fn(),
      steps: [],
      running: false,
      runAllowed: true,
      run: vi.fn(async () => undefined),
      reset: vi.fn(),
      spClientId: "",
      rbacStatus: "unknown",
      rbacMissingRoles: [],
      rbacError: null,
      discoveryError: null,
      planClientIdMismatch: false,
      managementAccess: {
        status: "ready",
        error: null,
        failureKind: null,
        retry: vi.fn(),
        check: vi.fn<UseAzureAppRegistrationV2["privateContext"]["managementAccess"]["check"]>(),
        reportFailure: vi.fn(),
        missingRoles: null,
        missingEntra: null,
        unregisteredProviders: [],
        registeringProviders: false,
        registerProviders: vi.fn(),
        missingConsent: [],
        grantConsent: vi.fn(),
        needsElevation: false,
        elevated: false,
        elevating: false,
        elevateAccess: vi.fn(),
      },
      variables: {
        target: {
          account: { login: "org", id: 1, type: "Organization" },
          repository: { name: "repo" },
          environment: { name: "dev", settingsUrl: "https://github.com/org/repo/settings/environments" },
        },
        api: {
          fetchVariables: vi.fn(),
          createVariable: vi.fn(async () => undefined),
          updateVariable: vi.fn(async () => undefined),
          deleteVariable: vi.fn(async () => undefined),
          fetchLogArtifact: vi.fn(),
        },
        values: {},
        loading: false,
        refreshing: false,
        error: false,
        onRefresh: vi.fn(async () => undefined),
        onConfirmed: vi.fn((key, value) => {
          card.privateContext.variables.values = { ...card.privateContext.variables.values, [key]: value };
        }),
      },
      runClientId: null,
      autoSaveCounter: 0,
    },
  };
  vi.mocked(useAzureAppRegistrationV2).mockImplementation(() => card);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

async function renderCard() {
  await act(async () => root.render(
    <ThemeProvider theme={theme}><AzureAppRegistrationCardV2 appCtxStore={store} /></ThemeProvider>,
  ));
}

function panelToggle(name: "prerequisites" | "results") {
  return container.querySelector<HTMLButtonElement>(`[aria-controls="azure-app-registration-v2-${name}"]`)!;
}

async function openCard() {
  await renderCard();
  await act(async () => container.querySelector<HTMLButtonElement>("#card-title-azure_app_registration_v2 button")!.click());
}

it("places inputs in prerequisites and leaves pristine results collapsed without a missing-save warning", async () => {
  await openCard();
  expect(panelToggle("prerequisites").getAttribute("aria-expanded")).toBe("true");
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("false");
  const prerequisites = container.querySelector("#azure-app-registration-v2-prerequisites")!;
  expect(prerequisites.querySelector("input")?.value).toBe("github-app");
  const create = [...container.querySelectorAll("button")].find((button) => button.textContent === "Create app registration")!;
  expect(prerequisites.contains(create)).toBe(false);
  await act(async () => panelToggle("results").click());
  expect(container.textContent).not.toContain("not configured");
  expect(container.textContent).not.toContain("Unsaved change");
  expect(container.querySelector("#azure-app-registration-v2-results")?.textContent).toContain("Saved to GitHub");
  await act(async () => create.click());
  expect(card.privateContext.run).toHaveBeenCalledOnce();
});

it("keeps run output in actions and saves generated results even when the results panel was collapsed", async () => {
  await openCard();
  card.baseCardContext.lifecycle = "action";
  card.privateContext.running = true;
  card.privateContext.steps = [{ id: "app", label: "Create app registration", status: "running" }];
  await renderCard();
  expect(panelToggle("prerequisites").getAttribute("aria-expanded")).toBe("false");
  const results = container.querySelector("#azure-app-registration-v2-results")!;
  expect(results.textContent).not.toContain("Create app registration");
  expect(container.querySelector("#azure-app-registration-v2-prerequisites")?.textContent).not.toContain("Running...");
  expect(container.textContent).toContain("Running...");

  card.baseCardContext.lifecycle = "commit";
  card.privateContext.running = false;
  card.privateContext.steps = [{ id: "app", label: "Create app registration", status: "done", detail: "client-id" }];
  card.privateContext.runClientId = "client-id";
  card.privateContext.autoSaveCounter = 1;
  await renderCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
  expect(card.privateContext.variables.api?.createVariable).toHaveBeenCalledTimes(2);
  expect(card.privateContext.variables.values).toEqual({ AZURE_CLIENT_ID: "client-id", AZURE_PLAN_CLIENT_ID: "client-id" });

  card.baseCardContext.lifecycle = "complete";
  await renderCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
  expect(panelToggle("prerequisites").getAttribute("aria-expanded")).toBe("false");
  expect(container.textContent).toContain("Try again");
  expect(results.textContent).not.toContain("Try again");
  expect(results.querySelector<HTMLInputElement>("#variable-AZURE_CLIENT_ID")?.value).toBe("client-id");
});

it("opens access prerequisites on a new gap, permits manual toggling, and collapses once resolved", async () => {
  card.baseCardContext.lifecycle = "complete";
  await openCard();
  expect(panelToggle("prerequisites").getAttribute("aria-expanded")).toBe("false");
  card.baseCardContext.lifecycle = "error";
  card.privateContext.managementAccess.status = "error";
  card.privateContext.managementAccess.error = "Access check failed";
  await renderCard();
  expect(panelToggle("prerequisites").getAttribute("aria-expanded")).toBe("true");
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelector("#azure-app-registration-v2-prerequisites")?.textContent).toContain("Access check failed");
  await act(async () => panelToggle("prerequisites").click());
  await renderCard();
  expect(panelToggle("prerequisites").getAttribute("aria-expanded")).toBe("false");
  card.privateContext.managementAccess.status = "ready";
  card.privateContext.managementAccess.error = null;
  card.baseCardContext.lifecycle = "complete";
  await renderCard();
  expect(panelToggle("prerequisites").getAttribute("aria-expanded")).toBe("false");
});

it("distinguishes the app's Reader role from the operator's subscription access", async () => {
  card.privateContext.rbacStatus = "missing-role";
  card.privateContext.rbacMissingRoles = ["Reader"];
  card.privateContext.managementAccess.status = "error";
  card.privateContext.managementAccess.error = "Access check failed";
  await openCard();
  const results = container.querySelector("#azure-app-registration-v2-results")!;
  expect(results.textContent).toContain("The app is missing");
  expect(results.textContent).toContain("Reader");
  expect(results.textContent).toContain("Access control (IAM)");
  expect(results.textContent).not.toContain("Assign the roles in Microsoft Entra ID");
  expect(container.textContent).toContain("Global Administrator and organisation consent do not grant Azure subscription access");
  expect(container.textContent).not.toContain("Contributor or higher");
});

it("explains a missing GitHub link and offers a re-run", async () => {
  card.privateContext.rbacStatus = "missing-credential";
  card.privateContext.variables.values = { AZURE_CLIENT_ID: "client-id", AZURE_PLAN_CLIENT_ID: "client-id" };
  await openCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
  expect(container.querySelector("#azure-app-registration-v2-results")!.textContent).toContain("The app isn't linked to this GitHub repository and environment.");
  expect([...container.querySelectorAll("button")].map((button) => button.textContent)).toContain("Re-run app registration");
  expect(container.textContent).not.toContain("This replaces the saved Azure app IDs");
});

it("keeps unsaved results expanded and reports a real auto-save failure after a run", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(card.privateContext.variables.api!.createVariable).mockRejectedValue(new Error("GitHub unavailable"));
  try {
    await openCard();
    card.baseCardContext.lifecycle = "commit";
    card.privateContext.runClientId = "client-id";
    card.privateContext.autoSaveCounter = 1;
    await renderCard();
    expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
    const results = container.querySelector("#azure-app-registration-v2-results")!;
    expect(results.textContent).toContain("2 not configured");
    expect(results.textContent).toContain("Unsaved change");
    expect(results.querySelectorAll('[role="alert"][aria-label="Save failed"]')).toHaveLength(2);
    expect(card.privateContext.variables.values).toEqual({});
    expect(error).toHaveBeenCalledTimes(2);
  } finally {
    error.mockRestore();
  }
});

it("opens results needing repair without a run, and closes them after the saved configuration is fixed", async () => {
  card.privateContext.variables.values = { AZURE_CLIENT_ID: "client-id" };
  await openCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
  expect(container.querySelector("#azure-app-registration-v2-results")?.textContent).toContain("1 not configured");
  card.privateContext.variables.values = { AZURE_CLIENT_ID: "client-id", AZURE_PLAN_CLIENT_ID: "client-id" };
  await renderCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("false");

  card.privateContext.variables.error = true;
  await renderCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
  expect(container.querySelector("#azure-app-registration-v2-results")?.textContent).toContain("Couldn't load the saved GitHub variables");
});

it("opens already-complete results and reopens them on completion without overriding manual collapse in between", async () => {
  card.baseCardContext.lifecycle = "complete";
  card.privateContext.variables.values = { AZURE_CLIENT_ID: "client-id", AZURE_PLAN_CLIENT_ID: "client-id" };
  await openCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
  await act(async () => panelToggle("results").click());
  await renderCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("false");
  card.baseCardContext.lifecycle = "commit";
  card.privateContext.runClientId = "new-client-id";
  await renderCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
  await act(async () => panelToggle("results").click());
  card.privateContext.variables.values = { AZURE_CLIENT_ID: "new-client-id", AZURE_PLAN_CLIENT_ID: "new-client-id" };
  card.baseCardContext.lifecycle = "complete";
  await renderCard();
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe("true");
});

it.each(["step", "discovery", "result"] as const)("reveals the section owning a %s error", async (source) => {
  card.baseCardContext.lifecycle = "error";
  if (source === "step") {
    card.privateContext.steps = [{ id: "app", label: "Create app registration", status: "error", detail: "Creation failed" }];
  } else if (source === "discovery") {
    card.privateContext.discoveryError = "App lookup failed";
  } else {
    card.privateContext.rbacError = "Result verification failed";
  }
  await openCard();
  expect(panelToggle("prerequisites").getAttribute("aria-expanded")).toBe(String(source === "discovery"));
  expect(panelToggle("results").getAttribute("aria-expanded")).toBe(String(source === "result"));
  const results = container.querySelector("#azure-app-registration-v2-results")!;
  const prerequisites = container.querySelector("#azure-app-registration-v2-prerequisites")!;
  if (source === "step") {
    expect(container.textContent).toContain("Creation failed");
    expect(results.textContent).not.toContain("Creation failed");
    expect(prerequisites.textContent).not.toContain("Creation failed");
  } else if (source === "discovery") {
    expect(prerequisites.textContent).toContain("Failed to verify app registration");
  } else {
    expect(results.textContent).toContain("Failed to verify access roles");
  }
});
