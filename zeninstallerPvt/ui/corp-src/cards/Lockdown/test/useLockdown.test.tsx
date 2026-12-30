/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi, type MockInstance } from "vitest";
import { SensitiveToken, createAppContext, type SharedCard } from "../../../appContext";
import theme from "../../../theme";
import { collectConsentScopes } from "../../AzureLoginV2/consent";
import { AzureHttpError } from "../../../api/azureFetch";
import type { AuthorizationPolicy, AzureCall, BreakGlassAccount, Host, SavedAlert } from "../api";
import Lockdown from "../Lockdown";
import { cardAccess, type HostKey } from "../config";
import { alertQuery } from "../logic";
import { cardId } from "../stateMachine";
import { useLockdown, type UseLockdown } from "../useLockdown";

const { mocks, github } = vi.hoisted(() => ({
  github: { error: false, saved: true },
  mocks: {
    readHost: vi.fn(),
    connectHost: vi.fn(),
    closeHost: vi.fn(),
    readSecurityDefaults: vi.fn(),
    turnOffSecurityDefaults: vi.fn(),
    listEnabledPolicyIds: vi.fn(),
    turnOnPolicy: vi.fn(),
    readAuthorizationPolicy: vi.fn(),
    updateAuthorizationPolicy: vi.fn(),
    listBreakGlassAccounts: vi.fn(),
    readAlert: vi.fn(),
    writeAlert: vi.fn(),
    ensureEntraActions: vi.fn(),
    ensureCardResourceAccess: vi.fn(),
    hasScopeConsent: vi.fn(),
  },
}));

vi.mock("../../../api/azureGraph", () => mocks);
vi.mock("../api", () => mocks);
vi.mock("../../../hooks/useGithubVariablesV2", async (importOriginal) => ({
  ...await importOriginal<object>(),
  useGithubVariablesV2: () => ({ values: github.error || !github.saved ? {} : { TF_VAR_HOST_POOL_NAME: "corp-paw", SITE_STORAGE_ACCOUNT: "corpsite", VITE_API_URL: "https://corpapi.azurewebsites.net" }, loading: false, error: github.error, target: null }),
}));
vi.mock("../../../hooks/util/useAzureAccessCheck", async (importOriginal) => ({ ...await importOriginal<object>(), ensureCardResourceAccess: mocks.ensureCardResourceAccess }));
vi.mock("../../../auth/msal", async (importOriginal) => ({ ...await importOriginal<object>(), hasScopeConsent: mocks.hasScopeConsent }));

const POLICIES = [{ key: "blockLegacyAuthAllUsers", id: "legacy", name: "Block legacy authentication" }, { key: "blockOutsidePaw", id: "paw", name: "PrivilegedAccounts - block admin accounts" }];
// The checklist from top to bottom.
const ORDER = ["allowInvitesFrom", "allowedToCreateApps", "allowedToCreateSecurityGroups", "allowedToCreateTenants", "connect-site", "connect-api", "securityDefaults", "legacy", "breakGlassAlert", "close-site", "close-api", "paw"];
const max: BreakGlassAccount = { id: "max", userPrincipalName: "max@corp.com", mail: "max@mail.com", globalAdministrator: true };

// Every write, in order.
let written: string[];

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

async function render(store: ReturnType<typeof createAppContext>) {
  let latest: UseLockdown | undefined;
  function Harness() {
    latest = useLockdown(store);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<QueryClientProvider client={client()}><Harness /></QueryClientProvider>));
  const item = (key: string) => latest!.privateContext.groups!.flatMap((group) => group.items).find((candidate) => candidate.key === key)!;
  // Like ticking an item and confirming.
  const run = (key: string) => act(async () => latest!.privateContext.run(key));
  return { card: () => latest!, item, run, unmount: () => act(async () => root.unmount()) };
}

