/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// What is still open, what to write and what to say. No React or requests.

import { AzureHttpError } from "../../api/azureFetch";
import { POLICIES, POLICY_KEYS } from "../ConditionalAccessV2/config";
import type { AuthorizationPolicy, BreakGlassAccount, Host, SavedAlert } from "./api";
import { HOSTS, HOST_KEYS, type HostKey } from "./config";

export const newCorrelationId = () => crypto.randomUUID().replaceAll("-", "");

export type PublishedPolicy = { key: string; id: string; name: string };

// What Entra and Azure hold now.
export type Tenant = {
  securityDefaultsOn: boolean;
  enabledPolicyIds: string[];
  authorization: AuthorizationPolicy;
  breakGlass: BreakGlassAccount[];
  hosts: Host[];
  alert: SavedAlert | "unread" | "no-core-group" | null; // Emails when a break-glass account signs in; null when not created.
};

type Restriction = "allowInvitesFrom" | "allowedToCreateApps" | "allowedToCreateSecurityGroups" | "allowedToCreateTenants";

export type LockAction =
  | { type: "restrict"; setting: Restriction }
  | { type: "connect" | "close"; host: HostKey }
  | { type: "defaults" }
  | { type: "alert"; recipients: string[] }
  | { type: "policy"; id: string };

export type LockItem = {
  key: string;
  label: string;
  description: string;
  effects: string[]; // Shown before it is done.
  undo: string;
  locked: boolean;
  waitsFor: string | null; // What has to be done before it.
  action: LockAction;
};

export type LockGroup = { label: string; advice?: string; items: LockItem[] };

// Why items can't be done yet; null once they can.
export type Waits = { hosts: string | null; policies: string | null; alert: string | null };

const USER_SETTINGS = "In the Entra admin center, open Users > User settings and allow it again.";
const RESTRICTIONS: readonly { setting: Restriction; label: string; description: string; effects: string[]; undo: string }[] = [
  {
    setting: "allowInvitesFrom",
    label: "Only let admins invite guests",
    description: "Stops other users from inviting people outside your organisation.",
    effects: ["Only people with the Guest Inviter role or higher can invite guests.", "Guests who were already invited aren't affected."],
    undo: "In the Entra admin center, open External Identities > External collaboration settings and allow invitations again.",
  },
  {
    setting: "allowedToCreateApps",
    label: "Only let admins create app registrations",
    description: "Stops other users from creating app registrations.",
    effects: ["Only people with the Application Developer role or higher can create app registrations.", "Existing app registrations aren't affected."],
    undo: USER_SETTINGS,
  },
  {
    setting: "allowedToCreateSecurityGroups",
    label: "Only let admins create security groups",
    description: "Stops other users from creating security groups.",
    effects: ["Only people with the Groups Administrator role or higher can create security groups.", "Existing security groups aren't affected."],
    undo: USER_SETTINGS,
  },
  {
    setting: "allowedToCreateTenants",
    label: "Only let admins create tenants",
    description: "Stops other users from creating tenants.",
    effects: ["Only people with the Tenant Creator role or higher can create tenants.", "Existing tenants aren't affected."],
    undo: USER_SETTINGS,
  },
];

function isRestricted({ allowInvitesFrom, defaultUserRolePermissions }: AuthorizationPolicy, setting: Restriction): boolean {
  // "none" is stricter than the lock and stays.
  if (setting === "allowInvitesFrom") return allowInvitesFrom === "adminsAndGuestInviters" || allowInvitesFrom === "none";
  return defaultUserRolePermissions[setting] === false;
}

export function restrict(authorization: AuthorizationPolicy, setting: Restriction): AuthorizationPolicy {
  if (setting === "allowInvitesFrom") return { ...authorization, allowInvitesFrom: "adminsAndGuestInviters" };
  // The whole object goes back, so the settings inside it stay.
  return { ...authorization, defaultUserRolePermissions: { ...authorization.defaultUserRolePermissions, [setting]: false } };
}

const PAW_BLOCK = "blockOutsidePaw";
const POLICY_TEXT: Record<string, { description: string; effects: string[] }> = {
  blockLegacyAuthAllUsers: {
    description: "Blocks old apps that sign in with only a password, for everyone.",
    effects: ["Old mail apps, and devices such as scanners that send email, may stop working for everyone, including BreakGlassUsers members."],
  },
  blockLegacyAuth: {
    description: "Blocks old apps that sign in with only a password, for admin accounts.",
    effects: ["Old mail apps may stop working for PrivilegedAccounts members."],
  },
  phishingResistantMfa: {
    description: "Admin accounts need a passkey to connect to the PAW.",
    effects: ["Only PrivilegedAccounts members with a passkey can connect, so check that each of them has one first."],
  },
  [PAW_BLOCK]: {
    description: "Admin accounts can sign in only from the PAW.",
    effects: [
      "PrivilegedAccounts members can sign in only from the allowed devices.",
      "BreakGlassUsers members aren't affected.",
      "If you are using a PrivilegedAccounts member outside the PAW now, you will lose access to this page.",
    ],
  },
};

