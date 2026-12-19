import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import type { Deal } from "@/lib/types";
import { deal, open, pretendBackend, STAGES, stopClock, tableRows } from "@/test-utils";

beforeEach(() => {
  stopClock();
  // A message outlives the screen it was shown on, so one test's could be found by the next.
  toast.dismiss();
});
afterEach(() => vi.useRealTimers());

const DISPLAYS = deal({
  id: 4,
  name: "Window displays",
  organization_id: 2,
  organization_name: "Summit Legal",
  contact_id: 5,
  contact_name: "Priya Shah",
  stage: "Won",
  value: 9000,
  probability: 100,
  close_date: "2026-11-20",
});
const REFIT = deal({
  id: 3,
  name: "Kitchen refit",
  stage: "New",
  value: 115500,
  probability: 10,
  close_date: null,
});
const SIGNS = deal({
  id: 2,
  name: "Shop signs",
  stage: "Negotiation",
  value: 1200,
  probability: 75,
  close_date: "2027-01-15",
});
const TILLS = deal({ close_date: "2026-12-10" });
const NEWEST_FIRST = [DISPLAYS, REFIT, SIGNS, TILLS];

/** Opens the table, with a backend that keeps what's changed in it. */
async function openTable(address: string, first: Deal[]) {
  let rows = first;
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET organizations": [],
    "GET contacts": [],
    "GET deals": () => rows,
    "GET deals/1": { ...TILLS, activity_count: 3, stage_change_count: 1 },
    "POST deals": ({ body }: { body: Partial<Deal> }) => {
      rows = [deal({ ...body, id: 9 }), ...rows];
      return rows[0];
    },
    "PATCH deals/1": ({ body }: { body: Partial<Deal> }) => {
      rows = rows.map((row) => (row.id === 1 ? { ...row, ...body } : row));
      return rows[0];
    },
    "DELETE deals/1": () => {
      rows = rows.filter(({ id }) => id !== 1);
      return new Response(null, { status: 204 });
    },
  });
  const router = open(address, routes);
  await screen.findByRole("heading", { name: "Deals" });
  return { changes, address: () => router.state.location.pathname + router.state.location.search };
}

const names = () => tableRows().map(([name]) => name);
const sortBy = (title: string) => userEvent.click(screen.getByRole("button", { name: title }));

test("each row has a deal's details, newest first, and what's blank is left blank", async () => {
  await openTable("/deals", [DISPLAYS, REFIT, SIGNS]);
  expect(tableRows()).toEqual([
    ["Window displays", "Summit Legal", "Priya Shah", "Won", "$9,000", "100%", "Nov 20"],
    ["Kitchen refit", "", "", "New", "$115,500", "10%", ""],
    ["Shop signs", "", "", "Negotiation", "$1,200", "75%", "Jan 15, 2027"],
  ]);
  expect(document.title).toBe("Deals - Accountable");
});

test("a row links to the deal, its organization and its main contact", async () => {
  await openTable("/deals", [DISPLAYS]);
  const hrefOf = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
  expect(hrefOf("Window displays")).toBe("/deals/4");
  expect(hrefOf("Summit Legal")).toBe("/organizations/2");
  expect(hrefOf("Priya Shah")).toBe("/contacts/5");
});

test("only an open deal whose close date has passed is marked late", async () => {
  await openTable("/deals", [
    ...NEWEST_FIRST,
    deal({ id: 5, name: "Due today", close_date: "2026-12-18" }),
  ]);
  const late = screen.getByText("Late");
  expect(screen.getByRole("row", { name: /Till replacement/ })).toContainElement(late);
});

test.each([
  ["LATE", ["Till replacement"]],
  ["dec 10", ["Till replacement"]],
  ["2027", ["Shop signs"]],
  ["negotiation", ["Shop signs"]],
  ["115,500", ["Kitchen refit"]],
  ["1200", ["Shop signs"]],
  ["100%", ["Window displays"]],
  ["priya", ["Window displays"]],
])("searching for %s finds what the table shows", async (text, found) => {
  await openTable("/deals", NEWEST_FIRST);
  await userEvent.type(screen.getByRole("searchbox", { name: "Search deals" }), text);
  expect(names()).toEqual(found);
});

test("stages sort in pipeline order", async () => {
  await openTable("/deals", NEWEST_FIRST);
  await sortBy("Stage");
  expect(names()).toEqual(["Kitchen refit", "Till replacement", "Shop signs", "Window displays"]);
});

test.each([
  ["Value", ["Shop signs", "Window displays", "Till replacement", "Kitchen refit"]],
  ["Probability", ["Kitchen refit", "Till replacement", "Shop signs", "Window displays"]],
  ["Close date", ["Window displays", "Till replacement", "Shop signs", "Kitchen refit"]],
])("sorting by %s goes by size or date, with blanks last", async (title, sorted) => {
  const { address } = await openTable("/deals", NEWEST_FIRST);
  await sortBy(title);
  expect(names()).toEqual(sorted);
  expect(address()).toMatch(/^\/deals\?sort=\w+$/);
});

test("with no deals, the screen says what goes there and adds the first one", async () => {
  const { changes } = await openTable("/deals", []);
  expect(screen.getByRole("heading", { name: "No deals yet" })).toBeVisible();
  expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
  const form = within(screen.getByRole("dialog", { name: "Add a deal" }));
  await userEvent.type(form.getByLabelText("Name"), "Coffee machines");
  await userEvent.type(form.getByLabelText("Value in US dollars"), "6,500");
  await userEvent.click(form.getByRole("button", { name: "Add deal" }));

  expect(await screen.findByRole("link", { name: "Coffee machines" })).toBeVisible();
  expect(tableRows()).toEqual([["Coffee machines", "", "", "New", "$6,500", "10%", ""]]);
  expect(await screen.findByText("Coffee machines added")).toBeInTheDocument();
  expect(changes).toMatchObject([{ method: "POST", address: "deals" }]);
});

test("an edit from a row shows in the table, which keeps its sort", async () => {
  const { changes, address } = await openTable("/deals?sort=value", NEWEST_FIRST);
  await userEvent.click(screen.getByRole("button", { name: "Edit Till replacement" }));
  const value = screen.getByLabelText("Value in US dollars");
  expect(value).toHaveValue("48,000");
  await userEvent.clear(value);
  await userEvent.type(value, "700");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(names()[0]).toBe("Till replacement"));
  expect(await screen.findByText("Changes saved")).toBeInTheDocument();
  expect(changes).toEqual([{ method: "PATCH", address: "deals/1", body: { value: 700 } }]);
  expect(address()).toBe("/deals?sort=value");
});

test("a deal deleted from its row leaves the table, which keeps its search", async () => {
  const { changes, address } = await openTable("/deals?search=re", NEWEST_FIRST);
  expect(names()).toEqual(["Kitchen refit", "Till replacement"]);
  await userEvent.click(screen.getByRole("button", { name: "Delete Till replacement" }));
  expect(await screen.findByText(/Its 3 activities and 1 stage change/)).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(names()).toEqual(["Kitchen refit"]));
  expect(await screen.findByText("Till replacement deleted")).toBeInTheDocument();
  expect(changes).toMatchObject([{ method: "DELETE", address: "deals/1" }]);
  expect(address()).toBe("/deals?search=re");
});