function firstCardsStore() {
  const store = createAppContext();
  const complete = { currentBaseCardStatus: "complete", currentStatus: "complete" } as const;
  store.update("azure_login_v2", { ...complete, title: "Azure Login", azureTenantId: "tenant-1", azureAccount: { homeAccountId: "home-1", tenantId: "tenant-1" } as never });
  store.update("azure_subscription_v2", { ...complete, title: "Azure subscription", azureSubscription: { id: "sub-1", displayName: "Sub", tenantId: "tenant-1" } });
  store.update("github_login_v2", { ...complete, title: "GitHub Login", githubToken: new SensitiveToken("t"), githubMode: "direct" } as never);
  store.update("repo_v2", { ...complete, title: "Repository & environment", githubRepository: { account: { login: "corp" }, repository: { name: "repo" }, environment: { id: 1, name: "prod" } } } as never);
  return store;
}

function readyStore(allowedAdminDevices = 1) {
  const store = firstCardsStore();
  const complete = { currentBaseCardStatus: "complete", currentStatus: "complete" } as const;
  store.update("core_infra_v2", { ...complete, title: "Private Zeninstaller environment", corpName: "corp", dnsName: "corp.com", location: "australiaeast" });
  store.update("paw_deploy_v2", { ...complete, title: "PAW Azure Virtual Desktop" });
  store.update("conditional_access_v2", { ...complete, title: "Conditional Access policies", conditionalAccessPolicies: POLICIES, allowedAdminDevices });
  return store;
}

// Every lifecycle move is in the state graph.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  vi.resetAllMocks();
  warn = vi.spyOn(console, "warn");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  written = [];
  github.error = false;
  github.saved = true;
  mocks.readHost.mockImplementation(async (_call: AzureCall, key: HostKey, name: string) => ({ key, name, id: name, connected: false, closed: false } satisfies Host));
  mocks.connectHost.mockImplementation(async (_call, host: Host) => { written.push(`connect ${host.key}`); });
  mocks.closeHost.mockImplementation(async (_call, host: Host) => { written.push(`close ${host.key}`); });
  mocks.hasScopeConsent.mockResolvedValue(true);
  mocks.ensureEntraActions.mockResolvedValue(undefined);
  mocks.ensureCardResourceAccess.mockResolvedValue(undefined);
  mocks.readSecurityDefaults.mockResolvedValue(true);
  mocks.listEnabledPolicyIds.mockResolvedValue([]);
  mocks.listBreakGlassAccounts.mockResolvedValue([max]);
  mocks.readAlert.mockResolvedValue(null);
  mocks.writeAlert.mockImplementation(async (_call, alert: Omit<SavedAlert, "enabled">) => { written.push(`alert ${alert.recipients.join(" ")}`); });
  mocks.readAuthorizationPolicy.mockResolvedValue({
    allowInvitesFrom: "everyone",
    defaultUserRolePermissions: { allowedToCreateApps: true, allowedToCreateSecurityGroups: true, allowedToCreateTenants: true },
  } satisfies AuthorizationPolicy);
  mocks.updateAuthorizationPolicy.mockImplementation(async (_call, policy: AuthorizationPolicy) => { written.push(`restrict ${JSON.stringify(policy)}`); });
  mocks.turnOffSecurityDefaults.mockImplementation(async () => { written.push("defaults off"); });
  mocks.turnOnPolicy.mockImplementation(async (_call, id: string) => { written.push(id); });
});
afterEach(() => {
  const offGraph = warn.mock.calls.filter(([message]) => String(message).includes("is not in stateGraph"));
  vi.restoreAllMocks();
  expect(offGraph).toEqual([]);
});