function policyItem({ key, id, name }: PublishedPolicy, tenant: Tenant, allowedAdminDevices: number, waitsFor: string | null): LockItem {
  const text = POLICY_TEXT[key];
  return {
    key: id || key,
    label: `Enable policy: ${name}`,
    description: text?.description ?? "Turns on this Conditional Access policy.",
    effects: [
      ...(text?.effects ?? ["Until now, the policy only reported what it would do."]),
      ...(key === PAW_BLOCK && !allowedAdminDevices ? ["No device is allowed yet, so those accounts couldn't sign in anywhere. Pick the PAW on the Conditional Access policies card first."] : []),
    ],
    undo: "Sign in with a BreakGlassUsers member, open this policy in the Entra admin center and set it to Report-only.",
    locked: tenant.enabledPolicyIds.includes(id),
    waitsFor: waitsFor ?? (tenant.securityDefaultsOn ? "Turn off security defaults first." : null),
    action: { type: "policy", id },
  };
}

// ─── Break-glass sign-in alert ───────────────────────────────────────────────

export const emailsIn = (text: string) => [...new Set(text.split(/[\s,;]+/).filter(Boolean))];
export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

// Sign-in logs hold no group membership, so the members are listed.
export const alertQuery = (accounts: readonly BreakGlassAccount[]) => `SigninLogs
| where UserId in (${accounts.map(({ id }) => `"${id}"`).sort().join(", ")})
| project TimeGenerated, UserPrincipalName, AppDisplayName, IPAddress, Location, ResultType, ResultDescription`;

const savedAlert = ({ alert }: Tenant) => (alert && typeof alert === "object" ? alert : null);

// What the field shows until something is typed.
export const defaultRecipients = (tenant: Tenant) =>
  savedAlert(tenant)?.recipients ?? tenant.breakGlass.flatMap(({ mail }) => mail ?? []);

// Whoever takes over an account may read its mailbox too.
export function onlyBreakGlassRecipients({ breakGlass }: Tenant, recipients: readonly string[]): boolean {
  const own = breakGlass.flatMap(({ mail, userPrincipalName }) => [mail?.toLowerCase(), userPrincipalName.toLowerCase()]);
  return recipients.length > 0 && recipients.every((email) => own.includes(email.toLowerCase()));
}

function alertItem(tenant: Tenant, recipients: string[], waitsFor: string | null): LockItem {
  const { alert, breakGlass } = tenant;
  const saved = savedAlert(tenant);
  const outdated = !!saved?.enabled && saved.query !== alertQuery(breakGlass);
  const invalid = recipients.find((email) => !isEmail(email));
  return {
    key: "breakGlassAlert",
    label: "Set up sign-in alerts for BreakGlassUsers",
    description: outdated ? "The members of BreakGlassUsers changed, so the alert is out of date. Do this again to update it."
      : "Emails the people you choose when a member signs in, or fails to.",
    effects: [
      "Only these people get the email, usually within ten minutes.",
      "Use another account for daily work, or you will get many emails.",
      "Azure charges for the alert while it is on.",
    ],
    undo: "In the Azure portal, open Monitor > Alerts > Alert rules and disable \"Break-glass account sign-in\".",
    locked: !!saved?.enabled && !outdated && saved.recipients.length > 0,
    waitsFor: waitsFor
      ?? (alert === "unread" ? "Couldn't read the alert from Azure. It needs Reader on the core resource group. Fix that, then refresh."
        : alert === "no-core-group" ? "Needs the corp name, which the Private Zeninstaller environment card saves."
        : invalid ? `${invalid} isn't an email address.`
        : recipients.length ? null : "Add who gets the email, in the details."),
    action: { type: "alert", recipients },
  };
}

