import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import type { Activity, Dashboard } from "@/lib/types";
import {
  activity,
  answer,
  open,
  pretendBackend,
  stageChange,
  STAGES,
  stopClock,
} from "@/test-utils";

beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

const NO_WINS: Dashboard["months"] = Array.from({ length: 12 }, (_, index) => ({
  month: `2026-${String(index + 1).padStart(2, "0")}`,
  revenue: 0,
  deals: 0,
}));

const WINS: Dashboard["months"] = [
  ...NO_WINS.slice(0, 10),
  { month: "2026-11", revenue: 31000, deals: 4 },
  { month: "2026-12", revenue: 12500, deals: 1 },
];

const EMPTY: Dashboard = {
  open_pipeline: { value: 0, count: 0 },
  expected_revenue: 0,
  months: NO_WINS,
  stages: STAGES.filter((stage) => stage.open).map(({ name }) => ({
    stage: name,
    value: 0,
    expected: 0,
  })),
  funnel: STAGES.slice(0, 5).map(({ name }) => ({ stage: name, value: 0 })),
  follow_ups: [],
  recent: [],
};

const openDashboard = async (values: Partial<Dashboard> = {}, answers = {}) => {
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET dashboard": { ...EMPTY, ...values },
    ...answers,
  });
  open("/", routes);
  await screen.findByText("Follow-ups");
  return changes;
};

/** What's written in the panel under a heading */
const under = (heading: string | RegExp) =>
  screen.getByRole("heading", { name: heading }).parentElement!;

const rows = (heading: string) => within(under(heading)).queryAllByRole("listitem");

/** Follow-ups for the days from December 16 */
const followUps = (count: number): Activity[] =>
  Array.from({ length: count }, (_, index) =>
    activity({
      id: index + 1,
      description: `Call number ${index + 1}`,
      follow_up_date: `2026-12-${16 + index}`,
    }),
  );

test("the four headline figures, with last month's below this month's", async () => {
  await openDashboard({
    open_pipeline: { value: 759300, count: 24 },
    expected_revenue: 346180,
    months: WINS,
  });
  expect(under(/^Open pipeline/)).toHaveTextContent("Open pipeline, 24 deals$759,300");
  expect(under("Expected revenue")).toHaveTextContent("Expected revenue$346,180");
  expect(under("Revenue won this month")).toHaveTextContent(
    "Revenue won this month$12,500$31,000 in November",
  );
  expect(under("Deals won this month")).toHaveTextContent("Deals won this month14 in November");
});

test("with no records, each part says what will appear there", async () => {
  await openDashboard();
  const main = screen.getByRole("main");
  for (const words of [
    "Open pipeline, 0 deals$0",
    "There are no open deals. Add one from Deals or Pipeline.",
    "Each month's revenue will be drawn here once a deal is won.",
    "The number won each month will be drawn here.",
    "This shows how much value is left at each stage once there are deals.",
    "Nothing to follow up.",
    "The latest notes, calls, emails and changes of stage will be listed here.",
  ]) {
    expect(main).toHaveTextContent(words);
  }
  expect(within(main).getByRole("link", { name: "Deals" })).toHaveAttribute("href", "/deals");
  expect(within(main).getByRole("link", { name: "Pipeline" })).toHaveAttribute("href", "/pipeline");
});

