/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi, type MockInstance } from "vitest";
import type { ConditionalAccessPolicy, ConditionalAccessPolicyBody } from "../api";
import { AzureHttpError } from "../../../api/azureFetch";
import { MissingAccessError } from "../../../logic/azureAccess";
import { createAppContext } from "../../../appContext";
import { collectConsentScopes } from "../../AzureLoginV2/consent";
import { AVD_APP_IDS, POLICIES, cardAccess } from "../config";
import { AUTHENTICATION_METHOD_SCOPES } from "../api";
import { ORGANIZATION_SCOPES } from "../../../config/azureConfig";
import { canLifecycleTransition, cardId } from "../stateMachine";
import { useConditionalAccessV2, type UseConditionalAccessV2 } from "../useConditionalAccessV2";

const { mocks, githubVariables } = vi.hoisted(() => ({
  mocks: {
    getGroupByName: vi.fn(),
    listConditionalAccessPolicies: vi.fn(),
    listDevices: vi.fn(),
    getDirectoryNames: vi.fn(),
    listGroupUsers: vi.fn(),
    listUserAuthenticationMethods: vi.fn(),
    createConditionalAccessPolicy: vi.fn(),
    updateConditionalAccessPolicy: vi.fn(),
    getEntraLicence: vi.fn(),
    getWorkspaceId: vi.fn(),
    sendsSignInLogs: vi.fn(),
    sendSignInLogs: vi.fn(),
    ensureEntraActions: vi.fn(),
    ensureCardResourceAccess: vi.fn(),
    hasScopeConsent: vi.fn(),
  },
  githubVariables: { values: {} as Record<string, string> },
}));

vi.mock("../../../api/azureGraph", () => mocks);
vi.mock("../api", async (importOriginal) => ({
  ...await importOriginal<typeof import("../api")>(),
  ...mocks,
}));
vi.mock("../../../hooks/util/useAzureAccessCheck", async (importOriginal) => ({ ...await importOriginal<object>(), ensureCardResourceAccess: mocks.ensureCardResourceAccess }));
vi.mock("../../../auth/msal", async (importOriginal) => ({ ...await importOriginal<object>(), hasScopeConsent: mocks.hasScopeConsent }));
vi.mock("../../../hooks/useGithubVariablesV2", async (importOriginal) => ({
  ...await importOriginal<object>(),
  useGithubVariablesV2: () => ({ values: githubVariables.values, loading: false, target: null }),
}));

const OLD_DEVICE = "11111111-1111-4111-8111-111111111111";
const NEW_DEVICE = "22222222-2222-4222-8222-222222222222";
const LAPTOP = "33333333-3333-4333-8333-333333333333";

// What Entra holds; created policies are listed.
let policies: ConditionalAccessPolicy[];

async function render(store: ReturnType<typeof createAppContext>) {
  let latest: UseConditionalAccessV2 | undefined;
  const states: string[] = [];
  function Harness() {
    latest = useConditionalAccessV2(store);
    states.push(latest.baseCardContext.stateMachine!.currentState);
    return null;
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>));
  return { card: () => latest!, states, unmount: () => act(async () => root.unmount()) };
}

function completePrerequisites(store: ReturnType<typeof createAppContext>) {
  const complete = { currentBaseCardStatus: "complete", currentStatus: "complete" } as const;
  store.update("azure_login_v2", { ...complete, title: "Azure login 2", azureTenantId: "tenant-1", azureAccount: { homeAccountId: "home-1", tenantId: "tenant-1" } as never });
  store.update("repo_v2", { ...complete, title: "Repo 2", githubRepository: { account: { login: "org", id: 1 }, repository: { id: 2, name: "repo" }, environment: { id: 3, name: "dev" } } as never });
  store.update("azure_subscription_v2", { ...complete, title: "Subscription 2", azureSubscription: { id: "sub-1", displayName: "Sub", tenantId: "tenant-1" } });
}