it("stays blocked until Azure and the repository are set up, and publishes its scopes", async () => {
  const store = createAppContext();
  const { card, unmount } = await render(store);
  try {
    expect(Object.keys(card())).toEqual(["baseCardContext", "privateContext"]);
    expect(card().baseCardContext).toMatchObject({ cardId, lifecycle: "blocked", unmetCardPrerequisites: ["azure_login_v2", "repo_v2"] });
    expect(mocks.readSecurityDefaults).not.toHaveBeenCalled();
    expect(card().privateContext.error).toBeNull(); // Even when force unlocked.
    expect(collectConsentScopes(store.getSnapshot()).map(({ scope }) => scope)).toEqual(expect.arrayContaining([...cardAccess({ hostPool: "corp-paw", resourceGroup: "zp-corp-rg", site: "corpsite", api: "corpapi" }).appConsent]));
  } finally {
    await unmount();
  }
});

it("does only the item that was ticked", async () => {
  const { card, item, run, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "0 of 12 done" }));
    expect(card().privateContext.groups!.flatMap((group) => group.items.map(({ key }) => key))).toEqual(ORDER);
    expect(mocks.readHost.mock.calls.map(([call, key, name]) => [call.hostPool, key, name])).toEqual([["corp-paw", "site", "corpsite"], ["corp-paw", "api", "corpapi"]]);

    await run("allowedToCreateApps");
    await vi.waitFor(() => expect(item("allowedToCreateApps").locked).toBe(true));
    expect(written).toEqual([`restrict ${JSON.stringify({ allowInvitesFrom: "everyone", defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateSecurityGroups: true, allowedToCreateTenants: true } })}`]);
    expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "1 of 12 done" });
  } finally {
    await unmount();
  }
});

it("works with only the first cards, and holds back what needs the others", async () => {
  mocks.readAuthorizationPolicy.mockResolvedValue({ allowInvitesFrom: "none", defaultUserRolePermissions: { allowedToCreateApps: true, allowedToCreateSecurityGroups: false, allowedToCreateTenants: false } });
  const store = firstCardsStore();
  store.update("paw_deploy_v2", { title: "PAW Azure Virtual Desktop", currentBaseCardStatus: "ready", currentStatus: "ready" });
  const { card, item, run, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    const waiting = ["connect-site", "connect-api", "securityDefaults", "blockLegacyAuthAllUsers", "blockLegacyAuth", "phishingResistantMfa", "breakGlassAlert", "close-site", "close-api", "blockOutsidePaw"];
    expect(card().privateContext.groups!.flatMap((group) => group.items).filter(({ waitsFor }) => waitsFor).map(({ key }) => key)).toEqual(waiting);
    expect(item("connect-site").waitsFor).toBe("Needs these cards complete first: core_infra_v2, PAW Azure Virtual Desktop.");
    for (const key of waiting) await run(key);
    expect(written).toEqual([]);
    expect(mocks.readHost).not.toHaveBeenCalled();
    // A missing PAW would fail the whole access check.
    expect(mocks.ensureCardResourceAccess.mock.calls.map(([, , request]) => request)).toEqual([expect.objectContaining({ armRoles: [], resourceProviders: [] })]);

    await run("allowedToCreateApps");
    await vi.waitFor(() => expect(item("allowedToCreateApps").locked).toBe(true));
    expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "4 of 14 done" });

    // The policies are held back only until their card is complete.
    expect(item("blockOutsidePaw")).toMatchObject({ label: `Enable policy: ${POLICIES[1].name}`, waitsFor: "Needs these cards complete first: conditional_access_v2." });
    await act(async () => store.update("conditional_access_v2", { title: "Conditional Access policies", currentBaseCardStatus: "complete", currentStatus: "complete", conditionalAccessPolicies: POLICIES, allowedAdminDevices: 1 }));
    expect(item("blockOutsidePaw")).toBeUndefined();
    expect(item("securityDefaults").waitsFor).toBeNull();
    expect(item("paw").label).toBe(`Enable policy: ${POLICIES[1].name}`);
  } finally {
    await unmount();
  }
});

