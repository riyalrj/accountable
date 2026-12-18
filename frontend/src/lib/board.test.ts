import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { applyMove, inColumn } from "@/lib/board";
import type { Deal, StageName } from "@/lib/types";
import { deal, STAGES, stopClock } from "@/test-utils";

beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

// Newest first, as the backend sends them, so the order isn't the columns' order.
const DEALS: Deal[] = [
  deal({ id: 1, name: "A", stage: "New", position: 2, probability: 10 }),
  deal({ id: 2, name: "B", stage: "New", position: 0, probability: 20 }),
  deal({ id: 3, name: "C", stage: "New", position: 1, probability: 10 }),
  deal({ id: 4, name: "D", stage: "Proposal", position: 0, probability: 60 }),
  deal({ id: 5, name: "E", stage: "Proposal", position: 1, probability: 50 }),
];

const move = (deals: Deal[], name: string, to: StageName, position: number) =>
  applyMove(deals, {
    id: DEALS.find((deal) => deal.name === name)!.id,
    to: STAGES.find((stage) => stage.name === to)!,
    position,
  });

const column = (deals: Deal[], stage: StageName) =>
  inColumn(deals, stage)
    .map(({ name }) => name)
    .join("");

/** No gaps and no repeats, like the backend's own check */
function checkPlaces(deals: Deal[]) {
  for (const { name } of STAGES) {
    const places = inColumn(deals, name).map(({ position }) => position);
    expect(places).toEqual(places.map((_, place) => place));
  }
}

describe("the order", () => {
  test.each([
    ["B", "New", 0, "BCA"],
    ["B", "New", 1, "CBA"],
    ["B", "New", 2, "CAB"],
    ["B", "New", 99, "CAB"],
    ["A", "New", 0, "ABC"],
    ["A", "Proposal", 0, "ADE"],
    ["A", "Proposal", 1, "DAE"],
    ["A", "Proposal", 2, "DEA"],
    ["A", "Proposal", 99, "DEA"],
    ["A", "Negotiation", 0, "A"],
    ["A", "Negotiation", 5, "A"],
  ] as const)("%s dropped in %s at %i gives %s", (name, to, position, order) => {
    const deals = move(DEALS, name, to, position);
    expect(column(deals, to)).toBe(order);
    expect(deals).toHaveLength(5);
    checkPlaces(deals);
  });

  test("the column a card leaves closes up", () => {
    const deals = move(DEALS, "C", "Proposal", 0);
    expect(column(deals, "New")).toBe("BA");
    checkPlaces(deals);
  });
});

describe("what a new stage sets", () => {
  const after = (to: StageName) => move(DEALS, "D", to, 0).find(({ name }) => name === "D")!;

  test("its usual probability, with the close date kept", () => {
    expect(after("Qualified")).toMatchObject({ probability: 25, close_date: "2026-12-29" });
  });

  test("today's date too, for Won and Lost", () => {
    expect(after("Won")).toMatchObject({ probability: 100, close_date: "2026-12-18" });
    expect(after("Lost")).toMatchObject({ probability: 0, close_date: "2026-12-18" });
  });

  test("nothing, when the card stays in its column", () => {
    expect(after("Proposal")).toBe(DEALS[3]);
  });

  test("the date stays when a deal is taken back out of Won", () => {
    const won = move(DEALS, "D", "Won", 0);
    const back = move(won, "D", "Proposal", 0).find(({ name }) => name === "D");
    expect(back).toMatchObject({ probability: 50, close_date: "2026-12-18" });
  });
});

test("two waiting moves apply in order, and removing one puts its card back", () => {
  const first = { id: 1, to: STAGES[2], position: 0 };
  const second = { id: 2, to: STAGES[2], position: 1 };
  const both = [first, second].reduce(applyMove, DEALS);
  expect(column(both, "Proposal")).toBe("ABDE");
  const onlySecond = [second].reduce(applyMove, DEALS);
  expect(column(onlySecond, "New")).toBe("CA");
  expect(column(onlySecond, "Proposal")).toBe("DBE");
  checkPlaces(onlySecond);
});

test("a move that has been saved can be applied again and changes nothing", () => {
  const saved = move(DEALS, "A", "Won", 0);
  expect(move(saved, "A", "Won", 0)).toEqual(saved);
});

test("deals that don't change stay the same objects, so their cards aren't drawn again", () => {
  const deals = move(DEALS, "A", "Proposal", 1);
  expect(deals[1]).toBe(DEALS[1]);
  expect(deals[3]).toBe(DEALS[3]);
});

test("a move of a deal that has since been deleted is ignored", () => {
  expect(applyMove(DEALS, { id: 99, to: STAGES[0], position: 0 })).toBe(DEALS);
});