// The four policies as the portal saves them.
function portalPolicies(deviceId: string, state: ConditionalAccessPolicy["state"]): ConditionalAccessPolicy[] {
  const block = { operator: "OR" as const, builtInControls: ["block"], authenticationStrength: null };
  const everyClientApp = ["browser", "mobileAppsAndDesktopClients", "exchangeActiveSync", "other"];
  return [
    {
      id: "policy-legacy-all", displayName: POLICIES.blockLegacyAuthAllUsers.name, state, grantControls: block,
      conditions: { clientAppTypes: ["exchangeActiveSync", "other"], applications: { includeApplications: ["All"], excludeApplications: [] }, users: { includeUsers: ["All"], includeGroups: [], excludeUsers: ["service-account"] } },
    },
    {
      id: "policy-legacy", displayName: POLICIES.blockLegacyAuth.name, state, grantControls: block,
      conditions: { clientAppTypes: ["exchangeActiveSync", "other"], applications: { includeApplications: ["All"], excludeApplications: [] }, users: { includeUsers: [], includeGroups: ["group-1"], excludeUsers: [] } },
    },
    {
      id: "policy-mfa", displayName: POLICIES.phishingResistantMfa.name, state,
      grantControls: { operator: "OR", builtInControls: [], authenticationStrength: { id: "00000000-0000-0000-0000-000000000004" } },
      conditions: { clientAppTypes: everyClientApp, applications: { includeApplications: [...AVD_APP_IDS], excludeApplications: [] }, users: { includeUsers: [], includeGroups: ["group-1"], excludeUsers: ["break-glass"], excludeGroups: ["group-break-glass"] } },
    },
    {
      id: "policy-paw", displayName: POLICIES.blockOutsidePaw.name, state, grantControls: block,
      conditions: {
        clientAppTypes: everyClientApp,
        applications: { includeApplications: ["All"], excludeApplications: [...AVD_APP_IDS] },
        users: { includeUsers: [], includeGroups: ["group-1"], excludeUsers: ["someone-else", "break-glass-1"], excludeGroups: ["group-break-glass", "group-other"] },
        devices: { deviceFilter: { mode: "exclude", rule: `device.deviceId -in ["${deviceId}"]` } },
      },
    },
  ];
}

// Every lifecycle move is in the state graph.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  vi.clearAllMocks();
  warn = vi.spyOn(console, "warn");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  githubVariables.values = { TF_VAR_HOST_POOL_NAME: "corp-paw" };
  policies = [];
  mocks.ensureCardResourceAccess.mockResolvedValue(undefined);
  mocks.ensureEntraActions.mockResolvedValue(undefined);
  mocks.hasScopeConsent.mockResolvedValue(true);
  mocks.getEntraLicence.mockResolvedValue("p1");
  mocks.getWorkspaceId.mockResolvedValue("workspace-1");
  mocks.sendsSignInLogs.mockResolvedValue(false);
  mocks.sendSignInLogs.mockImplementation(async () => { mocks.sendsSignInLogs.mockResolvedValue(true); });
  mocks.getGroupByName.mockImplementation(async (_account, name: string) => ({ id: name === "PrivilegedAccounts" ? "group-1" : "group-break-glass", displayName: name, description: "" }));
  mocks.listDevices.mockResolvedValue([
    { id: "object-old", deviceId: OLD_DEVICE, displayName: "corp-paw-1", registrationDateTime: "2026-11-01T00:00:00Z", accountEnabled: true },
    { id: "object-new", deviceId: NEW_DEVICE, displayName: "corp-paw-1", registrationDateTime: "2026-12-01T00:00:00Z", accountEnabled: true },
    { id: "object-laptop", deviceId: LAPTOP, displayName: "ann-laptop", registrationDateTime: "2026-12-05T00:00:00Z", accountEnabled: true },
  ]);
  mocks.listConditionalAccessPolicies.mockImplementation(async () => policies);
  mocks.createConditionalAccessPolicy.mockImplementation(async (_account, body: ConditionalAccessPolicyBody) => {
    const created = { ...body, id: `id-${policies.length}` };
    policies = [...policies, created];
    return created;
  });
  mocks.updateConditionalAccessPolicy.mockImplementation(async (_account, policyId: string, patch: Partial<ConditionalAccessPolicyBody>) => {
    policies = policies.map((policy) => (policy.id === policyId ? { ...policy, ...patch } : policy));
  });
  mocks.getDirectoryNames.mockResolvedValue({ "group-break-glass": "BreakGlassUsers" });
  mocks.listGroupUsers.mockImplementation(async (_account, groupId: string) => (groupId === "group-break-glass"
    ? [{ id: "break-glass-1", displayName: "Max Ng", userPrincipalName: "max@corp.com" }]
    : [
      { id: "adm-1", displayName: "adm Ann", userPrincipalName: "adm_ann@corp.com" },
      { id: "adm-2", displayName: "adm Bo", userPrincipalName: "adm_bo@corp.com" },
    ]));
  mocks.listUserAuthenticationMethods.mockImplementation(async (_account, userId: string) =>
    userId === "adm-1" ? [{ id: "key", "@odata.type": "#microsoft.graph.fido2AuthenticationMethod" }] : [{ id: "pw", "@odata.type": "#microsoft.graph.passwordAuthenticationMethod" }]);
});
afterEach(() => {
  const offGraph = warn.mock.calls.filter(([message]) => String(message).includes("is not in stateGraph"));
  vi.restoreAllMocks();
  expect(offGraph).toEqual([]);
});

