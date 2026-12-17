/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTemporaryAccessPassForUser, ensureTemporaryAccessPassEnabled, getTemporaryAccessPassPolicyState, resetUserPassword } from "../api";

const mocks = vi.hoisted(() => ({ getToken: vi.fn(), fetch: vi.fn() }));
vi.mock("../../../auth/msal", () => ({ getToken: mocks.getToken }));
vi.mock("../../../api/azureFetch", () => ({ azFetch: mocks.fetch, GRAPH: "https://graph.microsoft.com/v1.0" }));
const account = { homeAccountId: "home", environment: "login.microsoftonline.com", tenantId: "tenant-1", localAccountId: "local", username: "operator@example.com" };

describe("Access Pass workflow cancellation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getToken.mockResolvedValue("test-token");
  });
  afterEach(() => vi.useRealTimers());

  it.each(["enabled", "disabled"] as const)("checks the %s policy without changing it", async (state) => {
    mocks.fetch.mockResolvedValueOnce({ state });
    expect(await getTemporaryAccessPassPolicyState(account, "tenant-1")).toBe(state);
    expect(mocks.fetch).toHaveBeenCalledExactlyOnceWith("test-token", "https://graph.microsoft.com/v1.0",
      "/policies/authenticationMethodsPolicy/authenticationMethodConfigurations/TemporaryAccessPass", { signal: undefined });
  });

  it("rejects an invalid policy response instead of treating it as verified", async () => {
    mocks.fetch.mockResolvedValueOnce({});
    await expect(getTemporaryAccessPassPolicyState(account, "tenant-1")).rejects.toThrow("invalid Temporary Access Pass policy state");
  });

  it("does not enable the tenant policy after cancellation during its read", async () => {
    const controller = new AbortController();
    const reason = new Error("Azure session changed");
    mocks.fetch.mockImplementationOnce(() => {
      controller.abort(reason);
      return { state: "disabled" };
    });
    await expect(ensureTemporaryAccessPassEnabled(account, "tenant-1", controller.signal)).rejects.toBe(reason);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetch.mock.calls[0][3]).toEqual({ signal: controller.signal });
  });

  for (const { name, run } of [
    { name: "password reset", run: (signal: AbortSignal) => resetUserPassword(account, "user-1", "random-password", "tenant-1", signal) },
    { name: "pass creation", run: (signal: AbortSignal) => createTemporaryAccessPassForUser(account, "user-1", "tenant-1", signal) },
  ]) {
    it(`does not start ${name} when cancellation occurs during token acquisition`, async () => {
      let resolve!: (token: string) => void;
      mocks.getToken.mockReturnValueOnce(new Promise<string>((done) => { resolve = done; }));
      const controller = new AbortController();
      const reason = new Error("Azure session changed");
      const work = run(controller.signal);
      controller.abort(reason);
      resolve("test-token");
      await expect(work).rejects.toBe(reason);
      expect(mocks.fetch).not.toHaveBeenCalled();
    });

    it(`does not retry ${name} after the session changes`, async () => {
      vi.useFakeTimers();
      const controller = new AbortController();
      const reason = new Error("Azure session changed");
      mocks.fetch.mockRejectedValueOnce(new Error("409 Directory_ConcurrencyViolation concurrent requests conflict"));
      const assertion = expect(run(controller.signal)).rejects.toBe(reason);
      await vi.advanceTimersByTimeAsync(0);
      expect(mocks.fetch).toHaveBeenCalledTimes(1);
      controller.abort(reason);
      await vi.advanceTimersByTimeAsync(1000);
      await assertion;
      expect(mocks.fetch).toHaveBeenCalledTimes(1);
    });
  }
});