test("with open deals but no wins yet, the pipeline and funnel show and the charts wait", async () => {
  await openDashboard({
    open_pipeline: { value: 48000, count: 1 },
    stages: [{ stage: "New", value: 48000, expected: 4800 }, ...EMPTY.stages.slice(1)],
    funnel: [{ stage: "New", value: 48000 }, ...EMPTY.funnel.slice(1)],
  });
  expect(under(/^Open pipeline/)).toHaveTextContent("Open pipeline, 1 deal$48,000");
  expect(screen.getByLabelText("New: $4,800 expected of $48,000")).toBeVisible();
  expect(screen.getByLabelText("New: $48,000")).toBeVisible();
  expect(screen.getByText(/Each month's revenue will be drawn here/)).toBeVisible();
  expect(screen.queryByText(/no open deals/)).not.toBeInTheDocument();
});

test("a month with a win draws both charts, even if nothing is open now", async () => {
  // jsdom gives everything a size of nothing, and there's no drawing a chart in that.
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(500);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(200);
  await openDashboard({ months: WINS });
  expect(screen.getByText(/no open deals/)).toBeVisible();
  expect(screen.getByLabelText(/^Revenue won in each of the last 12 months/)).toBeVisible();
  expect(screen.getByLabelText(/^Deals won in each of the last 12 months/)).toBeVisible();
  expect(screen.queryByText(/will be drawn here/)).not.toBeInTheDocument();
});

test("follow-ups say what, who for and when, in the order they're due", async () => {
  await openDashboard({
    follow_ups: [
      activity({ id: 1, description: "Chase the quote", follow_up_date: "2026-12-15" }),
      activity({ id: 2, description: "Send the contract", follow_up_date: "2026-12-17" }),
      activity({
        id: 3,
        description: "Ask about the budget",
        follow_up_date: "2026-12-18",
        deal_id: null,
        deal_name: null,
        contact_id: 4,
        contact_name: "Grace Okafor",
      }),
      activity({ id: 5, description: "Book a visit", follow_up_date: "2026-12-22" }),
    ],
  });
  expect(rows("Follow-ups").map((row) => row.textContent)).toEqual([
    "Chase the quoteTill replacement3 days overdue",
    "Send the contractTill replacement1 day overdue",
    "Ask about the budgetGrace OkaforToday",
    "Book a visitTill replacementDec 22",
  ]);
  const [onDeal, , onContact] = rows("Follow-ups");
  expect(within(onDeal).getByRole("link")).toHaveAttribute("href", "/deals/1");
  expect(within(onContact).getByRole("link")).toHaveAttribute("href", "/contacts/4");
});

test("the first 8 follow-ups show until you ask for them all", async () => {
  const user = userEvent.setup();
  await openDashboard({ follow_ups: followUps(9) });
  expect(rows("Follow-ups")).toHaveLength(8);
  expect(screen.queryByText("Call number 9")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Show all 9" }));
  expect(rows("Follow-ups")).toHaveLength(9);
  expect(screen.getByText("Call number 9")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Show the first 8" }));
  expect(rows("Follow-ups")).toHaveLength(8);
});

test("8 follow-ups all show, so there's no button for more", async () => {
  await openDashboard({ follow_ups: followUps(8) });
  expect(rows("Follow-ups")).toHaveLength(8);
  expect(screen.queryByRole("button", { name: /^Show/ })).not.toBeInTheDocument();
});

test("a follow-up marked done leaves the list, and the next one takes its place", async () => {
  const user = userEvent.setup();
  const saved = Promise.withResolvers<void>();
  let left = followUps(9);
  const changes = await openDashboard(
    {},
    {
      "GET dashboard": () => ({ ...EMPTY, follow_ups: left }),
      "PATCH activities/2": async () => {
        await saved.promise;
        left = left.filter(({ id }) => id !== 2);
        return activity({ id: 2, done: true });
      },
    },
  );
  // The second click comes before it's saved, so it adds nothing.
  await user.dblClick(screen.getByRole("button", { name: "Mark done: Call number 2" }));
  saved.resolve();
  expect(await screen.findByText("Marked done")).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText("Call number 2")).not.toBeInTheDocument());
  expect(screen.getByText("Call number 9")).toBeVisible();
  expect(rows("Follow-ups")).toHaveLength(8);
  expect(changes).toEqual([{ method: "PATCH", address: "activities/2", body: { done: true } }]);
});

test("a follow-up that can't be marked done stays, and a message says why", async () => {
  const user = userEvent.setup();
  const message = "This activity doesn't exist.";
  await openDashboard(
    { follow_ups: followUps(1) },
    { "PATCH activities/1": () => answer({ message, fields: {} }, 404) },
  );
  await user.click(screen.getByRole("button", { name: "Mark done: Call number 1" }));
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(rows("Follow-ups")).toHaveLength(1);
});

test("recent activity lists entries and changes of stage, each linked to its record, with who did it", async () => {
  await openDashboard({
    recent: [
      activity({ id: 1, description: "Left a voicemail", at: "2026-12-18T14:05:00.000Z" }),
      // The same number as the activity's, which are counted separately
      stageChange({ id: 1, deal_id: 7, deal_name: "Van lease", at: "2026-12-17T15:00:00.000Z" }),
      activity({
        id: 2,
        type: "email",
        description: "Sent a price list",
        at: "2026-12-10T15:00:00.000Z",
        deal_id: null,
        deal_name: null,
        contact_id: 4,
        contact_name: "Grace Okafor",
        by: "Sam Whitfield",
      }),
    ],
  });
  // H7: the record's name, then the teammate's, which a screen reader hears as "added by" or "moved by"
  expect(rows("Recent activity").map((row) => row.textContent)).toEqual([
    "Left a voicemailTill replacement·Added by Alex Rivera9:05 AM",
    "Moved from Proposal to NegotiationVan lease·Moved by Jordan LeeYesterday",
    "Sent a price listGrace Okafor·Added by Sam WhitfieldDec 10",
  ]);
  for (const name of ["Alex Rivera", "Jordan Lee", "Sam Whitfield"]) {
    expect(screen.getByText(name)).toBeVisible();
  }
  const links = rows("Recent activity").map((row) => within(row).getByRole("link"));
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/deals/1",
    "/deals/7",
    "/contacts/4",
  ]);
});
