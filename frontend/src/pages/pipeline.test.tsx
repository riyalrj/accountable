import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import type { Deal, StageName } from "@/lib/types";
import { deal, open, pretendBackend, STAGES, stopClock } from "@/test-utils";

beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

async function openBoard(deals: Deal[]) {
  let saved = deals;
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET deals": () => saved,
    "GET organizations": [],
    "GET contacts": [],
    "POST deals": ({ body }: { body: Partial<Deal> }) => {
      const added = deal({ ...body, id: 99, position: 0 });
      saved = [added, ...saved.map((other) => ({ ...other, position: other.position + 1 }))];
      return added;
    },
  });
  open("/pipeline", routes);
  await screen.findByRole("region", { name: "New" });
  return changes;
}

const column = (stage: StageName) => screen.getByRole("region", { name: stage });
const cards = (stage: StageName) =>
  within(column(stage))
    .queryAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);

test("each column has its deals from the top, with their number, value and expected revenue", async () => {
  // Newest first, as the backend sends them
  await openBoard([
    deal({ id: 5, name: "Van lease", stage: "Lost", value: 9000, probability: 0 }),
    deal({ id: 4, name: "Payroll setup", stage: "Won", value: 5000, probability: 100 }),
    deal({ id: 3, name: "Shop signs", position: 1, value: 1001, probability: 50 }),
    deal({ id: 2, name: "Loyalty app", position: 2, value: 1001, probability: 50 }),
    deal({ id: 1, name: "Claims portal", position: 0, value: 40000, probability: 25 }),
  ]);
  expect(cards("Proposal")).toEqual(["Claims portal", "Shop signs", "Loyalty app"]);
  expect(column("Proposal")).toHaveTextContent("Proposal3$42,002$11,001 expected");
  expect(column("New")).toHaveTextContent("New0$0$0 expected");
  expect(column("Won")).toHaveTextContent("Won1$5,000$5,000 expected");
  expect(column("Lost")).toHaveTextContent("Lost1$9,000$0 expected");
  // The totals above the columns leave out what's won and lost.
  expect(screen.getByRole("main")).toHaveTextContent("Open pipeline$42,002Expected revenue$11,001");
});

test("a card says what the deal is, whether it's late, and leads to its page", async () => {
  await openBoard([
    deal({ id: 7, organization_name: "Harbor Foods", close_date: "2026-12-17" }),
    deal({ id: 8, name: "Shop signs", position: 1, close_date: "2027-01-15" }),
    deal({ id: 9, name: "Van lease", position: 2, close_date: null }),
  ]);
  const [late, nextYear, noDate] = within(column("Proposal")).getAllByRole("link");
  expect(late).toHaveTextContent("Till replacementHarbor Foods$48,00060%LateDec 17");
  expect(late).toHaveAttribute("href", "/deals/7");
  expect(nextYear).toHaveTextContent("Shop signs$48,00060%Jan 15, 2027");
  expect(noDate).toHaveTextContent(/60%$/);
});

test("large amounts are shortened, with the whole figure on pointing at them", async () => {
  await openBoard([
    deal({ id: 1, name: "Rail contract", value: 12_340_000, probability: 50 }),
    deal({ id: 2, name: "Bus contract", stage: "New", value: 1_250_000, probability: 10 }),
  ]);
  expect(column("Proposal")).toHaveTextContent("$12.34M$6,170,000 expected");
  expect(column("New")).toHaveTextContent("$1,250,000$125,000 expected");
  expect(within(column("Proposal")).getAllByTitle("$12,340,000")).toHaveLength(2);
  const card = within(column("New")).getByRole("link");
  expect(within(card).getByTitle("$1,250,000")).toHaveTextContent("$1.25M");
});

test("an empty pipeline says what will appear and has the buttons to add a deal", async () => {
  await openBoard([]);
  expect(screen.getByText(/Deals will appear here as cards/)).toBeVisible();
  expect(screen.getAllByRole("button", { name: /^Add a deal at/ })).toHaveLength(6);
});

test("a pipeline with no new deals isn't taken for an empty one", async () => {
  await openBoard([deal()]);
  expect(screen.queryByText(/Deals will appear here as cards/)).not.toBeInTheDocument();
});

test("a column's add button opens the form at that stage, and the new card goes on top", async () => {
  const user = userEvent.setup();
  const changes = await openBoard([deal({ stage: "Negotiation" })]);
  await user.click(screen.getByRole("button", { name: "Add a deal at Negotiation" }));
  const form = within(await screen.findByRole("dialog", { name: "Add a deal" }));
  expect(form.getByRole("combobox", { name: "Stage" })).toHaveTextContent("Negotiation");
  await user.type(form.getByLabelText("Name"), "Shop signs");
  await user.type(form.getByLabelText("Value in US dollars"), "10,000");
  await user.click(form.getByRole("button", { name: "Add deal" }));

  expect(await screen.findByRole("link", { name: /^Shop signs/ })).toBeVisible();
  expect(cards("Negotiation")).toEqual(["Shop signs", "Till replacement"]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(changes).toMatchObject([
    {
      address: "deals",
      body: { name: "Shop signs", stage: "Negotiation", value: 10000, probability: 75 },
    },
  ]);
});
