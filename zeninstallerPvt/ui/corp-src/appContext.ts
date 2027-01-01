/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { Lifecycle } from "./components/baseCard/basecardlifecycle";
import { getAppInsights } from "./monitor/applicationInsights";

// ─── Card access ──────────────────────────────────────────────────────────────

// Where an ArmRole's actions are checked; a resource Azure doesn't have yet is checked at its nearest existing parent.
export type ArmScope = "tenant" | "subscription" | Readonly<{
  resourceGroup: string;
  resource?: string; // under the group's providers, e.g. "Microsoft.Storage/storageAccounts/name/blobServices/default"
  // true: use the group Azure already has the top-level resource in; a path such as "Microsoft.Web/sites/name": use that resource's group; else resourceGroup
  locate?: boolean | string;
  mustExist?: boolean; // fail instead of falling back when the resource doesn't exist
}>;
// Checked under its parent resource and in the same group; path is relative, e.g. "blobServices/default".
// dataActions are data-plane actions such as reading table entities, checked at the same scope.
export type ArmChild = Readonly<{ path: string; actions: readonly string[]; dataActions?: readonly string[]; children?: readonly ArmChild[] }>;
// objectId is the Entra object id of the user, group or service principal whose role assignments are checked at scope; leave it out to check the signed-in user. Children inherit it.
// createActions are checked at the subscription only while the scope's resource doesn't exist, e.g. its checkNameAvailability.
export type ArmRole = Readonly<{ scope: ArmScope; objectId?: string; actions: readonly string[]; dataActions?: readonly string[]; createActions?: readonly string[]; children?: readonly ArmChild[] }>;

// What a card needs; each card's config lists every field, empty when unused.
export type CardResourceAccessRequest = Readonly<{
  // Resource providers registered on the subscription before deploying.
  // Azure portal: Subscriptions > (subscription) > Settings > Resource providers.
  resourceProviders: readonly string[];
  // Delegated scopes beyond sign-in the user must consent to (not checked yet).
  // Entra admin center: Entra ID > Enterprise apps > (this installer) > Permissions > Grant admin consent.
  appConsent: readonly string[];
  // Azure actions per scope: "tenant", "subscription", a resource group, or a resource in one.
  // Azure portal: (scope) > Access control (IAM) > Add role assignment; "tenant" is Management groups > Tenant Root Group.
  armRoles: readonly ArmRole[];
  // Entra actions the signed-in user needs.
  // Entra admin center: Entra ID > Roles & admins > (role) > Add assignments.
  entraRoles: readonly string[];
}>;

export class SensitiveToken {
  readonly #value: string;

