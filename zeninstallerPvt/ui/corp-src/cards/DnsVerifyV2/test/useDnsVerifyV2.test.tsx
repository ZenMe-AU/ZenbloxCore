/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@mui/material";
import { afterEach, beforeEach, expect, it, vi, type MockInstance } from "vitest";
import { findDnsZone } from "../../../api/azureArm";
import { getEntraDomain, setPrimaryEntraDomain, verifyEntraDomain } from "../../../api/azureGraph";
import { createAppContext } from "../../../appContext";
import theme from "../../../theme";
import DnsVerifyV2 from "../DnsVerifyV2";
import { cardId } from "../stateMachine";
import { useDnsVerifyV2, type UseDnsVerifyV2 } from "../useDnsVerifyV2";

vi.mock("../../../api/azureArm", async (importOriginal) => ({
  ...await importOriginal<object>(),
  findDnsZone: vi.fn(async () => ({ nameServers: ["ns1.azure-dns.com", "ns2.azure-dns.net"], txtValues: [] })),
}));
vi.mock("../../../api/azureGraph", async (importOriginal) => ({
  ...await importOriginal<object>(),
  getEntraDomain: vi.fn(async () => ({ id: "acme.example", isVerified: false, isDefault: false })),
  verifyEntraDomain: vi.fn(),
  setPrimaryEntraDomain: vi.fn(async () => {}),
  listVerifiedDomains: vi.fn(async () => []),
}));
vi.mock("../../../config/azureConfig", async (importOriginal) => ({ ...await importOriginal<object>(), AZURE_CLIENT_ID: "this-app" }));
// The DNS domain comes from the GitHub environment's variables.
const githubVariables = vi.hoisted(() => ({ values: { DNS: "acme.example" } as Record<string, string>, loading: false }));
vi.mock("../../../hooks/useGithubVariablesV2", () => ({
  useGithubVariablesV2: () => ({ values: githubVariables.values, loading: githubVariables.loading, target: null }),
}));

async function render(store: ReturnType<typeof createAppContext>) {
  let latest: UseDnsVerifyV2 | undefined;
  const states: string[] = [];
  function Harness() {
    latest = useDnsVerifyV2(store);
    states.push(latest.baseCardContext.stateMachine!.currentState);
    return null;
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  return { card: () => latest!, states, unmount: () => act(async () => root.unmount()) };
}

function completePrerequisites(store: ReturnType<typeof createAppContext>, hostingStatus: "complete" | "ready" = "complete") {
  const complete = { currentBaseCardStatus: "complete", currentStatus: "complete" } as const;
  store.update("azure_login_v2", { ...complete, title: "Azure login 2", azureTenantId: "tenant", azureAccount: { homeAccountId: "home", tenantId: "tenant" } as never });
  store.update("repo_v2", { ...complete, title: "Repo 2", githubRepository: { account: { login: "org", id: 1 }, repository: { id: 2, name: "repo" }, environment: { id: 3, name: "dev" } } as never });
  store.update("azure_subscription_v2", { ...complete, title: "Subscription 2", azureSubscription: { id: "sub", displayName: "Sub", tenantId: "tenant" } });
  store.update("core_infra_v2", { currentBaseCardStatus: hostingStatus, currentStatus: hostingStatus, title: "Private hosting environment 2" });
}

// Every move the derived lifecycle makes in any test is one the state graph lists.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  vi.clearAllMocks();
  warn = vi.spyOn(console, "warn");
});
afterEach(() => {
  const offGraph = warn.mock.calls.filter(([message]) => String(message).includes("is not in stateGraph"));
  warn.mockRestore();
  expect(offGraph).toEqual([]);
});