it("returns the two-key card shape and stays blocked until its prerequisites are complete", async () => {
  const store = createAppContext();
  const { card, unmount } = await render(store);
  try {
    expect(Object.keys(card())).toEqual(["baseCardContext", "privateContext"]);
    expect(card().baseCardContext).toMatchObject({ cardId, lifecycle: "blocked" });
    expect(card().baseCardContext.unmetCardPrerequisites).toEqual(["azure_login_v2", "repo_v2", "azure_subscription_v2"]);
    expect(card().privateContext.canRun).toBe(false);
    expect(mocks.listConditionalAccessPolicies).not.toHaveBeenCalled();

    // Azure login asks consent for every scope the card uses.
    const snapshot = store.getSnapshot();
    const published = snapshot.cards[cardId];
    const tokenScopes = [...ORGANIZATION_SCOPES, ...AUTHENTICATION_METHOD_SCOPES];
    expect(published?.initialised && published.permissions).toEqual({ status: "partial", azure: { tokenScopes, resourceAccess: cardAccess } });
    expect(collectConsentScopes(snapshot).map(({ scope }) => scope)).toEqual(expect.arrayContaining([...tokenScopes, ...cardAccess.appConsent]));
  } finally {
    await unmount();
  }
});

it("draws blocked → loading → ready → action → complete, and runs again from error", () => {
  expect(canLifecycleTransition("blocked", "loading")).toBe(true);
  expect(canLifecycleTransition("loading", "complete")).toBe(true); // The policies are already there.
  expect(canLifecycleTransition("ready", "action")).toBe(true);
  expect(canLifecycleTransition("ready", "complete")).toBe(true); // Fixed in Entra, then refreshed.
  expect(canLifecycleTransition("complete", "ready")).toBe(true); // The PAW was rebuilt.
  expect(canLifecycleTransition("loading", "action")).toBe(false); // The run waits for the check.
  expect(canLifecycleTransition("error", "action")).toBe(true); // Retry on the failed task.
  expect(canLifecycleTransition("complete", "blocked")).toBe(true);
});