  constructor(value: string) { this.#value = value; }
  reveal(): string { return this.#value; }
  toJSON(): string { return "[REDACTED]"; }
  toString(): string { return "[REDACTED]"; }
}

declare const sharedCardDataRegistryMarker: unique symbol;

export interface SharedCardDataById {
  readonly [sharedCardDataRegistryMarker]?: never;
}

export type AppContextCardId = Extract<keyof SharedCardDataById, string>;

type SharedData<Card extends AppContextCardId> = SharedCardDataById[Card];

export type CardPermissions = Readonly<{
  status: "not-declared" | "partial";
  azure?: Readonly<{
    tokenScopes?: readonly string[];
    resourceAccess?: CardResourceAccessRequest;
    planApplicationGraphPermissions?: readonly string[];
  }>;
  github?: Readonly<{ oauthScopes: readonly string[] }>;
  aws?: Readonly<{ iamActions: readonly string[] }>;
}>;

export type SharedCard<Card extends AppContextCardId> = Readonly<{
  title: string;
  currentBaseCardStatus: Lifecycle;
  currentStatus: string;
  permissions?: CardPermissions;
  cardPrereqIds?: readonly (AppContextCardId | "")[]; // Direct prerequisites; publish [] for a known leaf.
  prerequisiteIds?: readonly (AppContextCardId | "")[]; // COMPAT(prereq-names): old name of cardPrereqIds.
} & SharedData<Card>>;

type CardEntry<Card extends AppContextCardId> = Readonly<{ initialised: false }> | (Readonly<{ initialised: true; permissions: CardPermissions }> & SharedCard<Card>);
type CardEntryMap = { [Card in AppContextCardId]?: CardEntry<Card> };
type SharedSnapshot = Readonly<{
  cards: Readonly<CardEntryMap>;
  urlParams: Readonly<Record<string, string>>;
  monitoring: boolean; // Retained for card-local monitoring checks until those cards are refactored.
}>;
type CardEvent<Card extends AppContextCardId = AppContextCardId> = Readonly<{ type: "added" | "initialised" | "updated"; cardId: Card }>;
type AppContextEvent = CardEvent | Readonly<{ type: "url-updated"; keys: readonly string[] }>;
export type UrlParamUpdates = Readonly<Record<string, string | null | undefined>>;

function sameSharedValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object") return false;
  if (left instanceof SensitiveToken || right instanceof SensitiveToken) return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right)
      && left.length === right.length
      && left.every((value, index) => sameSharedValue(value, right[index]));
  }
  const leftPrototype = Object.getPrototypeOf(left);
  const rightPrototype = Object.getPrototypeOf(right);
  if ((leftPrototype !== Object.prototype && leftPrototype !== null)
    || (rightPrototype !== Object.prototype && rightPrototype !== null)) return false;
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord);
  const rightKeys = Object.keys(rightRecord);
  return leftKeys.length === rightKeys.length
    && leftKeys.every((key) => Object.hasOwn(rightRecord, key) && sameSharedValue(leftRecord[key], rightRecord[key]));
}

export function createAppContext(urlParams: Readonly<Record<string, string>> = {}, monitoring = getAppInsights() !== null) {
  let snapshot: SharedSnapshot = {
    cards: {},
    urlParams: Object.freeze({ ...urlParams }),
    monitoring,
  };
  const listeners = new Set<(event: AppContextEvent) => void>();

  function publish<Card extends AppContextCardId>(event: CardEvent<Card>, entry: CardEntry<Card>) {
    snapshot = { ...snapshot, cards: { ...snapshot.cards, [event.cardId]: entry } as CardEntryMap };
    listeners.forEach((listener) => listener(event));
  }

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: (event: AppContextEvent) => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    updateUrl: (updates: UrlParamUpdates) => {
      const params = new URLSearchParams(snapshot.urlParams);
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }

      const nextUrlParams = Object.fromEntries(params.entries());
      const changed = !sameSharedValue(snapshot.urlParams, nextUrlParams);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.search = params.toString();
        if (url.href !== window.location.href) {
          window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
        }
      }
      if (!changed) return;

      snapshot = { ...snapshot, urlParams: Object.freeze(nextUrlParams) };
      listeners.forEach((listener) => listener({ type: "url-updated", keys: Object.keys(updates) }));
    },
    // Called after the card hook returns and React commits; initialised is not lifecycle ready.
    update: <Card extends AppContextCardId>(cardId: Card, shared: SharedCard<Card>) => {
      const current = snapshot.cards[cardId];
      // COMPAT(prereq-names): store both names so migrated and unmigrated cards can read each other.
      // A publisher that copies a stored entry carries both, so the changed one wins.
      const previous = current?.initialised ? current.cardPrereqIds : undefined;
      const ids = shared.cardPrereqIds === previous
        ? shared.prerequisiteIds ?? previous
        : shared.cardPrereqIds ?? shared.prerequisiteIds;
      const entry: CardEntry<Card> = {
        initialised: true,
        ...shared,
        ...(ids && { cardPrereqIds: ids, prerequisiteIds: ids }),
        permissions: shared.permissions ?? { status: "not-declared" },
      };
      if (!current) {
        publish({ type: "added", cardId }, { initialised: false });
        publish({ type: "initialised", cardId }, entry);
      } else if (!current.initialised) {
        publish({ type: "initialised", cardId }, entry);
      } else if (!sameSharedValue(current, entry)) {
        publish({ type: "updated", cardId }, entry);
      }
    },
  };
}

export type AppContext = ReturnType<typeof createAppContext>;
