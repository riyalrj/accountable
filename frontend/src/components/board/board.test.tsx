import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import { applyMove } from "@/lib/board";
import type { Deal, Moved, StageName } from "@/lib/types";
import { ADDED, answer, deal, open, pretendBackend, STAGES, stopClock } from "@/test-utils";

beforeEach(() => {
  stopClock();
  layOut();
  // An Undo message would still be there in the next test.
  toast.dismiss();
});
afterEach(() => vi.useRealTimers());

/**
 * jsdom gives everything a size of nothing, and the drag library has to know where things are. So the
 * columns stand side by side, 200 pixels wide, with their cards 100 pixels high one below the other.
 */
function layOut() {
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(1000);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const column = this.closest("main section");
    if (!column) return new DOMRect();
    const left = [...document.querySelectorAll("main section")].indexOf(column) * 210;
    const card = this.closest("a");
    if (!card) return new DOMRect(left, 50, 200, 900);
    const place = [...column.querySelectorAll("a")].indexOf(card);
    return new DOMRect(left, 150 + place * 110, 200, 100);
  });
}

// The usual probabilities, apart from Clinic upgrade's, which was set by hand
const DEALS: Deal[] = [
  deal({ id: 1, name: "Claims portal", stage: "New", position: 0, value: 40000, probability: 10 }),
  deal({ id: 2, name: "Loyalty app", stage: "New", position: 1, value: 20000, probability: 10 }),
  deal({
    id: 3,
    name: "Shop signs",
    stage: "Qualified",
    position: 0,
    value: 8000,
    probability: 25,
  }),
  deal({
    id: 4,
    name: "Clinic upgrade",
    stage: "Negotiation",
    position: 0,
    value: 30000,
    probability: 80,
    contact_name: "Grace Okafor",
  }),
  deal({
    id: 5,
    name: "Fleet tracking",
    stage: "Negotiation",
    position: 1,
    value: 10000,
    probability: 75,
  }),
  deal({ id: 6, name: "Payroll setup", stage: "Won", position: 0, value: 5000, probability: 100 }),
  deal({ id: 7, name: "Van lease", stage: "Won", position: 1, value: 6000, probability: 100 }),
];

const STAGE_CHANGE = 9;

/**
 * Opens the board on a pretend backend that saves moves and gives the deals back as they now are.
 * `before` is called with the deal's id before each save. If it answers, that's sent instead.
 */
async function openBoard(before: (id: number) => unknown = () => undefined) {
  let deals = DEALS;
  const loads = vi.fn(() => deals);

  async function move(id: number, { stage, position }: { stage: StageName; position: number }) {
    const instead = await before(id);
    if (instead) return instead;
    const from = deals.find((deal) => deal.id === id)!;
    const to = STAGES.find(({ name }) => name === stage)!;
    deals = applyMove(deals, { id, to, position });
    const moved: Moved = {
      deal: deals.find((deal) => deal.id === id)!,
      stage_change_id: from.stage === stage ? null : STAGE_CHANGE,
      new_customer: stage === "Won" ? from.contact_name : null,
    };
    return moved;
  }

  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET deals": loads,
    "GET deals/1": { ...DEALS[0], ...ADDED, activity_count: 0, stage_change_count: 0 },
    "GET deals/1/timeline": [],
    ...Object.fromEntries(
      DEALS.map(({ id }) => [
        `POST deals/${id}/move`,
        ({ body }: { body: { stage: StageName; position: number } }) => move(id, body),
      ]),
    ),
    [`POST stage-changes/${STAGE_CHANGE}/undo`]: () => {
      deals = DEALS;
      return {};
    },
  });
  open("/pipeline", routes);
  await screen.findByRole("region", { name: "New" });
  return { changes, loads };
}

const column = (stage: StageName) => screen.getByRole("region", { name: stage });
const card = (name: string) => screen.getByRole("link", { name: new RegExp(`^${name}`) });

/** The names on a column's cards, from the top */
const cards = (stage: StageName) =>
  within(column(stage))
    .queryAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);

/** A figure above the board */
const total = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling;

// The drag library reads these old codes, which user-event leaves out.
const KEY_CODES = { Space: 32, Escape: 27, Left: 37, Right: 39, Down: 40 };
type Key = keyof typeof KEY_CODES;

function press(...keys: Key[]) {
  for (const key of keys) {
    fireEvent.keyDown(document.activeElement!, { key, keyCode: KEY_CODES[key] });
  }
}