it("creates the four policies in report-only and is complete, before they are turned on in Entra", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const { card, states, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "4 of 4 policies to create" }));
    expect(states).toContain("loading");
    // Defaults to the PAW's newest device.
    expect(card().privateContext).toMatchObject({ pawDeviceName: "corp-paw-1", selectedDevices: [{ deviceId: NEW_DEVICE }], devicePicked: false });
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));

    // The excluded group, its members and accounts by name.
    expect(card().privateContext.statuses?.map((status) => status.excluded)).toEqual([
      { groups: [], users: [] },
      { groups: [], users: [] },
      { groups: ["group-break-glass"], users: [] },
      { groups: ["group-break-glass"], users: ["break-glass-1"] },
    ]);
    expect(card().privateContext.names).toEqual({ "group-break-glass": "BreakGlassUsers", "break-glass-1": "Max Ng (max@corp.com)" });
    expect(card().privateContext.groupMembers["group-break-glass"].map((user) => user.userPrincipalName)).toEqual(["max@corp.com"]);

    await act(async () => card().privateContext.run());
    expect(card().privateContext.provisioning.progress).toMatchObject({ total: 5, settled: 5, failed: 0 });
    // The lockdown card turns these on.
    await vi.waitFor(() => expect(store.getSnapshot().cards[cardId]).toMatchObject({
      allowedAdminDevices: 1,
      conditionalAccessPolicies: (["blockLegacyAuthAllUsers", "blockLegacyAuth", "phishingResistantMfa", "blockOutsidePaw"] as const).map((key, index) => ({ key, id: `id-${index}`, name: POLICIES[key].name })),
    }));
    const created: ConditionalAccessPolicyBody[] = mocks.createConditionalAccessPolicy.mock.calls.map((call) => call[1]);
    // The block outside the PAW comes last.
    expect(created.map((policy) => policy.displayName)).toEqual([POLICIES.blockLegacyAuthAllUsers.name, POLICIES.blockLegacyAuth.name, POLICIES.phishingResistantMfa.name, POLICIES.blockOutsidePaw.name]);
    expect(created.map((policy) => policy.state)).toEqual(Array(4).fill("enabledForReportingButNotEnforced"));
    // Break-glass is excluded, except for legacy authentication.
    expect(created.map((policy) => policy.conditions.users.excludeGroups)).toEqual([undefined, undefined, ["group-break-glass"], ["group-break-glass"]]);
    expect(created.map((policy) => policy.conditions.users.excludeUsers)).toEqual([undefined, undefined, undefined, ["break-glass-1"]]);
    expect(created[0].conditions).toMatchObject({ clientAppTypes: ["exchangeActiveSync", "other"], users: { includeUsers: ["All"] } });
    expect(created[1].conditions).toMatchObject({ clientAppTypes: ["exchangeActiveSync", "other"], users: { includeGroups: ["group-1"] } });
    expect(created[2]).toMatchObject({
      conditions: { applications: { includeApplications: AVD_APP_IDS }, users: { includeGroups: ["group-1"] } },
      grantControls: { authenticationStrength: { id: "00000000-0000-0000-0000-000000000004" } },
    });
    // Lets through the PAW's newest device.
    expect(created[3]).toMatchObject({
      conditions: {
        applications: { includeApplications: ["All"], excludeApplications: AVD_APP_IDS },
        users: { includeGroups: ["group-1"] },
        devices: { deviceFilter: { mode: "exclude", rule: `device.deviceId -eq "${NEW_DEVICE}"` } },
      },
      grantControls: { builtInControls: ["block"] },
    });

    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "In Entra, 4 policies not turned on" }));
    expect(card().privateContext.canRun).toBe(false);
    expect(store.getSnapshot().cards[cardId]).toMatchObject({ currentBaseCardStatus: "complete" });

    policies = policies.map((policy) => ({ ...policy, state: "enabled" }));
    act(() => card().privateContext.provisioning.reset());
    act(() => card().privateContext.recheck());
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "Policies are on" }));
  } finally {
    await unmount();
  }
});

it("is complete from the first read when policies made in the portal are on and let the current PAW through", async () => {
  policies = portalPolicies(NEW_DEVICE, "enabled");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
    expect(card().privateContext.statuses?.flatMap((status) => status.drift)).toEqual([]);
    expect(card().privateContext.canRun).toBe(false);
  } finally {
    await unmount();
  }
});

