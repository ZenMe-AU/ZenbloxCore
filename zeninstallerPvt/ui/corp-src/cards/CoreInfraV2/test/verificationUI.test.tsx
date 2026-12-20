/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import theme from "../../../theme";
import { DeploymentDetails, VerificationNotice } from "../ResourceProvisioning";
import { useProvisioning, type UseProvisioning } from "../useProvisioning";
import type { ProvisionModule } from "../provisioning";

it("shows unconfirmed updates as successful and rechecks them without another write", async () => {
  let confirmed = false;
  const write = vi.fn(async () => ({ status: "completed" as const, output: "created" }));
  const verify = vi.fn(async () => confirmed);
  const module: ProvisionModule = { id: "infra", label: "Infra", tasks: [{ key: "storage", label: "Create storage", run: write, verify }] };
  let provisioning: UseProvisioning | undefined;
  function Harness() {
    provisioning = useProvisioning([module]);
    return <><VerificationNotice provisioning={provisioning} /><DeploymentDetails provisioning={provisioning} /></>;
  }
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
    await act(async () => expect(await provisioning!.run()).toBe(true));
    expect(provisioning!.state["infra:storage"]).toMatchObject({ status: "completed", verification: "manual" });
    expect(container.textContent).toContain("Updated, verify manually");
    expect(container.textContent).toContain("Completed, verify manually");
    confirmed = true;
    const recheck = [...container.querySelectorAll("button")].find((button) => button.textContent === "Recheck updates")!;
    await act(async () => recheck.click());
    expect(provisioning!.state["infra:storage"]).toMatchObject({ status: "completed", verification: "verified" });
    expect(container.textContent).not.toContain("Updated, verify manually");
    expect(container.textContent).toContain("Verified");
    expect(write).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    warning.mockRestore();
  }
});
