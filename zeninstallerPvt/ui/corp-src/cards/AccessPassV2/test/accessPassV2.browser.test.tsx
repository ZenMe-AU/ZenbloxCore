/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@mui/material";
import { getContrastRatio } from "@mui/material/styles";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import AccessPassV2 from "../AccessPassV2";
import { STORAGE_KEY } from "../useAccessPassV2";
import { createAppContext, type AppContext } from "../../../appContext";
import theme from "../../../theme";

const mocks = vi.hoisted(() => ({
  listAccessPassUsers: vi.fn(), ensureTemporaryAccessPassEnabled: vi.fn(), listUserAuthenticationMethods: vi.fn(),
  resetUserPassword: vi.fn(), deleteUserAuthenticationMethod: vi.fn(), createTemporaryAccessPassForUser: vi.fn(),
  temporaryAccessPassMethodExists: vi.fn(),
  isSignedInUserInAccessPassGroup: vi.fn(), isSignedInUserInternalMember: vi.fn(),
  getTemporaryAccessPassPolicyState: vi.fn(), getUniqueAccessPassGroupId: vi.fn(),
  logEvent: vi.fn(),
}));
vi.mock("../api", () => mocks);
vi.mock("../../../monitor/telemetry", () => ({ logEvent: mocks.logEvent }));