it("starts from the devices the policy already lets through, and after a PAW rebuild updates only the device once the new one is picked", async () => {
  policies = portalPolicies(OLD_DEVICE.toUpperCase(), "enabled");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
    expect(card().privateContext).toMatchObject({ selectedDevices: [{ deviceId: OLD_DEVICE }], devicePicked: false, devicesFromPolicy: true, pawDevice: { deviceId: NEW_DEVICE } });
    act(() => card().privateContext.pickDevices([NEW_DEVICE]));
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "1 policy to update" }));
    expect(card().privateContext.statuses?.find((status) => status.key === "blockOutsidePaw")?.drift).toEqual(["It doesn't allow exactly the selected devices."]);
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));

    await act(async () => card().privateContext.run());
    expect(mocks.createConditionalAccessPolicy).not.toHaveBeenCalled();
    expect(mocks.updateConditionalAccessPolicy).toHaveBeenCalledTimes(1);
    const [, policyId, patch] = mocks.updateConditionalAccessPolicy.mock.calls[0];
    expect(policyId).toBe("policy-paw");
    expect(Object.keys(patch)).toEqual(["conditions", "grantControls"]);
    expect(patch.conditions.devices.deviceFilter.rule).toBe(`device.deviceId -eq "${NEW_DEVICE}"`);
    // What the policy already excludes stays.
    expect(patch.conditions.users).toMatchObject({ excludeUsers: ["someone-else", "break-glass-1"], excludeGroups: ["group-break-glass", "group-other"] });
    expect(Object.values(card().privateContext.provisioning.state).map((task) => task.status)).toEqual(["completed", "skipped", "skipped", "skipped", "completed"]);
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
  } finally {
    await unmount();
  }
});

it("lets through the devices picked by hand, and can't run once they are all removed", async () => {
  policies = portalPolicies(NEW_DEVICE, "enabled");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
    act(() => card().privateContext.pickDevices([NEW_DEVICE, LAPTOP]));
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "1 policy to update" }));
    expect(card().privateContext).toMatchObject({ selectedDevices: [{ deviceId: NEW_DEVICE }, { deviceId: LAPTOP }], devicePicked: true });

    await act(async () => card().privateContext.run());
    expect(mocks.updateConditionalAccessPolicy.mock.calls[0][2].conditions.devices.deviceFilter.rule).toBe(`device.deviceId -in ["${NEW_DEVICE}", "${LAPTOP}"]`);
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));

    act(() => card().privateContext.pickDevices([LAPTOP]));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    act(() => card().privateContext.pickDevices([]));
    await vi.waitFor(() => expect(card().privateContext).toMatchObject({ selectedDevices: [], devicePicked: true, canRun: false }));
  } finally {
    await unmount();
  }
});

it("takes the excluded accounts out of the group's legacy authentication block, and keeps them in the one for every user", async () => {
  policies = portalPolicies(NEW_DEVICE, "enabled").map((policy) => (policy.id === "policy-legacy"
    ? { ...policy, conditions: { ...policy.conditions, users: { ...policy.conditions.users, excludeUsers: ["me"] } } }
    : policy));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "1 policy to update" }));
    expect(card().privateContext.statuses?.map((status) => status.drift)).toEqual([[], ["It excludes accounts."], [], []]);
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(mocks.updateConditionalAccessPolicy).toHaveBeenCalledTimes(1);
    expect(mocks.updateConditionalAccessPolicy.mock.calls[0][2].conditions.users).toMatchObject({ includeGroups: ["group-1"], excludeUsers: [] });
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
  } finally {
    await unmount();
  }
});

it("adds the break-glass group to a PAW sign-in policy that doesn't exclude it", async () => {
  policies = portalPolicies(NEW_DEVICE, "enabled").map((policy) => (policy.id === "policy-mfa"
    ? { ...policy, conditions: { ...policy.conditions, users: { ...policy.conditions.users, excludeGroups: ["group-other"] } } }
    : policy));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "1 policy to update" }));
    expect(card().privateContext.statuses?.find((status) => status.key === "phishingResistantMfa")?.drift).toEqual(["It doesn't exclude the BreakGlassUsers group."]);
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(mocks.updateConditionalAccessPolicy.mock.calls[0][2].conditions.users).toMatchObject({ excludeUsers: ["break-glass"], excludeGroups: ["group-other", "group-break-glass"] });
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
  } finally {
    await unmount();
  }
});