it("returns the two-key card shape and stays blocked until the hosting card is complete", async () => {
  const store = createAppContext();
  completePrerequisites(store, "ready");
  const { card, unmount } = await render(store);
  try {
    expect(Object.keys(card())).toEqual(["baseCardContext", "privateContext"]);
    expect(card().baseCardContext).toMatchObject({ cardId, lifecycle: "blocked" });
    expect(card().baseCardContext.unmetCardPrerequisites).toEqual(["core_infra_v2"]);
    expect(card().privateContext.canVerify).toBe(false);
    expect(getEntraDomain).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it("shows the zone's name servers, waits for propagation, then verifies and sets the optional primary domain", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const { card, states, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.stateMachine?.currentState).toBe("unverified"));
    expect(states).toContain("checking");
    await vi.waitFor(() => expect(card().privateContext.nameServers).toEqual(["ns1.azure-dns.com", "ns2.azure-dns.net"]));
    expect(findDnsZone).toHaveBeenCalledWith(expect.anything(), "sub", "acme.example", "tenant");
    expect(card().privateContext).toMatchObject({ canVerify: true, canSetPrimary: false, primaryState: "blocked" });

    // Graph answers, but the registrar's change hasn't reached Microsoft yet.
    vi.mocked(verifyEntraDomain).mockResolvedValueOnce({ id: "acme.example", isVerified: false, isDefault: false });
    await act(async () => card().privateContext.verify());
    expect(card().baseCardContext).toMatchObject({ summary: "Awaiting DNS propagation" });
    expect(card().privateContext.verifyState).toBe("awaitingPropagation");

    // Graph answers when the test says, so the card is seen verifying in between.
    type Domain = Awaited<ReturnType<typeof verifyEntraDomain>>;
    let answer: (domain: Domain) => void = () => {};
    vi.mocked(verifyEntraDomain).mockImplementationOnce(() => new Promise<Domain>((resolve) => { answer = resolve; }));
    let verified: Promise<void> | undefined;
    await act(async () => { verified = card().privateContext.verify(); });
    expect(card().baseCardContext).toMatchObject({ lifecycle: "action", summary: "Verifying domain…" });
    expect(card().privateContext.canVerify).toBe(false);
    await act(async () => {
      answer({ id: "acme.example", isVerified: true, isDefault: false });
      await verified;
    });

    expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "Verified · acme.example" });
    expect(card().privateContext).toMatchObject({ nameServers: ["ns1.azure-dns.com", "ns2.azure-dns.net"], canVerify: false, canSetPrimary: true, primaryState: "optional" });
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "complete" });

    // Primary is read back from Graph after the change.
    vi.mocked(getEntraDomain).mockResolvedValueOnce({ id: "acme.example", isVerified: true, isDefault: true });
    await act(async () => card().privateContext.setPrimary());
    expect(setPrimaryEntraDomain).toHaveBeenCalledWith(expect.anything(), "acme.example", "tenant");
    expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "Verified · Primary domain" });
    expect(card().privateContext.primaryState).toBe("primary");
  } finally {
    await unmount();
  }
});

it("links to the selected domain's GoDaddy DNS settings", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const container = document.createElement("div");
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><DnsVerifyV2 appCtx={store} /></ThemeProvider></QueryClientProvider>));
    await act(async () => container.querySelector<HTMLButtonElement>(`#card-title-${cardId} button`)?.click());
    await vi.waitFor(() => expect(container.querySelector('a[aria-label="Open GoDaddy DNS settings (opens in new tab)"]')?.getAttribute("href"))
      .toBe("https://dcc.godaddy.com/control/portfolio/acme.example/settings?tab=dns"));
  } finally {
    await act(async () => root.unmount());
  }
});

it("reads the domain from GitHub and keeps checking until the variables load", async () => {
  githubVariables.loading = true;
  githubVariables.values = {};
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    expect(card().baseCardContext.stateMachine?.currentState).toBe("checking");
    expect(card().privateContext.canVerify).toBe(false);
    expect(getEntraDomain).not.toHaveBeenCalled();
  } finally {
    await unmount();
    githubVariables.loading = false;
    githubVariables.values = { DNS: "Acme.Example" };
  }
});

it("is complete straight from the check when Graph already has the domain verified", async () => {
  vi.mocked(getEntraDomain).mockResolvedValueOnce({ id: "acme.example", isVerified: true, isDefault: false });
  const store = createAppContext();
  completePrerequisites(store);
  const { card, states, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
    expect(states).toContain("checking");
    expect(states).not.toContain("unverified");
    await vi.waitFor(() => expect(card().privateContext.nameServers).toEqual(["ns1.azure-dns.com", "ns2.azure-dns.net"]));
  } finally {
    await unmount();
  }
});

it("keeps Verify available with the reason when a verify fails", async () => {
  vi.mocked(verifyEntraDomain).mockRejectedValueOnce(new Error("400 Bad Request"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.canVerify).toBe(true));
    await act(async () => card().privateContext.verify());
    expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Domain verification failed" });
    expect(card().privateContext).toMatchObject({ verifyState: "failed", canVerify: true });
    expect(card().privateContext.verifyError).toMatch(/registrar's NS records/);
  } finally {
    await unmount();
  }
});