it.each(["core_infra_v2", "paw_deploy_v2", "conditional_access_v2", "create_admin_users_v2", "access_pass_v2", "private_zeninstaller_v2"] as const)("keeps checking while %s is still loading", async (id) => {
  const store = readyStore();
  const loaded = (store.getSnapshot().cards[id] ?? { title: id, currentBaseCardStatus: "complete", currentStatus: "complete" }) as SharedCard<typeof id>;
  store.update(id, { title: loaded.title, currentBaseCardStatus: "loading", currentStatus: "loading" });
  const { card, unmount } = await render(store);
  try {
    // Its own reads are done.
    await vi.waitFor(() => expect(card().privateContext).toMatchObject({ checking: false, access: { status: "ready" } }));
    expect(card().privateContext.groups).not.toBeNull();
    expect(card().baseCardContext).toMatchObject({ lifecycle: "loading", summary: "Checking protections..." });
    expect(card().privateContext.canRun).toBe(false);

    await act(async () => store.update(id, loaded));
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "0 of 12 done" }));

    // Only the first check waits.
    await act(async () => store.update(id, { ...loaded, currentBaseCardStatus: "loading", currentStatus: "loading" }));
    expect(card().baseCardContext.lifecycle).toBe("ready");
  } finally {
    await unmount();
  }
});

// The PAW's cards each wait for the one before.
function pawChainStore() {
  const store = readyStore();
  const set = (id: "core_infra_v2" | "avd_gallery_v2" | "paw_image_v2" | "paw_deploy_v2", currentBaseCardStatus: SharedCard<typeof id>["currentBaseCardStatus"], currentStatus: string = currentBaseCardStatus, corpName: string | null = "corp") => {
    const prerequisiteIds = ({ core_infra_v2: [], avd_gallery_v2: ["core_infra_v2"], paw_image_v2: ["avd_gallery_v2"], paw_deploy_v2: ["paw_image_v2"] } as const)[id];
    store.update(id, { title: id, prerequisiteIds, currentBaseCardStatus, currentStatus, ...(id === "core_infra_v2" ? { corpName, dnsName: "corp.com", location: "australiaeast" } : {}) } as SharedCard<typeof id>);
  };
  for (const id of ["avd_gallery_v2", "paw_image_v2", "paw_deploy_v2"] as const) set(id, "blocked");
  return { store, set };
}

it("keeps checking until the cards before the PAW are read too", async () => {
  const { store, set } = pawChainStore();
  set("core_infra_v2", "ready", "verifying");
  const { card, unmount } = await render(store);
  const stillChecking = async () => {
    await vi.waitFor(() => expect(card().privateContext).toMatchObject({ checking: false, access: { status: "ready" } }));
    expect(card().baseCardContext.lifecycle).toBe("loading");
  };
  try {
    await stillChecking();
    for (const id of ["core_infra_v2", "avd_gallery_v2", "paw_image_v2"] as const) {
      await act(async () => set(id, "loading"));
      await stillChecking();
      // The next card hasn't started yet.
      await act(async () => set(id, "complete"));
      await stillChecking();
    }
    await act(async () => set("paw_deploy_v2", "complete"));
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "0 of 12 done" }));
  } finally {
    await unmount();
  }
});

it.each(["isn't done", "saved no corp name"])("opens when a card before the PAW %s", async (reason) => {
  const { store, set } = pawChainStore();
  if (reason === "isn't done") set("core_infra_v2", "ready");
  else set("core_infra_v2", "complete", "complete", null);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("ready"));
  } finally {
    await unmount();
  }
});

it("holds back what would fail or cut the PAW off", async () => {
  const { card, item, run, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    expect(ORDER.filter((key) => item(key).waitsFor)).toEqual(["legacy", "close-site", "close-api", "paw"]);
    await run("close-site");
    await run("paw");
    expect(written).toEqual([]);

    mocks.connectHost.mockRejectedValueOnce(new Error("isn't approved"));
    await run("connect-site");
    await vi.waitFor(() => expect(card().privateContext.failures).toEqual({ "connect-site": "isn't approved" }));
    expect(card().baseCardContext).toMatchObject({ lifecycle: "error", summary: "Failed: Create a private connection from the PAW to the frontend" });
    expect(item("close-site").waitsFor).not.toBeNull();

    await run("connect-site"); // Again, and it works.
    await vi.waitFor(() => expect(item("close-site").waitsFor).toBeNull());
    expect(card().privateContext.failures).toEqual({});
    expect(item("close-api").waitsFor).not.toBeNull(); // Its own endpoint isn't there.
    expect(written).toEqual(["connect site"]);
  } finally {
    await unmount();
  }
});

