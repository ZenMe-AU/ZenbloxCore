/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material";
import { expect, it, vi } from "vitest";
import theme from "../../../theme";
import { DeploymentDetails, ResourceGroupList, VerificationNotice } from "../ResourceProvisioning";
import { useProvisioning, type UseProvisioning } from "../useProvisioning";
import type { ProvisionModule } from "../provisioning";
import { AzureHttpError } from "../../../api/azureFetch";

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

it("renders typed update failures without raw errors in rows, details or state", async () => {
  const module: ProvisionModule = { id: "infra", label: "Infra", tasks: [{
    key: "storage", label: "Create storage", run: async () => { throw new AzureHttpError(403, "sensitive response body"); },
  }] };
  let provisioning: UseProvisioning | undefined;
  function Harness() {
    provisioning = useProvisioning([module]);
    return <>
      <ResourceGroupList title="Resources" groups={[{ id: "group", name: "group", rows: [{
        key: "storage", type: "Storage account", name: "storage", taskIds: ["infra:storage"],
      }] }]} provisioning={provisioning} />
      <DeploymentDetails provisioning={provisioning} />
    </>;
  }
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const correlationId = "1234567890abcdef1234567890abcdef";
  try {
    await act(async () => root.render(<ThemeProvider theme={theme}><Harness /></ThemeProvider>));
    await act(async () => expect(await provisioning!.run(false, correlationId)).toBe(false));
    expect(provisioning!.state["infra:storage"].error).toEqual({ kind: "forbidden", code: "403" });
    expect(container.textContent).toContain("Azure denied this update.");
    expect(container.textContent).not.toContain("sensitive");
    expect(JSON.stringify(provisioning!.state)).not.toContain("sensitive");
    expect(log).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ correlationId, taskId: "infra:storage", kind: "forbidden" }));
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive");
  } finally {
    await act(async () => root.unmount());
    container.remove();
    log.mockRestore();
  }
});