const pickUp = (name: string) => {
  act(() => card(name).focus());
  press("Space");
};

function move(name: string, ...keys: Key[]) {
  pickUp(name);
  press(...keys, "Space");
}

/** A card that isn't dropped where it is on screen slides there, and browsers say when it has landed. */
const land = (name: string) => fireEvent.transitionEnd(card(name), { propertyName: "transform" });

const told = async (message: string) =>
  expect(await screen.findByText(message)).toHaveAttribute("aria-live", "assertive");

test("a card moved with the keyboard stays where it's dropped, with that place saved", async () => {
  const { changes, loads } = await openBoard();
  move("Claims portal", "Down", "Right");
  expect(cards("New")).toEqual(["Loyalty app"]);
  expect(cards("Qualified")).toEqual(["Shop signs", "Claims portal"]);
  expect(card("Claims portal")).toHaveTextContent("25%");
  // Once it's saved, the deals load again.
  await waitFor(() => expect(loads).toHaveBeenCalledTimes(2));
  expect(changes).toEqual([
    { method: "POST", address: "deals/1/move", body: { stage: "Qualified", position: 1 } },
  ]);
  await waitFor(() => expect(cards("Qualified")).toEqual(["Shop signs", "Claims portal"]));
});

test("every total changes as soon as a card is dropped, before it's saved", async () => {
  await openBoard(() => new Promise(() => {}));
  expect(total("Open pipeline")).toHaveTextContent("$108,000");
  expect(total("Expected revenue")).toHaveTextContent("$39,500");
  expect(column("Negotiation")).toHaveTextContent("Negotiation2$40,000$31,500 expected");

  move("Clinic upgrade", "Right");
  expect(column("Negotiation")).toHaveTextContent("Negotiation1$10,000$7,500 expected");
  expect(column("Won")).toHaveTextContent("Won3$41,000$41,000 expected");
  expect(total("Open pipeline")).toHaveTextContent("$78,000");
  expect(total("Expected revenue")).toHaveTextContent("$15,500");
});

test("moving a card within its column changes its place and nothing else", async () => {
  const { changes, loads } = await openBoard();
  move("Clinic upgrade", "Down");
  expect(cards("Negotiation")).toEqual(["Fleet tracking", "Clinic upgrade"]);
  expect(card("Clinic upgrade")).toHaveTextContent("$30,00080%Dec 29");
  await waitFor(() => expect(loads).toHaveBeenCalledTimes(2));
  expect(changes).toMatchObject([{ body: { stage: "Negotiation", position: 1 } }]);
});

test("once a move is saved, cards show what was changed in another tab", async () => {
  const { loads } = await openBoard();
  expect(card("Shop signs")).toHaveTextContent("$8,00025%");
  loads.mockReturnValue([{ ...DEALS[2], value: 9000, probability: 40 }]);
  move("Clinic upgrade", "Down");
  await waitFor(() => expect(card("Shop signs")).toHaveTextContent("$9,00040%"));
});

test("Escape puts a card back and saves nothing", async () => {
  const { changes } = await openBoard();
  pickUp("Claims portal");
  press("Right", "Escape");
  land("Claims portal");
  await told("Claims portal is back in New, place 1.");
  expect(cards("New")).toEqual(["Claims portal", "Loyalty app"]);
  expect(changes).toEqual([]);
});

test("a card let go outside the columns goes back and saves nothing", async () => {
  const user = userEvent.setup();
  const { changes } = await openBoard();
  const page = screen.getByRole("main");
  await user.pointer([
    { keys: "[MouseLeft>]", target: card("Claims portal"), coords: { clientX: 100, clientY: 200 } },
    { target: page, coords: { clientX: 100, clientY: 220 } },
  ]);
  await told("Picked up Claims portal from New, place 1.");
  await user.pointer({ target: page, coords: { clientX: 1400, clientY: 10 } });
  await told("Not over a column.");
  await user.pointer("[/MouseLeft]");
  land("Claims portal");
  await told("Claims portal is back in New, place 1.");
  expect(cards("New")).toEqual(["Claims portal", "Loyalty app"]);
  expect(changes).toEqual([]);
});