it("is complete after the last item, without reading again", async () => {
  mocks.readAlert.mockResolvedValue({ enabled: true, query: alertQuery([max]), recipients: ["ann@corp.com"] } satisfies SavedAlert);
  mocks.readSecurityDefaults.mockResolvedValue(false);
  mocks.listEnabledPolicyIds.mockResolvedValue(["legacy"]);
  mocks.readHost.mockImplementation(async (_call, key: HostKey, name: string) => ({ key, name, id: name, connected: true, closed: true }));
  mocks.readAuthorizationPolicy.mockResolvedValue({ allowInvitesFrom: "none", defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateSecurityGroups: false, allowedToCreateTenants: false } });
  const { card, run, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().baseCardContext.summary).toBe("11 of 12 done"));
    // After it this account may not read anything.
    mocks.turnOnPolicy.mockImplementation(async (_call, id: string) => {
      written.push(id);
      mocks.readSecurityDefaults.mockRejectedValue(new Error("blocked"));
    });
    await run("paw");
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "Locked down" }));
    expect(written).toEqual(["paw"]);
  } finally {
    await unmount();
  }
});

it("can't lock anything without a break-glass account", async () => {
  mocks.listBreakGlassAccounts.mockResolvedValue([]);
  const { card, run, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Needs a break-glass account first" }));
    expect(card().privateContext.canRun).toBe(false);
    await run("allowedToCreateApps");
    expect(written).toEqual([]);
  } finally {
    await unmount();
  }
});

it("goes by what is there now, not by what the list showed", async () => {
  const { card, item, run, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    mocks.readSecurityDefaults.mockResolvedValue(false); // Turned off in Entra meanwhile.
    await run("securityDefaults");
    await vi.waitFor(() => expect(item("securityDefaults").locked).toBe(true));
    mocks.listBreakGlassAccounts.mockResolvedValue([]);
    await run("legacy");
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(false));
    expect(written).toEqual([]);
  } finally {
    await unmount();
  }
});

