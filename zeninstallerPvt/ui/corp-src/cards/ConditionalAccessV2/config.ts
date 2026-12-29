/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { GROUPS_SCOPES, USER_SCOPES } from "../../config/azureConfig";
import type { CardResourceAccessRequest } from "../../types";

export const CARD_DESCRIPTION = "Creates the Conditional Access policies that keep privileged accounts on the PAW and block legacy authentication for everyone.";

// Entra lists the PAW under this name.
export const HOST_POOL_DEFAULT = "paw-hostpool";
export const pawDeviceName = (hostPool: string) => `${hostPool}-1`;

export const PRIVILEGED_GROUP = "PrivilegedAccounts";
// Excluded from the PAW sign-in policies.
export const BREAK_GLASS_GROUP = "BreakGlassUsers";

// PAW sign-in goes through these apps.
export const AVD_APP_IDS = [
  "9cdead84-a844-4324-93f2-b2e6bb768d07", // Azure Virtual Desktop
  "a4a365df-50f1-4397-bc59-1a1564b8bb9c", // Microsoft Remote Desktop
  "270efc09-cd0d-444b-a71f-39af4910ec45", // Windows Cloud Login
];

// Entra's built-in "Phishing-resistant MFA" authentication strength.
export const PHISHING_RESISTANT_STRENGTH_ID = "00000000-0000-0000-0000-000000000004";

// Security defaults also cover these, and no policy here does yet.
// TODO: require MFA for admins on every service, not only the PAW connection.
// TODO: block device code flow, once the remote terminal (.github/actions/remote-login) no longer signs in to Azure with a device code.
// Creation order; the PAW block comes last.
export const POLICY_KEYS = ["blockLegacyAuthAllUsers", "blockLegacyAuth", "phishingResistantMfa", "blockOutsidePaw"] as const;
export type PolicyKey = typeof POLICY_KEYS[number];

// A policy is found again by its name.
export const POLICIES: Record<PolicyKey, { name: string; description: string }> = {
  blockLegacyAuthAllUsers: {
    name: "Block legacy authentication",
    description: "Blocks sign-in protocols that can't do MFA, for every user.",
  },
  blockLegacyAuth: {
    name: `${PRIVILEGED_GROUP} - block legacy authentication`,
    description: `Blocks sign-in protocols that can't do MFA, for ${PRIVILEGED_GROUP} members.`,
  },
  phishingResistantMfa: {
    name: `${PRIVILEGED_GROUP} - require phishing-resistant MFA`,
    description: `${PRIVILEGED_GROUP} members need a passkey or another phishing-resistant method to connect to the PAW.`,
  },
  blockOutsidePaw: {
    name: `${PRIVILEGED_GROUP} - block admin accounts`,
    description: `${PRIVILEGED_GROUP} members can sign in to anything other than the PAW connection only from the PAW itself.`,
  },
};

// TODO: if Entra accepts these logs without P1, move them to the Private Zeninstaller Environment card, next to its audit logs.
export const SIGN_IN_LOGS_SETTING = "zeninstaller-sign-in-logs";
export const SIGN_IN_LOG_CATEGORIES = ["SignInLogs", "NonInteractiveUserSignInLogs", "ServicePrincipalSignInLogs"] as const;
export const SIGN_IN_LOGS_ACCESS = "Needs Security Administrator in Entra and Log Analytics Contributor on the workspace.";

// Graph needs both to write a policy.
export const CONDITIONAL_ACCESS_SCOPES = ["https://graph.microsoft.com/Policy.Read.All", "https://graph.microsoft.com/Policy.ReadWrite.ConditionalAccess"];
export const DEVICE_READ_SCOPES = ["https://graph.microsoft.com/Device.Read.All"];

// Consent plus the Conditional Access role actions.
export const cardAccess: CardResourceAccessRequest = {
  resourceProviders: [],
  appConsent: [...CONDITIONAL_ACCESS_SCOPES, ...DEVICE_READ_SCOPES, ...GROUPS_SCOPES, ...USER_SCOPES],
  armRoles: [],
  entraRoles: [
    "microsoft.directory/conditionalAccessPolicies/standard/read",
    "microsoft.directory/conditionalAccessPolicies/create",
    "microsoft.directory/conditionalAccessPolicies/basic/update",
  ],
};

const ENTRA = "https://entra.microsoft.com";
// The tenant's licences and free trials.
export const ENTRA_LICENCES_URL = `${ENTRA}/#view/Microsoft_AAD_IAM/LicensesMenuBlade/~/Overview`;
// No locale, so Learn picks the language.
export const CONDITIONAL_ACCESS_LICENCE_DOCS_URL = "https://learn.microsoft.com/entra/identity/conditional-access/overview#license-requirements";
export const ENTRA_CONDITIONAL_ACCESS_URL = `${ENTRA}/#view/Microsoft_AAD_ConditionalAccess/ConditionalAccessBlade/~/Policies`;
export const ENTRA_CONDITIONAL_ACCESS_INSIGHTS_URL = `${ENTRA}/#blade/Microsoft_AAD_ConditionalAccess/ConditionalAccessBlade/menuId/InsightsAndReporting`;

export function getConditionalAccessPolicyUrl(policyId: string): string {
  return `${ENTRA}/#view/Microsoft_AAD_ConditionalAccess/PolicyBlade/policyId/${policyId}`;
}
