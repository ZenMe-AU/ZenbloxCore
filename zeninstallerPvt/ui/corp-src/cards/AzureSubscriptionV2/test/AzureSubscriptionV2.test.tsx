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
import AzureSubscriptionV2 from "../AzureSubscriptionV2";
import { initialCardContext } from "../stateMachine";
import { useAzureSubscriptionV2, type UseAzureSubscriptionV2 } from "../useAzureSubscriptionV2";

vi.mock("../useAzureSubscriptionV2", () => ({ useAzureSubscriptionV2: vi.fn() }));

const store = createAppContext();
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let card: UseAzureSubscriptionV2;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const github = {
    account: { id: 1, login: "owner", type: "User" as const },
    repository: { name: "repo" },
    environment: { name: "TEST", settingsUrl: "https://github.com/owner/repo/settings/environments/TEST" },
  };
  card = {
    baseCardContext: { ...initialCardContext, lifecycle: "complete", stateMachine: { currentState: "saved" } },
    privateContext: {
      appContext: store.getSnapshot(), tenantId: "tenant-1",
      subscriptions: [{ id: "sub-1", displayName: "Subscription", tenantId: "tenant-1" }],
      subscriptionsLoaded: true, subscriptionsRefreshing: false, subscriptionsRefreshError: null,
      refreshSubscriptions: vi.fn(async () => undefined), selectedSubscriptionId: "sub-1",
      setSelectedSubscriptionId: vi.fn(), populateCount: 0, subsError: null, showAccessGuidance: false,
      github, populate: { AZURE_TENANT_ID: "tenant-1", AZURE_SUBSCRIPTION_ID: "sub-1", VITE_AZURE_TENANT_ID: "tenant-1" },
      differsFromGithub: false,
      variables: {
        target: github, api: { fetchVariables: vi.fn(), createVariable: vi.fn(), updateVariable: vi.fn(), deleteVariable: vi.fn(), fetchLogArtifact: vi.fn() },
        values: { AZURE_TENANT_ID: "tenant-1", AZURE_SUBSCRIPTION_ID: "sub-1", VITE_AZURE_TENANT_ID: "tenant-1" },
        loading: false, refreshing: false, error: false, onRefresh: vi.fn(async () => undefined), onConfirmed: vi.fn(),
      },
    },
  };
  vi.mocked(useAzureSubscriptionV2).mockImplementation(() => card);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

async function renderCard() {
  await act(async () => root.render(<ThemeProvider theme={theme}><AzureSubscriptionV2 appCtx={store} /></ThemeProvider>));
}

async function openCard() {
  await renderCard();
  await act(async () => container.querySelector<HTMLButtonElement>("#card-title-azure_subscription_v2 button")!.click());
}

function panel(name: "prerequisites" | "results") {
  return container.querySelector<HTMLButtonElement>(`[aria-controls="azure-subscription-v2-${name}"]`)!;
}

it("opens prerequisites for missing subscriptions without opening results", async () => {
  card.baseCardContext.lifecycle = "error";
  card.baseCardContext.stateMachine = { currentState: "error" };
  card.privateContext.selectedSubscriptionId = "";
  card.privateContext.subscriptions = [];
  card.privateContext.subsError = "No enabled subscriptions are available.";
  await openCard();
  expect(panel("prerequisites").getAttribute("aria-expanded")).toBe("true");
  expect(panel("results").getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelector("#azure-subscription-v2-prerequisites")?.textContent).toContain("No enabled subscriptions are available.");
  expect(container.querySelector("#azure-subscription-v2-results")?.textContent).not.toContain("No enabled subscriptions are available.");
  expect(container.querySelector('section[aria-label="Actions"]')).toBeNull();
});

it("keeps subscription selection in actions when prerequisites are collapsed", async () => {
  await openCard();
  expect(panel("prerequisites").getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelector('section[aria-label="Actions"] [role="combobox"]')).not.toBeNull();
  expect(container.querySelector('#azure-subscription-v2-prerequisites [role="combobox"]')).toBeNull();
});

it("opens completed results, respects manual collapse and reopens after completion", async () => {
  await openCard();
  expect(panel("prerequisites").getAttribute("aria-expanded")).toBe("false");
  expect(panel("results").getAttribute("aria-expanded")).toBe("true");
  await act(async () => panel("results").click());
  await renderCard();
  expect(panel("results").getAttribute("aria-expanded")).toBe("false");
  card.baseCardContext.lifecycle = "commit";
  card.privateContext.differsFromGithub = true;
  await renderCard();
  expect(panel("results").getAttribute("aria-expanded")).toBe("true");
  await act(async () => panel("results").click());
  card.baseCardContext.lifecycle = "complete";
  card.privateContext.differsFromGithub = false;
  await renderCard();
  expect(panel("results").getAttribute("aria-expanded")).toBe("true");
});

it("keeps drafts mounted and opens results for GitHub variable errors", async () => {
  await openCard();
  const input = container.querySelector<HTMLInputElement>("#variable-AZURE_SUBSCRIPTION_ID")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "draft");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => panel("results").click());
  expect(container.querySelector<HTMLInputElement>("#variable-AZURE_SUBSCRIPTION_ID")?.value).toBe("draft");
  card.privateContext.variables.error = true;
  await renderCard();
  expect(panel("results").getAttribute("aria-expanded")).toBe("true");
  expect(container.querySelector("#azure-subscription-v2-results")?.textContent).toContain("Couldn't load the saved GitHub variables.");
  expect(container.querySelector<HTMLInputElement>("#variable-AZURE_SUBSCRIPTION_ID")?.value).toBe("draft");
});