test("a screen reader is told how to move a card, then each step of the move", async () => {
  await openBoard();
  expect(card("Claims portal")).toHaveAccessibleDescription(/To move the card, press Space/);
  pickUp("Claims portal");
  await told("Picked up Claims portal from New, place 1.");
  press("Down");
  await told("New, place 2.");
  press("Right");
  await told("Qualified, place 2.");
  press("Space");
  await told("Dropped Claims portal in Qualified, place 2.");
});

test("Enter opens the deal", async () => {
  const user = userEvent.setup();
  await openBoard();
  act(() => card("Claims portal").focus());
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Claims portal");
});

test("a win says who is now a customer, and Undo puts the card back as it was", async () => {
  const user = userEvent.setup();
  const { changes } = await openBoard();
  move("Clinic upgrade", "Right");
  expect(card("Clinic upgrade")).toHaveTextContent("$30,000100%Dec 18");
  expect(await screen.findByText("Deal won. Grace Okafor is now a customer.")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(await screen.findByText("Clinic upgrade is back in Negotiation")).toBeInTheDocument();
  await waitFor(() => expect(cards("Negotiation")).toEqual(["Clinic upgrade", "Fleet tracking"]));
  expect(card("Clinic upgrade")).toHaveTextContent("$30,00080%Dec 29");
  expect(changes).toMatchObject([
    { address: "deals/4/move", body: { stage: "Won" } },
    { address: "stage-changes/9/undo" },
  ]);
});

test.each<[string, string, Key[]]>([
  ["a win with no new customer", "Deal won.", ["Right"]],
  ["a loss", "Fleet tracking marked as lost.", ["Right", "Right"]],
])("%s can be undone too", async (_, message, keys) => {
  await openBoard();
  move("Fleet tracking", ...keys);
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
});

test.each<[string, Key]>([
  ["within Won", "Down"],
  ["out of Won", "Left"],
])("a card moved %s offers no Undo", async (_, key) => {
  const { loads } = await openBoard();
  move("Payroll setup", key);
  await waitFor(() => expect(loads).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
});

test.each([
  [
    "the backend refuses it",
    () => answer({ message: "This deal doesn't exist.", fields: {} }, 404),
  ],
  ["the backend can't be reached", () => new Response("", { status: 502 })],
])("if %s, the card goes back and a message says why", async (_, refuse) => {
  await openBoard(refuse);
  move("Claims portal", "Right");
  expect(cards("Qualified")).toContain("Claims portal");
  expect(
    await screen.findByText(
      /^Claims portal couldn't be moved\. (This deal doesn't exist|Accountable can't be reached)/,
    ),
  ).toBeInTheDocument();
  await waitFor(() => expect(cards("New")).toEqual(["Claims portal", "Loyalty app"]));
  expect(total("Expected revenue")).toHaveTextContent("$39,500");
});

test("two quick moves are saved one at a time, in order", async () => {
  const first = Promise.withResolvers<void>();
  const { changes, loads } = await openBoard((id) => id === 1 && first.promise);
  move("Claims portal", "Right");
  move("Loyalty app", "Right");
  expect(cards("Qualified")).toEqual(["Loyalty app", "Claims portal", "Shop signs"]);
  await waitFor(() => expect(changes).toHaveLength(1));

  first.resolve();
  await waitFor(() => expect(loads).toHaveBeenCalledTimes(2));
  expect(changes).toMatchObject([
    { address: "deals/1/move", body: { stage: "Qualified", position: 0 } },
    { address: "deals/2/move", body: { stage: "Qualified", position: 0 } },
  ]);
  await waitFor(() =>
    expect(cards("Qualified")).toEqual(["Loyalty app", "Claims portal", "Shop signs"]),
  );
});

test("nothing on the board changes while a card is in the hand", async () => {
  const first = Promise.withResolvers<Response>();
  await openBoard((id) => id === 1 && first.promise);
  move("Claims portal", "Right");
  pickUp("Loyalty app");
  await told("Picked up Loyalty app from New, place 1.");
  first.resolve(answer({ message: "This deal doesn't exist.", fields: {} }, 404));
  // Long enough for the answer to show, if the board didn't wait
  await act(() => new Promise((done) => setTimeout(done, 100)));
  expect(cards("Qualified")).toContain("Claims portal");
  expect(screen.queryByText(/couldn't be moved/)).not.toBeInTheDocument();

  press("Space");
  expect(await screen.findByText(/^Claims portal couldn't be moved/)).toBeInTheDocument();
  await waitFor(() => expect(cards("New")).toEqual(["Claims portal", "Loyalty app"]));
});
