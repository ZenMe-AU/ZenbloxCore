/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContext } from "../../appContext";
import type { AccountInfo } from "@azure/msal-browser";
import type { getBaseCardContext } from "./stateMachine";
import type { ConsentResult, ConsentScope } from "./consent";
import type { Lifecycle } from "./stateMachine";

export type AzureLoginAccount = AccountInfo;
export type AzureLoginTenant = {
  tenantId: string;
  displayName: string;
  defaultDomain?: string;
};

export type ConsentState =
  | { lifecycle: "consent-granted"; permissionsUrl: string }
  | { lifecycle: Exclude<Lifecycle, "consent-granted"> };

export interface UseAzureLoginV2 {
  /** Public BaseCard projection for presentation and the card registry. */
  baseCardContext: ReturnType<typeof getBaseCardContext>;
  /** Card-local runtime model; not cross-card publication. */
  privateContext: {
    baseCardContext: UseAzureLoginV2["baseCardContext"];
    appContext: ReturnType<AppContext["getSnapshot"]>;
    signedInUsername: string | null;
    loginError: string | null;
    tenants: AzureLoginTenant[];
    tenantsLoaded: boolean;
    /** Whether the initial URL tenant is still awaiting its one-time restoration attempt. */
    initialTenantPending: boolean;
    tenantsRefreshing: boolean;
    tenantsError: string | null;
    tenantPinned: boolean;
    manualTenantId: string;
    tenantIdError: string | null;
    expiredUsername: string | null;
    renewing: boolean;
    renewError: string | null;
    signInAgain: () => Promise<void>;
    login: (correlationId?: string) => Promise<void>;
    logout: () => Promise<void>;
    refresh: () => void;
    setManualTenantId: (id: string) => void;
    selectTenant: (tenantId: string, fromUser?: boolean) => void;
    consent: ConsentState;
    consentScopes: readonly ConsentScope[];
    consentResults: readonly ConsentResult[];
    consentChecking: boolean;
    consentError: string | null;
    consentBusy: boolean;
    consentSkipped: boolean;
    consentFailed: boolean;
    issue: "configuration" | "session" | "tenant" | "consent-check" | "consent-request" | "continuation" | null;
    requestConsent: () => Promise<void>;
    continueWithoutConsent: () => void;
    recheckConsent: () => void;
  };
}
