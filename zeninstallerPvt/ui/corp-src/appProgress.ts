/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { AppContext, AppContextCardId } from "./appContext";
import type { Lifecycle } from "./components/baseCard/basecardlifecycle";

export function getAppProgress(snapshot: ReturnType<AppContext["getSnapshot"]>, goal: AppContextCardId) {
  const cards: { id: AppContextCardId; title: string; lifecycle: Lifecycle }[] = [];
  const visited = new Set<AppContextCardId>();
  const visiting = new Set<AppContextCardId>();
  const missing = new Set<AppContextCardId>();
  let error: string | null = null;

  function visit(id: AppContextCardId) {
    if (visiting.has(id)) {
      error ??= `A dependency cycle includes ${snapshot.cards[id]?.initialised ? snapshot.cards[id].title : id}.`;
      return;
    }
    if (visited.has(id)) return;
    visited.add(id);
    const card = snapshot.cards[id];
    if (!card?.initialised) {
      missing.add(id);
      return;
    }
    if (!card.prerequisiteIds) {
      error ??= `Dependencies have not been published for ${card.title}.`;
      return;
    }
    visiting.add(id);
    for (const prerequisite of card.prerequisiteIds) {
      if (prerequisite) visit(prerequisite);
    }
    visiting.delete(id);
    cards.push({ id, title: card.title, lifecycle: card.currentBaseCardStatus });
  }

  visit(goal);
  const entries = Object.values(snapshot.cards);
  const registering = entries.some((card) => !card.initialised);
  const refreshingTitles = entries.flatMap((card) =>
    card.initialised && card.currentBaseCardStatus === "loading" ? [card.title] : [],
  );
  return { cards, missing: [...missing], error, registering, refreshingTitles };
}