it("needs no subscription for the user permissions", async () => {
  const store = firstCardsStore();
  store.update("azure_subscription_v2", { title: "Azure subscription", currentBaseCardStatus: "ready", currentStatus: "ready", azureSubscription: null });
  const { card, item, run, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    expect(card().privateContext.groups!.map(({ items }) => items.filter(({ waitsFor }) => !waitsFor).length)).toEqual([4, 0, 0, 0]);
    await run("allowedToCreateApps");
    await vi.waitFor(() => expect(item("allowedToCreateApps").locked).toBe(true));
    expect(mocks.readHost).not.toHaveBeenCalled();
    expect(mocks.readAlert).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it.each(["no session", "a failed read"])("holds back only what needs the saved names, with %s", async (problem) => {
  const store = readyStore();
  if (problem === "no session") store.update("github_login_v2", { currentBaseCardStatus: "complete", currentStatus: "complete", title: "GitHub Login", githubToken: null, githubMode: "backend" } as never);
  else github.error = true;
  const { card, item, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    expect(ORDER.filter((key) => item(key).waitsFor?.includes("GitHub"))).toEqual(["connect-site", "connect-api", "breakGlassAlert", "close-site", "close-api"]);
    expect(item("securityDefaults").waitsFor).toBeNull();
    expect(mocks.readHost).not.toHaveBeenCalled(); // It doesn't guess the names.
    expect(mocks.readAlert).not.toHaveBeenCalled();
  } finally {
    await unmount();
  }
});

it("says what an item does before doing it", async () => {
  mocks.listBreakGlassAccounts.mockResolvedValue([{ ...max, globalAdministrator: false }]);
  mocks.readSecurityDefaults.mockResolvedValue(false);
  const store = readyStore(0);
  store.update("access_pass_v2", { title: "Access Pass", currentBaseCardStatus: "ready", currentStatus: "ready" });
  store.update("dns_verify_v2", { title: "Verify DNS domain", currentBaseCardStatus: "ready", currentStatus: "ready" } as never);
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const row = (label: string) => [...container.querySelectorAll("li")].find((candidate) => candidate.querySelector("[id$='-title']")?.textContent === label)!;
  const box = (label: string) => row(label).querySelector<HTMLInputElement>("input[type=checkbox]")!;
  const button = (scope: ParentNode, label: string) => [...scope.querySelectorAll("button")].find((candidate) => candidate.textContent === label)!;
  const [legacy, paw] = POLICIES.map(({ name }) => `Enable policy: ${name}`);
  try {
    await act(async () => root.render(<QueryClientProvider client={client()}><ThemeProvider theme={theme}><Lockdown appCtx={store} /></ThemeProvider></QueryClientProvider>));
    await vi.waitFor(() => expect(box(paw).disabled).toBe(false));
    expect(container.textContent).toContain("No BreakGlassUsers member is an active Global Administrator");
    expect(container.textContent).toContain("Access Pass isn't complete. Admin accounts without a passkey");
    expect(container.textContent).not.toContain("Verify DNS domain"); // The lock doesn't affect it.
    expect(box("Turn off public access to the frontend").disabled).toBe(true);

    // Anywhere on the title row toggles it once, beside a disabled checkbox too.
    const details = (label: string) => row(label).querySelector("[aria-expanded]")!.getAttribute("aria-expanded");
    for (const label of [paw, "Turn off public access to the frontend"]) {
      const title = row(label).querySelector<HTMLElement>("[id$='-title']")!;
      await act(async () => title.click());
      expect(details(label)).toBe("true");
      await act(async () => title.parentElement!.click());
      expect(details(label)).toBe("false");
    }

    await act(async () => box(paw).click());
    expect(details(paw)).toBe("true");
    expect(box(paw).checked).toBe(false); // Not until it is done.
    expect(row(paw).textContent).toContain("No device is allowed yet");
    expect(row(paw).textContent).toContain("Sign in with a BreakGlassUsers member");
    expect(row(paw).textContent).not.toContain("max@corp.com");
    await act(async () => button(row(paw), "Cancel").click());
    expect(written).toEqual([]);

    await act(async () => box(legacy).click());
    await act(async () => button(row(legacy), "Do this").click());
    await vi.waitFor(() => expect(box(legacy).checked).toBe(true));
    expect(written).toEqual(["legacy"]);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("does several items at once, without undoing each other", async () => {
  mocks.readSecurityDefaults.mockResolvedValue(false);
  // Entra keeps answering with the old settings.
  const finish: Record<string, () => void> = {};
  const held = (name: string) => new Promise<void>((resolve) => { finish[name] = resolve; });
  mocks.connectHost.mockImplementation(async (_call, host: Host) => { written.push(`connect ${host.key}`); await held(host.key); });
  mocks.turnOnPolicy.mockImplementation(async (_call, id: string) => { written.push(id); await held(id); });
  const { card, item, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    const together = ["allowedToCreateApps", "connect-site", "allowedToCreateTenants", "connect-api", "legacy"];
    await act(async () => { for (const key of [...together, "legacy"]) card().privateContext.run(key); });
    await vi.waitFor(() => expect(card().privateContext.runningKeys).toEqual(["connect-site", "connect-api", "legacy"]));
    expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Working on 3 items" });
    expect(card().privateContext.canRun).toBe(true);

    // The second write keeps what the first one restricted.
    const restricted = mocks.updateAuthorizationPolicy.mock.calls.map(([, policy]) => policy.defaultUserRolePermissions);
    expect(restricted).toEqual([
      { allowedToCreateApps: false, allowedToCreateSecurityGroups: true, allowedToCreateTenants: true },
      { allowedToCreateApps: false, allowedToCreateSecurityGroups: true, allowedToCreateTenants: false },
    ]);
    // The endpoints share a subnet, so the second one waits.
    expect(written.filter((entry) => !entry.startsWith("restrict")).sort()).toEqual(["connect site", "legacy"]);

    await act(async () => finish.legacy());
    await act(async () => finish.site());
    await vi.waitFor(() => expect(written).toContain("connect api"));
    await act(async () => finish.api());
    await vi.waitFor(() => expect(card().privateContext.runningKeys).toEqual([]));
    expect(together.map((key) => item(key).locked)).toEqual([true, true, true, true, true]);
    expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "6 of 12 done" });
    expect(written.filter((entry) => entry === "legacy")).toHaveLength(1);
  } finally {
    await unmount();
  }
});

it("keeps one item's failure apart from the others", async () => {
  mocks.connectHost.mockImplementation(async (_call, host: Host) => { if (host.key === "site") throw new Error("isn't approved"); });
  const { card, item, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => { for (const key of ["connect-site", "connect-api"]) card().privateContext.run(key); });
    await vi.waitFor(() => expect(item("connect-api").locked).toBe(true));
    expect(card().privateContext.failures).toEqual({ "connect-site": "isn't approved" });
    expect(card().privateContext.canRun).toBe(true);
  } finally {
    await unmount();
  }
});

it("opens every item's details, also when it can't be done", async () => {
  mocks.readAuthorizationPolicy.mockResolvedValue({ allowInvitesFrom: "none", defaultUserRolePermissions: { allowedToCreateApps: true, allowedToCreateSecurityGroups: true, allowedToCreateTenants: true } });
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const toggles = () => [...container.querySelectorAll<HTMLButtonElement>("button[aria-label^='Details: ']")];
  const actions = () => [...container.querySelectorAll("button")].filter(({ textContent }) => textContent === "Do this");
  const open = async (store: ReturnType<typeof createAppContext>) => {
    await act(async () => root.render(<QueryClientProvider client={client()}><ThemeProvider theme={theme}><Lockdown key={crypto.randomUUID()} appCtx={store} /></ThemeProvider></QueryClientProvider>));
    await vi.waitFor(() => expect(toggles()).toHaveLength(14));
    for (const toggle of toggles()) await act(async () => toggle.click());
    for (const toggle of toggles()) {
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      expect(document.getElementById(toggle.getAttribute("aria-controls")!)!.querySelector("li")).not.toBeNull();
    }
  };
  try {
    // One is done and nine wait for other cards.
    await open(firstCardsStore());
    await vi.waitFor(() => expect(actions()).toHaveLength(3));

    mocks.listBreakGlassAccounts.mockResolvedValue([]);
    await open(firstCardsStore());
    expect(actions()).toHaveLength(0);
    expect(written).toEqual([]);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("falls back to the names the environment card gives, in its resource group", async () => {
  github.saved = false;
  const { card, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    expect(mocks.readHost.mock.calls.map(([, key, name]) => [key, name])).toEqual([["site", "zpcorppvtweb"], ["api", "zp-corp-app"]]);
    expect(JSON.stringify(mocks.ensureCardResourceAccess.mock.calls)).toContain('"resourceGroup":"zp-corp-rg"');
  } finally {
    await unmount();
  }
});

it("creates the sign-in alert for the shown recipients, and again once the members change", async () => {
  const store = readyStore();
  const { item, run, card, unmount } = await render(store);
  const recipients = () => card().privateContext.recipients;
  const alert = () => item("breakGlassAlert");
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    expect(mocks.readAlert).toHaveBeenCalledWith(expect.objectContaining({ subscriptionId: "sub-1", coreGroup: "zbcore-corp-rg" }));
    expect(recipients()).toMatchObject({ emails: ["max@mail.com"], onlyBreakGlass: true });
    expect(alert().waitsFor).toBeNull(); // Only a warning.

    for (const [emails, reason] of [[[], "Add who gets the email"], [["max@mail.com", "ann@"], "ann@ isn't an email"]] as const) {
      act(() => recipients().set([...emails]));
      expect(alert().waitsFor).toContain(reason);
      await run("breakGlassAlert");
    }
    expect(written).toEqual([]);

    act(() => recipients().set(["max@mail.com", "ann@corp.com"]));
    expect(recipients().onlyBreakGlass).toBe(false);
    await run("breakGlassAlert");
    await vi.waitFor(() => expect(alert().locked).toBe(true));
    expect(written).toEqual(["alert max@mail.com ann@corp.com"]);
    expect(mocks.writeAlert.mock.lastCall![1].query).toContain('UserId in ("max")');

    mocks.readAlert.mockResolvedValue({ enabled: true, query: alertQuery([max]), recipients: ["max@mail.com", "ann@corp.com"] });
    mocks.listBreakGlassAccounts.mockResolvedValue([max, { ...max, id: "bo", userPrincipalName: "bo@corp.com", mail: null }]);
    await act(async () => card().privateContext.recheck());
    await vi.waitFor(() => expect(alert()).toMatchObject({ locked: false, waitsFor: null, description: expect.stringContaining("out of date") }));
    await run("breakGlassAlert");
    await vi.waitFor(() => expect(alert().locked).toBe(true));
    expect(mocks.writeAlert.mock.lastCall![1].query).toContain('UserId in ("bo", "max")');
  } finally {
    await unmount();
  }
});

it("keeps the rest of the list when the alert can't be read, and has no recipients without a mailbox", async () => {
  mocks.readAlert.mockRejectedValue(new AzureHttpError(403, "403 Forbidden"));
  mocks.listBreakGlassAccounts.mockResolvedValue([{ ...max, mail: null }]);
  const { item, card, unmount } = await render(readyStore());
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    expect(item("breakGlassAlert").waitsFor).toContain("Couldn't read the alert");
    expect(item("securityDefaults").waitsFor).toBeNull();
    expect(card().privateContext.recipients.emails).toEqual([]);
  } finally {
    await unmount();
  }
});

it("turns typed and pasted recipients into chips", async () => {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const chips = () => [...container.querySelectorAll(".MuiChip-label")].map(({ textContent }) => textContent);
  const input = () => container.querySelector<HTMLInputElement>("input[type='text']")!;
  const type = (text: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), text);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
  try {
    await act(async () => root.render(<QueryClientProvider client={client()}><ThemeProvider theme={theme}><Lockdown appCtx={readyStore()} /></ThemeProvider></QueryClientProvider>));
    const toggle = () => container.querySelector<HTMLButtonElement>("button[aria-label='Details: Set up sign-in alerts for BreakGlassUsers']");
    await vi.waitFor(() => expect(toggle()).not.toBeNull());
    await act(async () => toggle()!.click());
    expect(chips()).toEqual(["max@mail.com"]);

    await type("ann@corp.com");
    await act(async () => input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    await type("bo@corp.com, cy@corp.com;ann@corp.com");
    await type("dee@");
    await act(async () => { input().focus(); input().blur(); });
    expect(chips()).toEqual(["max@mail.com", "ann@corp.com", "bo@corp.com", "cy@corp.com", "dee@"]);
    expect(input().value).toBe("");
    expect(container.querySelectorAll(".MuiChip-colorError")).toHaveLength(1);

    // Clicking one edits it, and keeps what was being typed.
    await type("eve@corp.com");
    await act(async () => container.querySelector<HTMLElement>(".MuiChip-colorError")!.click());
    expect(input().value).toBe("dee@");
    expect(chips()).toEqual(["max@mail.com", "ann@corp.com", "bo@corp.com", "cy@corp.com", "eve@corp.com"]);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