const account = { homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant-1", localAccountId: "local", username: "manager@example.com" };
function login(store: AppContext) {
  store.update("azure_login_v2", {
    title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "tenant-confirmed", azureAccount: account, azureTenantId: "tenant-1",
  });
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((done, failed) => { resolve = done; reject = failed; });
  return { promise, resolve, reject };
}

describe("AccessPassV2 UI", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.removeItem(STORAGE_KEY);
    mocks.listAccessPassUsers.mockResolvedValue([{ id: "user-1", displayName: "Test User", userPrincipalName: "adm_test@example.com" }]);
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(true);
    mocks.isSignedInUserInternalMember.mockResolvedValue(true);
    mocks.getTemporaryAccessPassPolicyState.mockResolvedValue("enabled");
    mocks.ensureTemporaryAccessPassEnabled.mockResolvedValue(false);
    mocks.listUserAuthenticationMethods.mockResolvedValue([]);
    mocks.resetUserPassword.mockResolvedValue(undefined);
    mocks.createTemporaryAccessPassForUser.mockResolvedValue({ id: "tap-1", temporaryAccessPass: "test-pass-secret" });
    mocks.temporaryAccessPassMethodExists.mockResolvedValue(true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });
  afterEach(() => {
    flushSync(() => root.unmount());
    queryClient.clear();
    container.remove();
    localStorage.removeItem(STORAGE_KEY);
  });
  async function render(store: AppContext, mode: "light" | "dark" = "dark", openUsers = true) {
    const modeKey = `access-pass-v2-browser-${mode}`;
    localStorage.removeItem(modeKey);
    flushSync(() => root.render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme} defaultMode={mode} modeStorageKey={modeKey}>
          <AccessPassV2 appCtx={store} />
        </ThemeProvider>
      </QueryClientProvider>
    ));
    await userEvent.click(page.getByRole("button", { name: /^Access Pass/ }));
    await expect.poll(() => document.documentElement.getAttribute("data-mui-color-scheme")).toBe(mode);
    if (openUsers && store.getSnapshot().cards.azure_login_v2?.currentBaseCardStatus === "complete") {
      await expect.poll(() => {
        const status = store.getSnapshot().cards.access_pass_v2?.currentStatus;
        return status && status !== "loading" && status !== "blocked";
      }).toBeTruthy();
      const heading = page.getByRole("button", { name: "User accounts", exact: true });
      if (heading.element().getAttribute("aria-expanded") === "false") await userEvent.click(heading);
    }
  }

  it("shows its live private context in card info", async () => {
    const store = createAppContext();
    login(store);
    await render(store, "dark", false);
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).toBe("complete");
    flushSync(() => container.querySelector("#card-title-access_pass_v2")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true })));
    flushSync(() => document.body.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!.click());
    const viewer = container.querySelector('[aria-label="privateContext JSON"]')!;
    expect(viewer.textContent).toContain("currentPage");
    expect(viewer.textContent).toContain("membership");
    expect(viewer.textContent).not.toContain("baseCardContext");
    expect(viewer.textContent).not.toContain("appContext");
    expect(viewer.textContent).not.toContain("dispatch");
  });

  it("collapses completed user accounts, expands from the heading and keeps refresh separate", async () => {
    const store = createAppContext();
    login(store);
    await render(store, "dark", false);
    const heading = page.getByRole("button", { name: "User accounts", exact: true });
    const region = container.querySelector<HTMLElement>("#access-pass-v2-users")!;
    const refresh = page.getByRole("button", { name: "Refresh" });
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).toBe("complete");
    expect(heading.element().getAttribute("aria-expanded")).toBe("false");
    await expect.element(region).not.toBeVisible();
    expect(heading.element().firstElementChild?.getAttribute("data-testid")).toBe("KeyboardArrowDownIcon");
    const refreshBounds = refresh.element().getBoundingClientRect();
    expect(refreshBounds.width).toBeGreaterThanOrEqual(44);
    expect(refreshBounds.height).toBeGreaterThanOrEqual(44);
    const header = heading.element().parentElement!;
    const section = header.parentElement!;
    expect(section.getBoundingClientRect().height).toBeLessThanOrEqual(60);
    expect(section.getBoundingClientRect().right - refreshBounds.right).toBeLessThanOrEqual(10);
    expect(heading.element().getBoundingClientRect().width).toBeGreaterThan(header.getBoundingClientRect().width / 2);
    await userEvent.click(refresh);
    await expect.poll(() => mocks.listAccessPassUsers.mock.calls.length).toBe(2);
    expect(heading.element().getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(heading);
    await expect.element(region).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
    const checkbox = page.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID." });
    await userEvent.click(checkbox);
    await userEvent.click(heading);
    await expect.element(region).not.toBeVisible();
    expect(heading.element().getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(heading);
    await expect.element(region).toBeVisible();
    await expect.element(checkbox).toBeChecked();
    await userEvent.click(refresh);
    await expect.poll(() => mocks.listAccessPassUsers.mock.calls.length).toBe(3);
    expect(heading.element().getAttribute("aria-expanded")).toBe("true");
  });

  it("collapses user accounts when membership becomes complete", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValueOnce(false);
    const store = createAppContext();
    login(store);
    await render(store, "dark", false);
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).toBe("ready");
    const heading = page.getByRole("button", { name: "User accounts", exact: true });
    expect(heading.element().getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(page.getByRole("button", { name: "Refresh" }));
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).toBe("complete");
    expect(heading.element().getAttribute("aria-expanded")).toBe("false");
  });

  it("shows all tenant users and auto-completes verified internal privileged access without a button", async () => {
      mocks.listAccessPassUsers.mockResolvedValue([
        { id: "user-1", displayName: "First User", userPrincipalName: "first@example.com" },
        { id: "user-2", displayName: "Admin User", userPrincipalName: "adm_second@example.com" },
        { id: "user-3", displayName: "Guest User", userPrincipalName: "guest#EXT#@example.com" },
      ]);
      const store = createAppContext();
      login(store);
      await render(store);
      await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(3);
      expect(container.textContent).toContain("first@example.com");
      expect(container.textContent).toContain("adm_second@example.com");
      expect(container.textContent).toContain("guest#EXT#@example.com");
      expect(container.textContent).not.toContain("management level");
      await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).toBe("complete");
      expect(container.querySelector('#access-pass-v2-results [role="status"]')).not.toBeNull();
      expect(Array.from(container.querySelectorAll("button")).some((button) => /Mark Card/.test(button.textContent ?? ""))).toBe(false);
      expect(page.getByRole("button", { name: "Collapse results" }).element().getAttribute("aria-expanded")).toBe("true");
  });
  it("shows blocked prerequisites and force unlock independently of completion", async () => {
    const store = createAppContext();
    store.update("azure_login_v2", {
      title: "Company Azure Login", currentBaseCardStatus: "ready", currentStatus: "signed-out", azureAccount: null, azureTenantId: null,
    });
    await render(store);
    await expect.poll(() => container.textContent).toContain("creates a one-hour Temporary Access Pass");
    expect(page.getByRole("button", { name: "Company Azure Login (azure_login_v2)", exact: true }).element().textContent).toBe("Company Azure Login (azure_login_v2)");
    await userEvent.click(page.getByRole("button", { name: "click here to force unlock this card." }));
    await expect.poll(() => container.textContent).toContain("This card is force-unlocked");
    expect(container.textContent).toContain("Sign in with Company Azure Login to load users.");
    expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "blocked", currentStatus: "blocked" });
    expect(mocks.listAccessPassUsers).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
    await userEvent.click(page.getByRole("button", { name: /This card is force-unlocked/ }));
    expect(container.textContent).toContain("The following prerequisites are incomplete");
    login(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    expect(container.textContent).toContain("Test User");
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).toBe("complete");
  });

  it("logs photo ID confirmation and pass creation only when create is clicked", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    const checkbox = page.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID." });
    await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
    await userEvent.click(checkbox);
    expect(mocks.logEvent).not.toHaveBeenCalled();
    await userEvent.click(checkbox);
    expect(mocks.logEvent).not.toHaveBeenCalled();
    await userEvent.click(checkbox);
    await userEvent.click(page.getByRole("button", { name: "Create Access Pass", exact: true }));
    expect(mocks.logEvent).toHaveBeenCalledTimes(2);
    expect(mocks.logEvent).toHaveBeenNthCalledWith(1, "accessPassPhotoIdCheckboxToggled", expect.objectContaining({
      actorUserPrincipalName: "manager@example.com",
      targetUserId: "user-1",
      targetUserPrincipalName: "adm_test@example.com",
      actionType: "photoIdConfirmed",
      actionDescription: "I confirm that I have verified the Photo ID of user Test User adm_test@example.com.",
    }));
    expect(mocks.logEvent).toHaveBeenNthCalledWith(2, "accessPassCreateButtonClicked", expect.objectContaining({
      actorUserPrincipalName: "manager@example.com",
      targetUserId: "user-1",
      targetUserPrincipalName: "adm_test@example.com",
      actionType: "startCreatePass",
    }));
  });

  it.each(["adm_test@example.com", "test@example.com"])("logs confirmed creation and recreation for %s", async (targetUserPrincipalName) => {
    mocks.listAccessPassUsers.mockResolvedValue([{ id: "user-1", displayName: "Test User", userPrincipalName: targetUserPrincipalName }]);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
    expect(mocks.logEvent).not.toHaveBeenCalled();
    expect(page.getByRole("button", { name: "Create Access Pass", exact: true }).element().hasAttribute("disabled")).toBe(true);
    const checkbox = page.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID." });
    await userEvent.click(checkbox);
    await userEvent.click(page.getByRole("button", { name: "Create Access Pass", exact: true }));
    expect(mocks.logEvent).toHaveBeenCalledTimes(2);
    await expect.poll(() => container.textContent).toContain("New Temporary Access Pass:");
    await userEvent.click(page.getByRole("button", { name: "Create Again", exact: true }));
    expect(mocks.logEvent).toHaveBeenCalledTimes(2);
    await userEvent.click(checkbox);
    await userEvent.click(page.getByRole("button", { name: "Create Again", exact: true }));
    expect(mocks.logEvent).toHaveBeenCalledTimes(4);
    expect(mocks.logEvent).toHaveBeenNthCalledWith(3, "accessPassPhotoIdCheckboxToggled", expect.objectContaining({
      actorUserPrincipalName: "manager@example.com",
      targetUserId: "user-1",
      targetUserPrincipalName,
      actionType: "photoIdConfirmed",
    }));
    expect(mocks.logEvent).toHaveBeenNthCalledWith(4, "accessPassCreateButtonClicked", expect.objectContaining({
      actorUserPrincipalName: "manager@example.com",
      targetUserId: "user-1",
      targetUserPrincipalName,
      actionType: "startCreatePass",
    }));
    await expect.poll(() => mocks.createTemporaryAccessPassForUser.mock.calls.length).toBe(2);
  });

  for (const mode of ["light", "dark"] as const) {
    it.each([true, false])(`uses accessible result colours in ${mode} for membership %s`, async (member) => {
      mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(member);
      const store = createAppContext();
      login(store);
      await render(store, mode, false);
      await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentStatus).toBe(member ? "complete" : "ready");
      if (!member) await userEvent.click(page.getByRole("button", { name: "View results" }));
      const result = container.querySelector<HTMLElement>('#access-pass-v2-results [role="status"]')!;
      const expected = document.createElement("span");
      expected.style.color = theme.colorSchemes[mode]!.palette.card.summary[member ? "complete" : "warning"];
      document.body.appendChild(expected);
      const expectedColor = getComputedStyle(expected).color;
      expected.remove();
      const color = getComputedStyle(result).color;
      expect(color).toBe(expectedColor);
      expect(getContrastRatio(color, theme.colorSchemes[mode]!.palette.background.paper)).toBeGreaterThanOrEqual(4.5);
    });

    it(`preserves creation, masking, card completion and subtle accessible colours in ${mode}`, async () => {
      const store = createAppContext();
      login(store);
      await render(store, mode);
      await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
      await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
      const createButton = () => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Create Access Pass")!;
      expect(createButton().disabled).toBe(true);
      expect(getComputedStyle(createButton()).backgroundImage).toBe("none");
      expect(mocks.resetUserPassword).not.toHaveBeenCalled();
      await userEvent.click(page.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID." }));
      expect(createButton().disabled).toBe(false);
      const warning = theme.colorSchemes[mode]!.palette.warning;
      const expectedStyle = document.createElement("div").style;
      expectedStyle.backgroundImage = `linear-gradient(135deg, ${warning.light}, ${warning.main})`;
      expect(getComputedStyle(createButton()).backgroundImage).toBe(expectedStyle.backgroundImage);
      await userEvent.click(page.getByRole("button", { name: "Create Access Pass", exact: true }));
      await expect.poll(() => container.textContent).toContain("New Temporary Access Pass:");
      expect(container.textContent).not.toContain("test-pass-secret");
      expect(container.textContent).toContain("*".repeat("test-pass-secret".length));
      expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
      expect(JSON.stringify(store.getSnapshot())).not.toContain("test-pass-secret");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d")!;
      const rgb = (colour: string) => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
        return `rgb(${r}, ${g}, ${b})`;
      };
      const checkContrast = () => {
        const table = container.querySelector("table")!;
        const rows = Array.from(table.querySelectorAll("tbody tr"));
        const background = rgb(getComputedStyle(rows[0]).backgroundColor);
        const surface = rgb(getComputedStyle(table.parentElement!).backgroundColor);
        expect(getContrastRatio(background, surface)).toBeLessThan(1.3);
        for (const row of rows) expect(rgb(getComputedStyle(row).backgroundColor)).toBe(background);
        for (const element of table.querySelectorAll("tbody td, tbody .MuiTypography-root, tbody a")) {
          expect(getContrastRatio(rgb(getComputedStyle(element).color), background), element.textContent ?? "").toBeGreaterThanOrEqual(4.5);
        }
        return background;
      };
      checkContrast();
      expect(container.textContent).not.toContain("Confirm that the person has signed in");
      expect(container.querySelector("#access-pass-v2-delivery-user-1")).toBeNull();
      expect(Array.from(container.querySelectorAll("button")).some((button) => button.textContent === "Mark Complete")).toBe(false);
      expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
      await userEvent.click(page.getByRole("button", { name: "Create Again", exact: true }));
      expect(container.querySelector<HTMLInputElement>("#access-pass-v2-photo-id-user-1")!.checked).toBe(false);
      expect(Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Create Again")!.disabled).toBe(true);
    });
  }

  it("allows non-members to create passes but not change card completion", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    await expect.poll(() => container.querySelector('[data-issue="notMember"]')).not.toBeNull();
    expect(container.textContent).not.toContain("Grant Consent");
    await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
    await userEvent.click(page.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID." }));
    await userEvent.click(page.getByRole("button", { name: "Create Access Pass", exact: true }));
    await expect.poll(() => container.textContent).toContain("New Temporary Access Pass:");
    expect(mocks.createTemporaryAccessPassForUser).toHaveBeenCalled();
    expect(store.getSnapshot().cards.access_pass_v2).not.toMatchObject({ currentBaseCardStatus: "complete" });
  });

  it("keeps the silent access retry usable at narrow widths when consent is needed", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockRejectedValue(new Error("consent_required"));
    const store = createAppContext();
    login(store);
    container.style.width = "320px";
    await render(store);
    await expect.poll(() => container.querySelector('[data-issue="consent"]')).not.toBeNull();
    const retry = page.getByRole("button", { name: "Refresh" }).element();
    const bounds = container.getBoundingClientRect();
    for (const action of [retry]) {
      const rect = action.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual(bounds.left);
      expect(rect.right).toBeLessThanOrEqual(bounds.right);
    }
    expect(container.textContent).not.toContain("Grant Consent");
    expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth);
  });

  it("opens prerequisites for a user lookup denial and keeps results closed until completion", async () => {
    const denied = '403 /users?$select=id,displayName,userPrincipalName: {"error":{"code":"Authorization_RequestDenied","message":"Insufficient privileges to complete the operation."}}';
    mocks.listAccessPassUsers.mockRejectedValueOnce(new Error(denied));
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelector('#access-pass-v2-prerequisites [data-issue="role"]')).not.toBeNull();
    expect(page.getByRole("alert").all()).toHaveLength(1);
    expect(container.textContent).not.toContain("Authorization_RequestDenied");
    expect(page.getByRole("button", { name: "Collapse prerequisites" }).element().getAttribute("aria-expanded")).toBe("true");
    expect(page.getByRole("button", { name: "View results" }).element().getAttribute("aria-expanded")).toBe("false");
    expect(page.getByRole("button", { name: "Refresh" }).all()).toHaveLength(1);
    const refresh = page.getByRole("button", { name: "Refresh" }).element();
    expect(refresh.querySelector('[data-testid="RefreshIcon"]')).not.toBeNull();
    const heading = page.getByRole("button", { name: "User accounts", exact: true }).element();
    expect(refresh.textContent).toBe("Refresh");
    expect(refresh.getBoundingClientRect().left).toBeGreaterThanOrEqual(heading.getBoundingClientRect().right);
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(true);
    await userEvent.click(page.getByRole("button", { name: "Refresh" }));
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    expect(container.querySelector("[data-issue]")).toBeNull();
    await expect.poll(() => page.getByRole("button", { name: "Collapse results" }).element().getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(page.getByRole("button", { name: "Collapse results" }));
    expect(page.getByRole("button", { name: "View results" }).element().getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps operation failures in the action content, not the panels", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    mocks.resetUserPassword.mockRejectedValueOnce(new Error("Password reset failed"));
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
    await userEvent.click(page.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID." }));
    await userEvent.click(page.getByRole("button", { name: "Create Access Pass", exact: true }));
    await expect.poll(() => container.textContent).toContain("Password reset failed");
    expect(container.querySelector("#access-pass-v2-prerequisites")?.textContent).not.toContain("Password reset failed");
    expect(container.querySelector("#access-pass-v2-results")?.textContent).not.toContain("Password reset failed");
    expect(page.getByRole("button", { name: "View results" }).element().getAttribute("aria-expanded")).toBe("false");
  });

  it("ignores stored manual completion and opens results only for verified membership", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      identityKey: JSON.stringify([account.homeAccountId, account.environment, "tenant-1"]),
      cardCompleted: true,
    }));
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).toBe("complete");
    expect(page.getByRole("button", { name: "Collapse results" }).element().getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector('#access-pass-v2-results [role="status"]')).not.toBeNull();
  });

  it("allows external users to create passes but not change card completion", async () => {
    mocks.isSignedInUserInternalMember.mockResolvedValue(false);
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(true);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelector('[data-issue="notMember"]')).not.toBeNull();
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
    await userEvent.click(page.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID." }));
    await userEvent.click(page.getByRole("button", { name: "Create Access Pass", exact: true }));
    await expect.poll(() => container.textContent).toContain("New Temporary Access Pass:");
    expect(mocks.createTemporaryAccessPassForUser).toHaveBeenCalled();
  });

  it("keeps completion unavailable on membership failure and auto-completes after retry", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockRejectedValueOnce(new Error("Graph unavailable"));
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelector('[data-issue="failed"]')).not.toBeNull();
    expect(store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).not.toBe("complete");
    await userEvent.click(page.getByRole("button", { name: "Refresh" }));
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentBaseCardStatus).toBe("complete");
    expect(container.querySelector("[data-issue]")).toBeNull();
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
  });

  it("shows the message and allows completion with an empty tenant-user list", async () => {
    mocks.listAccessPassUsers.mockResolvedValue([]);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.textContent).toContain("No users were found in the selected tenant.");
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
  });

  it.each([true, false])("runs users concurrently and isolates failures without changing card completion (%s)", async (member) => {
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(member);
    mocks.listAccessPassUsers.mockResolvedValue([
      { id: "user-1", displayName: "First User", userPrincipalName: "first@example.com" },
      { id: "user-2", displayName: "Second User", userPrincipalName: "second@example.com" },
    ]);
    const first = deferred<void>();
    const second = deferred<void>();
    mocks.resetUserPassword.mockImplementation((_account, userId) => userId === "user-1" ? first.promise : second.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    const status = member ? "complete" : "ready";
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentStatus).toBe(status);
    const cardBefore = store.getSnapshot().cards.access_pass_v2;
    const observedStatuses: string[] = [];
    const unsubscribe = store.subscribe(() => observedStatuses.push(store.getSnapshot().cards.access_pass_v2!.currentStatus));
    try {
      await userEvent.click(page.getByRole("row", { name: /First User/ }).getByRole("button", { name: "Access Pass", exact: true }));
      await userEvent.click(page.getByRole("row", { name: /Second User/ }).getByRole("button", { name: "Access Pass", exact: true }));
      const firstRegion = page.getByRole("region", { name: "Access pass for First User" });
      const secondRegion = page.getByRole("region", { name: "Access pass for Second User" });
      await userEvent.click(firstRegion.getByRole("checkbox"));
      await userEvent.click(secondRegion.getByRole("checkbox"));
      await userEvent.click(firstRegion.getByRole("button", { name: "Create Access Pass", exact: true }));
      await userEvent.click(secondRegion.getByRole("button", { name: "Create Access Pass", exact: true }));
      await expect.poll(() => mocks.resetUserPassword.mock.calls.map((call) => call[1])).toEqual(["user-1", "user-2"]);
      expect(mocks.createTemporaryAccessPassForUser).not.toHaveBeenCalled();
      expect(store.getSnapshot().cards.access_pass_v2).toEqual(cardBefore);
      second.reject(new Error("Second user's password reset denied"));
      await expect.poll(() => secondRegion.element().textContent).toContain("Second user's password reset denied");
      expect(firstRegion.element().textContent).not.toContain("denied");
      expect(page.getByRole("row", { name: /First User/ }).getByRole("button").element().hasAttribute("disabled")).toBe(true);
      first.resolve(undefined);
      await expect.poll(() => firstRegion.element().textContent).toContain("New Temporary Access Pass:");
      expect(secondRegion.element().textContent).not.toContain("New Temporary Access Pass:");
      expect(mocks.createTemporaryAccessPassForUser).toHaveBeenCalledExactlyOnceWith(account, "user-1", "tenant-1", expect.any(AbortSignal));
      expect(store.getSnapshot().cards.access_pass_v2).toEqual(cardBefore);
      expect(observedStatuses.every((value) => value === status)).toBe(true);
    } finally {
      unsubscribe();
      first.resolve(undefined);
      second.resolve(undefined);
    }
  });

  it("keeps a user workflow running across pagination, collapse and refresh", async () => {
    mocks.listAccessPassUsers.mockResolvedValue(Array.from({ length: 201 }, (_, index) => ({
      id: `user-${index + 1}`, displayName: `Person ${index + 1}`, userPrincipalName: `person${index + 1}@example.com`,
    })));
    const reset = deferred<void>();
    mocks.resetUserPassword.mockReturnValueOnce(reset.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(200);
    await userEvent.click(page.getByRole("row", { name: /^Person 1 / }).getByRole("button", { name: "Access Pass", exact: true }));
    const region = page.getByRole("region", { name: "Access pass for Person 1", exact: true });
    await userEvent.click(region.getByRole("checkbox"));
    await userEvent.click(region.getByRole("button", { name: "Create Access Pass", exact: true }));
    await expect.poll(() => mocks.resetUserPassword.mock.calls.length).toBe(1);
    await userEvent.click(page.getByRole("button", { name: "Next", exact: true }));
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    await userEvent.click(page.getByRole("row", { name: /^Person 201 / }).getByRole("button", { name: "Access Pass", exact: true }));
    const lastRegion = page.getByRole("region", { name: "Access pass for Person 201", exact: true });
    await userEvent.click(lastRegion.getByRole("checkbox"));
    await userEvent.click(page.getByRole("button", { name: "Refresh" }));
    await expect.poll(() => mocks.listAccessPassUsers.mock.calls.length).toBe(2);
    await expect.element(lastRegion.getByRole("checkbox")).toBeChecked();
    await userEvent.click(page.getByRole("button", { name: "User accounts", exact: true }));
    reset.resolve(undefined);
    await expect.poll(() => mocks.createTemporaryAccessPassForUser.mock.calls.length).toBe(1);
    await userEvent.click(page.getByRole("button", { name: "User accounts", exact: true }));
    await userEvent.click(page.getByRole("button", { name: "Prev", exact: true }));
    await expect.poll(() => region.element().textContent).toContain("New Temporary Access Pass:");
    expect(store.getSnapshot().cards.access_pass_v2?.currentStatus).toBe("complete");
    expect(mocks.resetUserPassword).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(store.getSnapshot())).not.toContain("test-pass-secret");
  });

  it("hides stale users on refresh failure without losing an in-flight result", async () => {
    const reset = deferred<void>();
    mocks.resetUserPassword.mockReturnValueOnce(reset.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
    await userEvent.click(page.getByRole("checkbox"));
    await userEvent.click(page.getByRole("button", { name: "Create Access Pass", exact: true }));
    await expect.poll(() => mocks.resetUserPassword.mock.calls.length).toBe(1);
    mocks.listAccessPassUsers.mockRejectedValueOnce(new Error("User lookup failed"));
    await userEvent.click(page.getByRole("button", { name: "Refresh" }));
    await expect.poll(() => container.querySelector('[data-issue="failed"]')).not.toBeNull();
    expect(container.textContent).not.toContain("User lookup failed");
    expect(container.querySelectorAll("tbody tr")).toHaveLength(0);
    reset.resolve(undefined);
    await expect.poll(() => mocks.createTemporaryAccessPassForUser.mock.calls.length).toBe(1);
    await userEvent.click(page.getByRole("button", { name: "Refresh" }));
    await expect.poll(() => container.textContent).toContain("New Temporary Access Pass:");
    expect(container.querySelector("[data-issue]")).toBeNull();
    expect(mocks.resetUserPassword).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().cards.access_pass_v2?.currentStatus).toBe("complete");
  });

  it("keeps completion and places a failed reset prerequisite warning only in its panel", async () => {
    const check = deferred<"enabled" | "disabled">();
    mocks.getTemporaryAccessPassPolicyState.mockReturnValueOnce(check.promise);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2?.currentStatus).toBe("complete");
    const cardBefore = store.getSnapshot().cards.access_pass_v2;
    const action = page.getByRole("button", { name: "Access Pass", exact: true });
    expect(action.element().hasAttribute("disabled")).toBe(true);
    check.reject(new Error("403 /policies/authenticationMethodsPolicy: Access denied"));
    await expect.poll(() => container.querySelector('#access-pass-v2-prerequisites [data-issue="role"]')).not.toBeNull();
    const warning = container.querySelector("[data-issue]")!.textContent!;
    expect(page.getByRole("button", { name: "Collapse prerequisites" }).element().getAttribute("aria-expanded")).toBe("true");
    expect(action.element().hasAttribute("disabled")).toBe(true);
    expect(container.querySelector("#card-title-access_pass_v2")?.textContent).not.toContain(warning);
    expect(container.querySelector("#access-pass-v2-results")?.textContent).not.toContain(warning);
    expect(container.querySelector("table")?.textContent).not.toContain(warning);
    expect(store.getSnapshot().cards.access_pass_v2).toEqual(cardBefore);
    expect(mocks.ensureTemporaryAccessPassEnabled).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
    await userEvent.click(page.getByRole("button", { name: "Refresh", exact: true }));
    await expect.poll(() => action.element().hasAttribute("disabled")).toBe(false);
    expect(container.querySelector("[data-issue]")).toBeNull();
    expect(store.getSnapshot().cards.access_pass_v2).toEqual(cardBefore);
  });
});