it("adds a new break-glass member to the block's excluded accounts, keeping the ones it has", async () => {
  policies = portalPolicies(NEW_DEVICE, "enabled");
  mocks.listGroupUsers.mockImplementation(async (_account, groupId: string) => (groupId === "group-break-glass" ? [{ id: "break-glass-1" }, { id: "break-glass-2" }] : []));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "1 policy to update" }));
    expect(card().privateContext.statuses?.find((status) => status.key === "blockOutsidePaw")?.drift).toEqual(["It doesn't exclude every BreakGlassUsers member."]);
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(mocks.updateConditionalAccessPolicy).toHaveBeenCalledTimes(1);
    expect(mocks.updateConditionalAccessPolicy.mock.calls[0][2].conditions.users.excludeUsers).toEqual(["someone-else", "break-glass-1", "break-glass-2"]);
  } finally {
    await unmount();
  }
});

it("writes nothing while the groups aren't in Entra", async () => {
  mocks.getGroupByName.mockResolvedValue(null);
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "ready", summary: "Can't create the policies yet" }));
    expect(card().privateContext.problem).toBe("The PrivilegedAccounts and BreakGlassUsers groups aren't in Entra yet. Create them on the Create admin users card first.");
    expect(card().privateContext.statuses).toBeNull();
    expect(card().privateContext.canRun).toBe(false);
  } finally {
    await unmount();
  }
});

it("lists the privileged accounts without a passkey as a hint that blocks nothing", async () => {
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.withoutPasskey?.map((user) => user.userPrincipalName)).toEqual(["adm_bo@corp.com"]));
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
  } finally {
    await unmount();
  }
});

it("leaves accounts the MFA policy excludes out of the passkey hint, until the policy in Entra stops excluding them", async () => {
  const breakGlass = { id: "break-glass-1", displayName: "Max Ng", userPrincipalName: "max@corp.com" };
  const admin = { id: "adm-2", displayName: "adm Bo", userPrincipalName: "adm_bo@corp.com" };
  mocks.listGroupUsers.mockImplementation(async (_account, groupId: string) => (groupId === "group-break-glass" ? [breakGlass] : groupId === "group-1" ? [admin, breakGlass] : []));
  const hinted = async () => {
    const store = createAppContext();
    completePrerequisites(store);
    const { card, unmount } = await render(store);
    try {
      await vi.waitFor(() => expect(card().privateContext.withoutPasskey).not.toBeNull());
      return card().privateContext.withoutPasskey?.map((user) => user.id);
    } finally {
      await unmount();
    }
  };
  expect(await hinted()).toEqual(["adm-2"]);
  policies = portalPolicies(NEW_DEVICE, "enabled").map((policy) => ({ ...policy, conditions: { ...policy.conditions, users: { ...policy.conditions.users, excludeUsers: [], excludeGroups: [] } } }));
  expect(await hinted()).toEqual(["adm-2", "break-glass-1"]);
});

it("sends the sign-in logs to the core workspace, also once the policies are complete", async () => {
  githubVariables.values = { TF_VAR_HOST_POOL_NAME: "corp-paw", NAME: "acme" };
  policies = portalPolicies(NEW_DEVICE, "enabled");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext).toMatchObject({ signInLogs: "not-sent", canRun: true }));
    expect(card().baseCardContext.lifecycle).toBe("complete");
    await act(async () => card().privateContext.run());
    expect(mocks.getWorkspaceId).toHaveBeenCalledWith(expect.anything(), "sub-1", "zbcore-acme-rg", "zbcore-acme-law", "tenant-1");
    expect(mocks.sendSignInLogs).toHaveBeenCalledExactlyOnceWith(expect.anything(), "workspace-1", "tenant-1");
    expect(mocks.updateConditionalAccessPolicy).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(card().privateContext).toMatchObject({ signInLogs: "sent", canRun: false }));
    expect(card().baseCardContext.lifecycle).toBe("complete");
  } finally {
    await unmount();
  }
});

