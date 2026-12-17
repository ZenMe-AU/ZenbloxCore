/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import InsufficientAccess from "../InsufficientAccess";

it("renders access details and only offers consent when requested", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const retry = vi.fn();
  const consent = vi.fn();
  const render = (props: Parameters<typeof InsufficientAccess>[0]) =>
    act(async () => root.render(<InsufficientAccess {...props} />));

  await render({ membership: "non-member", membershipError: null, onRetry: retry });
  expect(container.textContent).toContain("PrivilegedAccounts membership required");
  expect(container.textContent).toContain("Add the signed-in user to the PrivilegedAccounts group");
  expect(container.querySelectorAll("button")).toHaveLength(1);
  await act(async () => container.querySelector("button")!.click());
  expect(retry).toHaveBeenCalledOnce();

  await render({ membership: "external", membershipError: null, onRetry: retry });
  expect(container.textContent).toContain("Internal user required");
  expect(container.textContent).toContain("Sign in with an internal tenant member account");

  await render({ membership: "error", membershipError: "Graph unavailable", onRetry: retry });
  expect(container.textContent).toContain("Could not verify user access");
  expect(container.textContent).toContain("Graph unavailable");

  await render({ membership: "error", membershipError: "consent_required", onRetry: retry, onGrantConsent: consent });
  expect(container.textContent).toContain("Grant consent to verify your access.");
  expect(container.querySelectorAll("a")).toHaveLength(2);
  expect(container.textContent).not.toContain("consent_required");
  const buttons = container.querySelectorAll("button");
  expect(buttons).toHaveLength(2);
  expect(buttons[1].textContent).toBe("Grant Consent");
  await act(async () => buttons[1].click());
  expect(consent).toHaveBeenCalledOnce();
  await act(async () => root.unmount());
});
