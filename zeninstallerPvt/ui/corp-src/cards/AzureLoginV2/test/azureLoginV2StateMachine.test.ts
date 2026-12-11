/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { expect, it } from "vitest";
import { canTransition, getBaseCardContext, initialState, reducer, stateGraph, stateMachine, toBaseCardLifecycle } from "../stateMachine";
import type { AzureAccount } from "../../../types";

const account = {
  username: "org@example.com",
  homeAccountId: "home",
  environment: "login.microsoftonline.com",
  tenantId: "tenant-home",
  localAccountId: "local",
} as AzureAccount;

const tenants = [{ tenantId: "tenant-1", displayName: "Tenant One" }];
const grantConsent = { type: "consent-granted", tenantId: "tenant-1", clientId: "client-id" } as const;

it("owns the session and login workflow facts", () => {
  const signedOut = reducer(initialState, { type: "session-empty" });
  expect(getBaseCardContext(signedOut)).toMatchObject({ lifecycle: "ready", summary: "Sign in to Azure" });

  const signingIn = reducer(signedOut, { type: "login-requested" });
  expect(signingIn.lifecycle).toBe("signing-in");
  const failed = reducer(signingIn, { type: "login-failed", error: "Login failed" });
  expect(getBaseCardContext(failed)).toMatchObject({ lifecycle: "error", summary: "Login failed" });
  expect(reducer(failed, { type: "login-requested" }).privateContext.loginError).toBeNull();
});

it("owns tenant selection, confirmation, errors and logout", () => {
  const restored = reducer(initialState, { type: "session-restored", account, prefilledTenantId: "Tenant One", confirmedTenantId: null });
  expect(restored).toMatchObject({ lifecycle: "selecting-tenant", privateContext: { manualTenantId: "Tenant One" } });
  expect(getBaseCardContext(restored, tenants)).toMatchObject({
    cardId: "azure_login_v2",
    lifecycle: "action",
    summary: "Select a tenant",
  });
  expect(getBaseCardContext(restored, tenants)).not.toHaveProperty("tenants");
  expect(getBaseCardContext(restored, tenants)).not.toHaveProperty("manualTenantId");

  const confirming = reducer(restored, { type: "tenant-confirmation-started", tenantId: "tenant-1" });
  expect(getBaseCardContext(confirming).lifecycle).toBe("commit");
  const confirmed = reducer(confirming, { type: "tenant-confirmed", tenantId: "tenant-1", account });
  expect(getBaseCardContext(confirmed, tenants)).toMatchObject({ lifecycle: "action", summary: "org@example.com · Tenant One" });
  const consented = reducer(confirmed, grantConsent);
  expect(getBaseCardContext(consented, tenants)).toMatchObject({ lifecycle: "complete", summary: "org@example.com · Tenant One" });
  expect(reducer(consented, { type: "consent-unconfirmed" }).lifecycle).toBe("tenant-confirmed");

  const retrying = reducer(consented, { type: "tenant-confirmation-started", tenantId: "tenant-2" });
  const failed = reducer(retrying, { type: "tenant-confirmation-failed", error: "No access" });
  expect(getBaseCardContext(failed)).toMatchObject({ lifecycle: "error", summary: "No access" });
  expect(reducer(failed, { type: "logout-completed" })).toMatchObject({
    lifecycle: "signed-out",
    privateContext: { account: null, confirmedTenantId: null },
  });
});

it("maps every workflow state to BaseCard and rejects invalid events", () => {
  expect(stateMachine.graph).toBe(stateGraph);
  expect(Object.fromEntries(Object.keys(stateGraph).map((state) => [state, toBaseCardLifecycle(state as keyof typeof stateGraph)]))).toEqual({
    loading: "loading",
    unconfigured: "error",
    "signed-out": "ready",
    "signing-in": "action",
    "selecting-tenant": "action",
    "confirming-tenant": "commit",
    "tenant-confirmed": "action",
    "consent-granted": "complete",
    "consent-skipped": "complete",
    error: "error",
  });

  expect(canTransition(reducer(initialState, { type: "session-empty" }), "tenant-confirmed")).toBe(false);
  expect(() => reducer(reducer(initialState, { type: "session-empty" }), {
    type: "tenant-confirmed", tenantId: "tenant-1", account,
  })).toThrow("Cannot transition from signed-out to tenant-confirmed");
  expect(reducer(initialState, { type: "unconfigured" }).lifecycle).toBe("unconfigured");
});