it("still completes the policies when the account can't send the sign-in logs, and says what it needs", async () => {
  githubVariables.values = { TF_VAR_HOST_POOL_NAME: "corp-paw", NAME: "acme" };
  mocks.sendSignInLogs.mockRejectedValue(new AzureHttpError(403, "403 Forbidden"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    await vi.waitFor(() => expect(card().baseCardContext.lifecycle).toBe("complete"));
    expect(policies).toHaveLength(4);
    expect(Object.values(card().privateContext.provisioning.state).find((task) => task.detail?.includes("Security Administrator"))?.status).toBe("skipped");
    expect(card().privateContext.signInLogs).toBe("not-sent");
  } finally {
    await unmount();
  }
});

it("has no sign-in logs to send without a workspace", async () => {
  githubVariables.values = { TF_VAR_HOST_POOL_NAME: "corp-paw", NAME: "acme" };
  mocks.getWorkspaceId.mockResolvedValue(null);
  policies = portalPolicies(NEW_DEVICE, "enabled");
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext).toMatchObject({ signInLogs: "no-workspace", canRun: false }));
  } finally {
    await unmount();
  }
});

it("asks for consent to read the user's Entra roles together with the card's own, rather than reporting a missing role", async () => {
  mocks.hasScopeConsent.mockResolvedValue(false);
  mocks.ensureCardResourceAccess.mockResolvedValue({
    missingRoles: null, unregisteredProviders: [], needsElevation: false, missingConsent: ["https://graph.microsoft.com/Policy.ReadWrite.ConditionalAccess"],
  });
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.access.status).toBe("warning"));
    // One Grant consent click asks for both.
    expect(card().privateContext.access.missingConsent).toEqual([
      "https://graph.microsoft.com/Policy.ReadWrite.ConditionalAccess",
      "https://graph.microsoft.com/RoleManagement.Read.Directory",
    ]);
    expect(card().privateContext.access.missingEntra).toBeNull();
    expect(mocks.ensureEntraActions).not.toHaveBeenCalled();
    expect(card().privateContext.canRun).toBe(false);
  } finally {
    await unmount();
  }
});

it("reads the policies again once a recheck finds the missing Entra role granted", async () => {
  mocks.ensureEntraActions.mockRejectedValue(new MissingAccessError("Missing required Microsoft Entra permissions.", cardAccess.entraRoles));
  mocks.listConditionalAccessPolicies.mockRejectedValue(new AzureHttpError(403, "Forbidden"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.access.missingEntra).not.toBeNull());
    expect(card().privateContext.error).not.toBeNull();
    expect(card().baseCardContext.lifecycle).toBe("ready");
    mocks.ensureEntraActions.mockResolvedValue(undefined);
    mocks.listConditionalAccessPolicies.mockImplementation(async () => policies);
    act(() => card().privateContext.access.retry());
    await vi.waitFor(() => expect(card().privateContext.error).toBeNull());
    expect(card().privateContext.statuses).not.toBeNull();
  } finally {
    await unmount();
  }
});

it("is an error when a task fails, and retrying it writes only that policy", async () => {
  mocks.createConditionalAccessPolicy.mockRejectedValueOnce(new Error("Graph is down"));
  const store = createAppContext();
  completePrerequisites(store);
  const { card, unmount } = await render(store);
  try {
    await vi.waitFor(() => expect(card().privateContext.canRun).toBe(true));
    await act(async () => card().privateContext.run());
    expect(card().baseCardContext).toMatchObject({ lifecycle: "error", summary: `Failed: ${POLICIES.blockLegacyAuthAllUsers.name}` });
    expect(card().privateContext.provisioning.state["policies:blockLegacyAuthAllUsers"]).toMatchObject({ status: "failed", detail: "Graph is down" });
    // The other three were still written.
    expect(mocks.createConditionalAccessPolicy).toHaveBeenCalledTimes(4);
    await act(async () => { await card().privateContext.provisioning.retry(["policies:blockLegacyAuthAllUsers"]); });
    expect(mocks.createConditionalAccessPolicy).toHaveBeenCalledTimes(5);
    await vi.waitFor(() => expect(card().baseCardContext).toMatchObject({ lifecycle: "complete", summary: "In Entra, 4 policies not turned on" }));
  } finally {
    await unmount();
  }
});
