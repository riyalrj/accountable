/**
 * Applies a move to the deals on screen, so the board changes before the save has finished. It does
 * what backend/deal_rules.py does, and the backend's answer replaces it a moment later.
 */

import { today } from "@/lib/dates";
import type { Deal, Stage, StageName } from "@/lib/types";

/** A card dropped in a column. Its place is counted after it has been taken out of its old one. */
export type Move = { id: number; to: Stage; position: number };

/** The deals at a stage, from the top of its column */
export const inColumn = (deals: Deal[], stage: StageName) =>
  deals.filter((deal) => deal.stage === stage).sort((a, b) => a.position - b.position);

/** Deals that don't change stay the same objects, so their cards aren't drawn again. */
export function applyMove(deals: Deal[], { id, to, position }: Move): Deal[] {
  const card = deals.find((deal) => deal.id === id);
  if (!card) return deals;
  const moved =
    card.stage === to.name
      ? card
      : {
          ...card,
          stage: to.name,
          probability: to.probability,
          close_date: to.open ? card.close_date : today(),
        };

  const others = deals.filter((deal) => deal !== card);
  const arrivesIn = inColumn(others, to.name);
  arrivesIn.splice(position, 0, moved);
  const leaves = card.stage === to.name ? [] : inColumn(others, card.stage);
  const places = new Map(
    [arrivesIn, leaves].flatMap((column) => column.map((deal, place) => [deal.id, place] as const)),
  );

  return deals.map((deal) => {
    const now = deal === card ? moved : deal;
    const place = places.get(deal.id) ?? now.position;
    return place === now.position ? now : { ...now, position: place };
  });
}