it("completes explicit continuation without claiming consent and resets it on tenant changes", () => {
  expect(() => reducer(initialState, { type: "consent-skipped" })).toThrow("Confirm the Azure account and tenant");
  const confirmed = reducer(initialState, {
    type: "session-restored", account, prefilledTenantId: "tenant-1", confirmedTenantId: "tenant-1",
  });

  const skipped = reducer(confirmed, { type: "consent-skipped" });
  expect(getBaseCardContext(skipped, tenants)).toMatchObject({ lifecycle: "complete", stateMachine: { currentState: "consent-skipped" } });
  expect(getBaseCardContext(skipped, tenants).summary).toContain("Continuing without consent");
  const consented = reducer(skipped, grantConsent);
  expect(reducer(consented, { type: "consent-unconfirmed" }).lifecycle).toBe("consent-skipped");
  const confirming = reducer(skipped, { type: "tenant-confirmation-started", tenantId: "tenant-2" });
  expect(confirming.privateContext.consentSkipped).toBe(false);
  expect(() => reducer(confirming, { type: "consent-skipped" })).toThrow("Confirm the Azure account and tenant");
  expect(reducer(skipped, { type: "logout-completed" }).privateContext.consentSkipped).toBe(false);
});

it("requires the confirmed account and tenant and a client ID for granted consent", () => {
  const confirmed = reducer(initialState, {
    type: "session-restored", account, prefilledTenantId: "tenant-1", confirmedTenantId: "tenant-1",
  });
  expect(() => reducer({ ...confirmed, lifecycle: "tenant-confirmed", privateContext: { ...confirmed.privateContext, consentClientId: null, account: null } }, grantConsent))
    .toThrow("requires a confirmed account, tenant and Azure client ID");
  expect(() => reducer({ ...confirmed, lifecycle: "tenant-confirmed", privateContext: { ...confirmed.privateContext, consentClientId: null, confirmedTenantId: null } }, grantConsent))
    .toThrow("requires the confirmed tenant");
  expect(() => reducer(confirmed, { ...grantConsent, tenantId: "tenant-2" })).toThrow("requires the confirmed tenant");
  expect(() => reducer({ ...confirmed, lifecycle: "tenant-confirmed", privateContext: { ...confirmed.privateContext, consentClientId: null, confirmedTenantId: " " } }, { ...grantConsent, tenantId: " " }))
    .toThrow("requires a confirmed account, tenant and Azure client ID");
  expect(() => reducer(confirmed, { ...grantConsent, clientId: " " })).toThrow("requires a confirmed account, tenant and Azure client ID");
  const granted = reducer(confirmed, grantConsent);
  expect(granted.privateContext).toMatchObject({ confirmedTenantId: "tenant-1", consentClientId: "client-id" });
  expect(reducer(granted, { type: "consent-unconfirmed" }).privateContext.consentClientId).toBeNull();
});

it("toggles continuation off without revoking actual consent", () => {
  const confirmed = reducer(initialState, {
    type: "session-restored", account, prefilledTenantId: "tenant-1", confirmedTenantId: "tenant-1",
  });
  const skipped = reducer(confirmed, { type: "consent-skipped" });
  const cleared = reducer(skipped, { type: "consent-skip-cleared" });
  expect(cleared.privateContext.consentSkipped).toBe(false);
  expect(getBaseCardContext(cleared).lifecycle).toBe("action");
  const granted = reducer(skipped, grantConsent);
  const stillGranted = reducer(granted, { type: "consent-skip-cleared" });
  expect(stillGranted.privateContext.consentSkipped).toBe(false);
  expect(getBaseCardContext(stillGranted).lifecycle).toBe("complete");
});
