/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useSyncExternalStore } from "react";
import type { AppContext, AppContextCardId, SharedCard } from "../../appContext";

export type { BaseCardContext, Lifecycle } from "./basecardlifecycle";

// All a prerequisite check reads from a card's BaseCardContext.
type PrerequisiteContext<Id extends AppContextCardId = AppContextCardId> = {
  cardId: AppContextCardId;
  prerequisiteIds: readonly (Id | "")[];
};

type PrerequisiteData<Id extends AppContextCardId> = { [Card in Id]: SharedCard<Card> };
type CardAppContextResult<Data> = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  prerequisites: Data | null;
  unmet: AppContextCardId[];
  actualUnmet: AppContextCardId[];
  pending: AppContextCardId[]; // Unregistered or loading: the card stays loading. Ignores force-unlock.
  blockedSummary: string;
};

export function useCardAppContext<Id extends AppContextCardId>(appStore: AppContext, prerequisiteContext: PrerequisiteContext<Id>): CardAppContextResult<PrerequisiteData<Id>>;
export function useCardAppContext<Id extends AppContextCardId>(appStore: AppContext, prerequisiteContext: PrerequisiteContext<Id>, forceUnlocked: boolean): CardAppContextResult<Partial<PrerequisiteData<Id>>>;
export function useCardAppContext<Id extends AppContextCardId>(appStore: AppContext, prerequisiteContext: PrerequisiteContext<Id>, forceUnlocked = false) {
  const appContext = useSyncExternalStore(appStore.subscribe, appStore.getSnapshot, appStore.getSnapshot);
  const missing = checkPrerequisites(appContext, prerequisiteContext);
  const pending = missing.filter((id) => {
    const card = appContext.cards[id];
    return id !== prerequisiteContext.cardId && (!card?.initialised || card.currentBaseCardStatus === "loading");
  });
  const prerequisiteIds = prerequisiteContext.prerequisiteIds.filter((id): id is Id => !!id.trim());
  const actualUnmet = missing.length > 0 ? missing : prerequisiteIds.filter((id) => Object.values(appContext.cards[id]).includes(null));
  const unmet = forceUnlocked ? [] : actualUnmet;
  const available: Partial<PrerequisiteData<Id>> = {};
  for (const id of prerequisiteIds) {
    const card = appContext.cards[id];
    if (card?.initialised) available[id] = card as SharedCard<Id>;
  }
  const prerequisites = unmet.length > 0 ? null : available;
  const first = actualUnmet[0] && appContext.cards[actualUnmet[0]];
  const blockedSummary = first?.initialised ? `${first.title} (${actualUnmet[0]})` : actualUnmet[0] ?? "";
  return { appContext, prerequisites, unmet, actualUnmet, pending, blockedSummary };
}

export function checkPrerequisites(
  appContext: ReturnType<AppContext["getSnapshot"]>,
  baseCardContext: PrerequisiteContext,
): AppContextCardId[] {
  const missing: string[] = [];
  const visited = new Set<string>();
  const visit = (prerequisiteIds: readonly string[]) => {
    for (const rawId of prerequisiteIds) {
      const id = rawId.trim();
      if (!id || missing.includes(id)) continue;
      if (id === baseCardContext.cardId) {
        missing.push(id);
        continue;
      }
      if (visited.has(id)) continue;
      visited.add(id);
      const entry = appContext.cards[id as AppContextCardId];
      if (entry?.initialised) visit(entry.prerequisiteIds ?? []);
      if (!entry?.initialised || entry.currentBaseCardStatus !== "complete") missing.push(id);
    }
  };
  visit(baseCardContext.prerequisiteIds);
  return missing as AppContextCardId[];
}
