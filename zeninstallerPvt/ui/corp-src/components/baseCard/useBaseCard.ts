/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useSyncExternalStore } from "react";
import type { AppContext, AppContextCardId, SharedCard } from "../../appContext";
import { cardPrereqIdsOf, type CardPrereqIdNames } from "./basecardlifecycle";

export type { BaseCardContext, Lifecycle } from "./basecardlifecycle";

// All a prerequisite check reads from a card's BaseCardContext.
type PrerequisiteContext<Id extends AppContextCardId = AppContextCardId> = CardPrereqIdNames<Id | ""> & {
  cardId: AppContextCardId;
};

type PrerequisiteData<Id extends AppContextCardId> = { [Card in Id]: SharedCard<Card> };
type CardAppContextResult<Data> = {
  appContext: ReturnType<AppContext["getSnapshot"]>;
  cardPrereqData: Data | null;
  unmetCardPrerequisites: AppContextCardId[];
  actualUnmetCardPrereqIds: AppContextCardId[];
  pendingCardPrereqIds: AppContextCardId[]; // Unregistered or loading: the card stays loading. Ignores force-unlock.
  blockedCardPrereqSummary: string;
  // COMPAT(prereq-names): old names for unmigrated cards.
  prerequisites: Data | null;
  unmet: AppContextCardId[];
  actualUnmet: AppContextCardId[];
  blockedSummary: string;
};

export function useCardAppContext<Id extends AppContextCardId>(appStore: AppContext, prerequisiteContext: PrerequisiteContext<Id>): CardAppContextResult<PrerequisiteData<Id>>;
export function useCardAppContext<Id extends AppContextCardId>(appStore: AppContext, prerequisiteContext: PrerequisiteContext<Id>, forceUnlocked: boolean): CardAppContextResult<Partial<PrerequisiteData<Id>>>;
export function useCardAppContext<Id extends AppContextCardId>(appStore: AppContext, prerequisiteContext: PrerequisiteContext<Id>, forceUnlocked = false) {
  const appContext = useSyncExternalStore(appStore.subscribe, appStore.getSnapshot, appStore.getSnapshot);
  const missing = checkCardPrereqs(appContext, prerequisiteContext);
  const pendingCardPrereqIds = missing.filter((id) => {
    const card = appContext.cards[id];
    return id !== prerequisiteContext.cardId && (!card?.initialised || card.currentBaseCardStatus === "loading");
  });
  const cardPrereqIds = cardPrereqIdsOf(prerequisiteContext).filter((id): id is Id => !!id.trim());
  const actualUnmetCardPrereqIds = missing.length > 0 ? missing : cardPrereqIds.filter((id) => Object.values(appContext.cards[id]).includes(null));
  const unmetCardPrerequisites = forceUnlocked ? [] : actualUnmetCardPrereqIds;
  const available: Partial<PrerequisiteData<Id>> = {};
  for (const id of cardPrereqIds) {
    const card = appContext.cards[id];
    if (card?.initialised) available[id] = card as SharedCard<Id>;
  }
  const cardPrereqData = unmetCardPrerequisites.length > 0 ? null : available;
  const firstId = actualUnmetCardPrereqIds[0];
  const first = firstId && appContext.cards[firstId];
  const blockedCardPrereqSummary = first?.initialised ? `${first.title} (${firstId})` : firstId ?? "";
  return {
    appContext,
    cardPrereqData,
    unmetCardPrerequisites,
    actualUnmetCardPrereqIds,
    pendingCardPrereqIds,
    blockedCardPrereqSummary,
    // COMPAT(prereq-names)
    prerequisites: cardPrereqData,
    unmet: unmetCardPrerequisites,
    actualUnmet: actualUnmetCardPrereqIds,
    blockedSummary: blockedCardPrereqSummary,
  };
}

// COMPAT(prereq-names): old name of checkCardPrereqs.
export const checkPrerequisites = (appContext: ReturnType<AppContext["getSnapshot"]>, context: PrerequisiteContext) =>
  checkCardPrereqs(appContext, context);

export function checkCardPrereqs(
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
      if (entry?.initialised) visit(cardPrereqIdsOf(entry));
      if (!entry?.initialised || entry.currentBaseCardStatus !== "complete") missing.push(id);
    }
  };
  visit(cardPrereqIdsOf(baseCardContext));
  return missing as AppContextCardId[];
}