// In the order to work through: what can lock people out comes last.
export function lockGroups(tenant: Tenant, policies: readonly PublishedPolicy[], allowedAdminDevices: number, waits: Waits, recipients: string[]): LockGroup[] {
  const hosts = waits.hosts ? HOST_KEYS.map((key): Host => ({ key, name: `the ${HOSTS[key].label.toLowerCase()}`, id: "", connected: false, closed: false })) : tenant.hosts;
  // Listed before they are created too, without an id.
  const listed = waits.policies ? POLICY_KEYS.map((key) => policies.find((policy) => policy.key === key) ?? { key, id: "", name: POLICIES[key].name }) : policies;
  const items = (wanted: (policy: PublishedPolicy) => boolean) => listed.filter(wanted).map((policy) => policyItem(policy, tenant, allowedAdminDevices, waits.policies));
  return [
    {
      label: "1. Restrict user permissions",
      items: RESTRICTIONS.map(({ setting, ...text }) => ({
        ...text,
        key: setting,
        locked: isRestricted(tenant.authorization, setting),
        waitsFor: null,
        action: { type: "restrict", setting },
      })),
    },
    {
      label: "2. Set up private connections",
      items: hosts.map(({ key, name, connected }) => ({
        key: `connect-${key}`,
        label: `Create a private connection from the PAW to the ${HOSTS[key].label.toLowerCase()}`,
        description: `Lets the PAW reach the ${HOSTS[key].label.toLowerCase()} without going over the internet.`,
        effects: [
          `Creates a private endpoint for ${name}.`,
          "Current access isn't affected.",
          "It can take a few minutes.",
          "Azure charges for the private endpoint while it exists.",
        ],
        undo: "If public access is off, turn it back on first. Then delete the private endpoint in the Azure portal.",
        locked: connected,
        waitsFor: waits.hosts,
        action: { type: "connect", host: key },
      })),
    },
    {
      label: "3. Secure sign-in",
      items: [
        {
          key: "securityDefaults",
          label: "Turn off security defaults",
          description: "Turns off Microsoft's basic sign-in protection, so the policies below can replace it.",
          effects: [
            "Other users and guests won't be asked for MFA.",
            "Enable the policies below right after, to protect admin accounts.",
          ],
          undo: "In the Entra admin center, turn the policies below off. Then open Overview > Properties and turn security defaults back on.",
          locked: !tenant.securityDefaultsOn,
          waitsFor: waits.policies, // Nothing would replace them.
          action: { type: "defaults" },
        },
        ...items((policy) => policy.key !== PAW_BLOCK),
        alertItem(tenant, recipients, waits.alert),
      ],
    },
    {
      label: "4. Block access from outside the PAW",
      advice: "We recommend doing these steps from the PAW.",
      items: [
        ...hosts.map(({ key, name, connected, closed }): LockItem => ({
          key: `close-${key}`,
          label: `Turn off public access to the ${HOSTS[key].label.toLowerCase()}`,
          description: `Only the PAW can reach the ${HOSTS[key].label.toLowerCase()} after this.`,
          effects: [
            "If you are using the private installer outside the PAW now, you will lose access to it.",
            "Don't reload it before you finish this list.",
          ],
          undo: `In the Azure portal, open ${name}, then Networking, and turn public network access back on.`,
          locked: closed,
          waitsFor: waits.hosts ?? (connected ? null : `Create the private connection to the ${HOSTS[key].label.toLowerCase()} first.`),
          action: { type: "close", host: key },
        })),
        ...items((policy) => policy.key === PAW_BLOCK),
      ],
    },
  ];
}

// The lock would leave no way back in.
export const NO_BREAK_GLASS = "No enabled account is in the BreakGlassUsers group. If the lock goes wrong, nobody could undo it. Add one on the Create admin users card, then refresh.";

export type Operation = "read" | "readHosts" | LockAction["type"];

const DENIED: Record<Operation, string> = {
  read: "Entra denied reading the security settings. It needs a role such as Security Administrator. Activate it in PIM if you're eligible, then refresh.",
  readHosts: "Azure denied reading the frontend, the backend or the PAW's network. Fix the access listed above, then refresh.",
  connect: "Azure denied creating the private endpoint. Fix the access listed above, then retry.",
  close: "Azure denied turning off public network access. Fix the access listed above, then retry.",
  restrict: "Entra denied changing the user permissions. It needs the Privileged Role Administrator role. Activate it in PIM if you're eligible, then retry.",
  defaults: "Entra denied turning off security defaults. It needs a role such as Conditional Access Administrator. Activate it in PIM if you're eligible, then retry.",
  alert: "Microsoft denied creating the alert. It needs Monitoring Contributor on the core resource group, and a role that reads Entra's diagnostic settings, such as Security Administrator. Activate them in PIM if you're eligible, then retry.",
  policy: "Entra denied turning this policy on. It needs a role such as Conditional Access Administrator. Activate it in PIM if you're eligible, then retry.",
};
const FAILED: Record<Operation, string> = {
  read: "Couldn't read the security settings from Entra.",
  readHosts: "Couldn't read the frontend, the backend or the PAW's network from Azure.",
  connect: "Azure didn't create the private endpoint. The PAW's network may already be linked to another private DNS zone of the same name.",
  close: "Azure didn't turn off public network access.",
  restrict: "Entra didn't accept the user permissions.",
  defaults: "Entra didn't turn off security defaults.",
  alert: "Azure didn't create the alert.",
  policy: "Entra didn't turn this policy on. It may still be turning off security defaults: retry in a minute, or check the policy in Entra.",
};

// Logs the details and keeps the status, which decides whether a task retries.
export function friendlyError(error: unknown, operation: Operation, correlationId: string): unknown {
  console.error("[Lock down environment]", { operation, correlationId, error });
  if (!(error instanceof AzureHttpError)) return error;
  const busy = error.status === 429 || error.status >= 500;
  return new AzureHttpError(error.status, error.status === 403 ? DENIED[operation] : busy ? "Microsoft is busy. Try again in a moment." : FAILED[operation], error.retryAfterMs);
}
