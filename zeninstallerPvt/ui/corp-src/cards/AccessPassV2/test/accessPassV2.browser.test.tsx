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
  temporaryAccessPassMethodExists: vi.fn(), getMsal: vi.fn(),
  isSignedInUserInAccessPassGroup: vi.fn(), isSignedInUserInternalMember: vi.fn(),
  logEvent: vi.fn(),
}));
vi.mock("../api", () => mocks);
vi.mock("../../../auth/msal", () => ({ getMsal: mocks.getMsal }));
vi.mock("../../../monitor/telemetry", () => ({ logEvent: mocks.logEvent }));

const account = { homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant-1", localAccountId: "local", username: "manager@example.com" };
const readyMessage = "Access to backup administrators have been verified, we are ready to lock down the environment.";
function login(store: AppContext) {
  store.update("azure_login_v2", {
    title: "Azure login 2", currentBaseCardStatus: "complete", currentStatus: "tenant-confirmed", azureAccount: account, azureTenantId: "tenant-1",
  });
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
  async function render(store: AppContext, mode: "light" | "dark" = "dark") {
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
  }

  it("shows all returned tenant users and toggles completion before any listed user is complete", async () => {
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
      const cardButton = () => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Mark Card Complete")!;
      expect(cardButton().disabled).toBe(false);
      expect(cardButton().parentElement?.textContent).toContain(readyMessage);
      expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "ready" });
      await userEvent.click(page.getByRole("button", { name: "Mark Card Complete" }));
      await expect.poll(() => store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
      expect(container.textContent).toContain(readyMessage);
      await userEvent.click(page.getByRole("button", { name: "Mark Card Incomplete" }));
      await expect.poll(() => store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "ready" });
      expect(cardButton().disabled).toBe(false);
      expect(container.textContent).toContain(readyMessage);
  });
  it("shows blocked prerequisites and force unlock independently of completion", async () => {
    const store = createAppContext();
    store.update("azure_login_v2", {
      title: "Azure login 2", currentBaseCardStatus: "ready", currentStatus: "signed-out", azureAccount: null, azureTenantId: null,
    });
    await render(store);
    await expect.poll(() => container.textContent).toContain("Create a one-hour Temporary Access Pass");
    expect(page.getByRole("button", { name: "Azure login 2 (azure_login_v2)", exact: true }).element().textContent).toBe("Azure login 2 (azure_login_v2)");
    await userEvent.click(page.getByRole("button", { name: "click here to force unlock this card." }));
    await expect.poll(() => container.textContent).toContain("This card is force-unlocked");
    expect(container.textContent).toContain("Checking internal user status and PrivilegedAccounts membership");
    expect(page.getByRole("button", { name: "Mark Card Complete" }).element().hasAttribute("disabled")).toBe(true);
    expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "blocked", currentStatus: "blocked" });
    expect(mocks.listAccessPassUsers).not.toHaveBeenCalled();
    expect(mocks.resetUserPassword).not.toHaveBeenCalled();
    await userEvent.click(page.getByRole("button", { name: /This card is force-unlocked/ }));
    expect(container.textContent).toContain("The following prerequisites are incomplete");
    login(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    expect(container.textContent).toContain("Test User");
    expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "ready" });
  });

  it("logs each photo ID checkbox toggle with the signed-in and selected users", async () => {
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.querySelectorAll("tbody tr").length).toBe(1);
    const checkbox = page.getByRole("checkbox", { name: "I verified the selected user's identity against their photo ID." });
    await userEvent.click(page.getByRole("button", { name: "Access Pass", exact: true }));
    await userEvent.click(checkbox);
    expect(mocks.logEvent).toHaveBeenNthCalledWith(1, "accessPassPhotoIdCheckboxToggled", {
      actorUserPrincipalName: "manager@example.com",
      targetUserId: "user-1",
      targetUserPrincipalName: "adm_test@example.com",
      checked: true,
    });
    await userEvent.click(checkbox);
    expect(mocks.logEvent).toHaveBeenNthCalledWith(2, "accessPassPhotoIdCheckboxToggled", {
      actorUserPrincipalName: "manager@example.com",
      targetUserId: "user-1",
      targetUserPrincipalName: "adm_test@example.com",
      checked: false,
    });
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
    const properties = {
      actorUserPrincipalName: "manager@example.com",
      targetUserId: "user-1",
      targetUserPrincipalName,
    };
    await userEvent.click(checkbox);
    await userEvent.click(page.getByRole("button", { name: "Create Access Pass", exact: true }));
    expect(mocks.logEvent).toHaveBeenNthCalledWith(2, "accessPassCreateButtonClicked", properties);
    await expect.poll(() => container.textContent).toContain("New Temporary Access Pass:");
    await userEvent.click(page.getByRole("button", { name: "Create Again", exact: true }));
    expect(mocks.logEvent).toHaveBeenCalledTimes(2);
    await userEvent.click(checkbox);
    await userEvent.click(page.getByRole("button", { name: "Create Again", exact: true }));
    expect(mocks.logEvent).toHaveBeenNthCalledWith(4, "accessPassCreateButtonClicked", properties);
    await expect.poll(() => mocks.createTemporaryAccessPassForUser.mock.calls.length).toBe(2);
  });

  for (const mode of ["light", "dark"] as const) {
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
      expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "ready" });
      const cardCompleteButton = () => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Mark Card Complete")!;
      expect(cardCompleteButton().disabled).toBe(false);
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
      await expect.poll(() => cardCompleteButton().disabled).toBe(false);
      expect(store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "ready" });
      await userEvent.click(page.getByRole("button", { name: "Mark Card Complete" }));
      await expect.poll(() => store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
      expect(page.getByRole("button", { name: "Mark Card Incomplete" }).element().hasAttribute("disabled")).toBe(false);
      await userEvent.click(page.getByRole("button", { name: "Mark Card Incomplete" }));
      await expect.poll(() => store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "ready" });
      expect(cardCompleteButton().disabled).toBe(false);
      expect(container.textContent).toContain(readyMessage);
      await userEvent.click(page.getByRole("button", { name: "Create Again", exact: true }));
      expect(container.querySelector<HTMLInputElement>("#access-pass-v2-photo-id-user-1")!.checked).toBe(false);
      expect(Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Create Again")!.disabled).toBe(true);
    });
  }

  it("blocks non-members from seeing users and changing completion", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(false);
    const store = createAppContext();
    login(store);
    await render(store);
    const warning = "PrivilegedAccounts membership required";
    await expect.poll(() => container.textContent).toContain(warning);
    expect(container.textContent).not.toContain(readyMessage);
    const button = page.getByRole("button", { name: "Mark Card Complete" }).element();
    expect(button.hasAttribute("disabled")).toBe(true);
    const retry = page.getByRole("button", { name: "Retry Access Check" }).element();
    expect(container.textContent).not.toContain("Grant Consent");
    expect(retry.getBoundingClientRect().width).toBeLessThan(retry.parentElement!.getBoundingClientRect().width);
    expect(container.querySelector("table")).toBeNull();
    expect(mocks.listAccessPassUsers).not.toHaveBeenCalled();
    expect(store.getSnapshot().cards.access_pass_v2).not.toMatchObject({ currentBaseCardStatus: "complete" });
  });

  it("keeps warning actions usable at narrow widths when consent is needed", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockRejectedValue(new Error("consent_required"));
    const store = createAppContext();
    login(store);
    container.style.width = "320px";
    await render(store);
    await expect.poll(() => container.textContent).toContain("Could not verify user access");
    const retry = page.getByRole("button", { name: "Retry Access Check" }).element();
    const consent = page.getByRole("button", { name: "Grant Consent" }).element();
    const bounds = container.getBoundingClientRect();
    for (const action of [retry, consent]) {
      const rect = action.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual(bounds.left);
      expect(rect.right).toBeLessThanOrEqual(bounds.right);
    }
    expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth);
  });

  it("blocks external users even if they belong to the privileged group", async () => {
    mocks.isSignedInUserInternalMember.mockResolvedValue(false);
    mocks.isSignedInUserInAccessPassGroup.mockResolvedValue(true);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.textContent).toContain("Internal user required");
    expect(page.getByRole("button", { name: "Mark Card Complete" }).element().hasAttribute("disabled")).toBe(true);
    expect(container.querySelector("table")).toBeNull();
  });

  it("keeps completion disabled on membership failure and allows retry from the bottom of the card", async () => {
    mocks.isSignedInUserInAccessPassGroup.mockRejectedValueOnce(new Error("Graph unavailable"));
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.textContent).toContain("Could not verify user access");
    expect(container.textContent).not.toContain(readyMessage);
    const button = () => page.getByRole("button", { name: "Mark Card Complete" }).element();
    expect(button().hasAttribute("disabled")).toBe(true);
    await userEvent.click(page.getByRole("button", { name: "Retry Access Check" }));
    await expect.poll(() => button().hasAttribute("disabled")).toBe(false);
    expect(container.textContent).not.toContain("Could not verify user access");
    expect(container.textContent).toContain(readyMessage);
    await userEvent.click(page.getByRole("button", { name: "Mark Card Complete" }));
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
  });

  it("shows the message and allows completion with an empty tenant-user list", async () => {
    mocks.listAccessPassUsers.mockResolvedValue([]);
    const store = createAppContext();
    login(store);
    await render(store);
    await expect.poll(() => container.textContent).toContain("No users were found in the selected tenant.");
    expect(container.textContent).toContain(readyMessage);
    await userEvent.click(page.getByRole("button", { name: "Mark Card Complete" }));
    await expect.poll(() => store.getSnapshot().cards.access_pass_v2).toMatchObject({ currentBaseCardStatus: "complete" });
  });
});
