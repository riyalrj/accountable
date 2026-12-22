import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import type { DealPage, Entry } from "@/lib/types";
import {
  activity,
  ADDED,
  deal,
  open,
  pretendBackend,
  recordDetails,
  stageChange,
  STAGES,
  stopClock,
} from "@/test-utils";

beforeEach(() => {
  stopClock();
  // A message outlives the screen it was shown on, so one test's could be found by the next.
  toast.dismiss();
});
afterEach(() => vi.useRealTimers());

const dealPage = (values: Partial<DealPage> = {}): DealPage => ({
  ...deal(values),
  ...ADDED,
  activity_count: 0,
  stage_change_count: 0,
  ...values,
});
const LINKED = dealPage({
  organization_id: 3,
  organization_name: "Harbor Foods",
  contact_id: 5,
  contact_name: "Priya Shah",
});

function openPage(page: DealPage, answers: object = {}) {
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET organizations": [],
    "GET contacts": [],
    "GET deals": [],
    "GET deals/1": page,
    "GET deals/1/timeline": [],
    ...answers,
  });
  const router = open("/deals/1", routes);
  return { changes, address: () => router.state.location.pathname };
}

const ready = () => screen.findByRole("heading", { name: "Till replacement" });

test("the page has the deal's figures and dates, and links to who it's with", async () => {
  openPage(LINKED);
  expect(await ready()).toBeVisible();
  expect(recordDetails()).toEqual({
    Value: "$48,000",
    Probability: "60%",
    Expected: "$28,800",
    "Expected close date": "Dec 29",
    Organization: "Harbor Foods",
    "Main contact": "Priya Shah",
  });
  expect(screen.getByText("Proposal")).toBeVisible();
  expect(screen.getByRole("link", { name: "Harbor Foods" })).toHaveAttribute(
    "href",
    "/organizations/3",
  );
  expect(screen.getByRole("link", { name: "Priya Shah" })).toHaveAttribute("href", "/contacts/5");
  expect(document.title).toBe("Till replacement - Accountable");
});

test("half a dollar of expected revenue rounds up", async () => {
  openPage(dealPage({ value: 1001, probability: 50 }));
  expect(await ready()).toBeVisible();
  expect(recordDetails()).toMatchObject({ Expected: "$501" });
});

test("details that are blank say they're not set", async () => {
  openPage(dealPage({ close_date: null }));
  expect(await ready()).toBeVisible();
  expect(recordDetails()).toMatchObject({
    "Expected close date": "Not set",
    Organization: "Not set",
    "Main contact": "Not set",
  });
});

test("an open deal is late from the day after its close date", async () => {
  openPage(dealPage({ close_date: "2026-12-17" }));
  expect(await ready()).toBeVisible();
  expect(screen.getByText("Late")).toBeVisible();
  expect(screen.getByText("Dec 17")).toBeVisible();
});

test("a lost deal has the day it closed, and is worth nothing and never late", async () => {
  openPage(dealPage({ stage: "Lost", probability: 0, close_date: "2026-11-03" }));
  expect(await ready()).toBeVisible();
  expect(recordDetails()).toMatchObject({
    Probability: "0%",
    Expected: "$0",
    "Closed on": "Nov 3",
  });
  expect(screen.queryByText("Expected close date")).not.toBeInTheDocument();
  expect(screen.queryByText("Late")).not.toBeInTheDocument();
});

test("a new stage shows on the page, with its entry in the timeline", async () => {
  let page = LINKED;
  let timeline: Entry[] = [activity()];
  const { changes, address } = openPage(LINKED, {
    "GET deals/1": () => page,
    "GET deals/1/timeline": () => timeline,
    "PATCH deals/1": ({ body }: { body: Partial<DealPage> }) => {
      page = { ...page, ...body };
      timeline = [stageChange({ to_stage: "Won" }), ...timeline];
      return page;
    },
  });
  expect(await screen.findByText("Asked for more time")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Edit Till replacement" }));
  await userEvent.click(screen.getByRole("combobox", { name: "Stage" }));
  await userEvent.click(await screen.findByRole("option", { name: "Won" }));
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByText("Moved from Proposal to Won")).toBeVisible();
  await waitFor(() =>
    expect(recordDetails()).toMatchObject({
      Probability: "100%",
      Expected: "$48,000",
      "Closed on": "Dec 18",
    }),
  );
  expect(await screen.findByText("Changes saved")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(changes).toEqual([
    {
      method: "PATCH",
      address: "deals/1",
      body: { stage: "Won", probability: 100, close_date: "2026-12-18" },
    },
  ]);
  expect(address()).toBe("/deals/1");
});

test("deleting a deal from its page goes to the table", async () => {
  const { changes, address } = openPage(LINKED, {
    "DELETE deals/1": () => new Response(null, { status: 204 }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete Till replacement" }));
  expect(await screen.findByText(/This can't be undone/)).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));

  expect(await screen.findByRole("heading", { name: "Deals" })).toBeVisible();
  expect(address()).toBe("/deals");
  expect(await screen.findByText("Till replacement deleted")).toBeInTheDocument();
  expect(changes).toMatchObject([{ method: "DELETE", address: "deals/1" }]);
});

test("the page says who added it and when, and who last changed it only once someone has (P5)", async () => {
  openPage(LINKED);
  expect(await screen.findByText("Added by Alex Rivera, Dec 1")).toBeVisible();
  expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
  cleanup();

  openPage({
    ...LINKED,
    updated_at: "2026-12-10T16:00:00.000Z",
    updated_by_name: "Jordan Lee",
  });
  expect(await screen.findByText("Added by Alex Rivera, Dec 1")).toBeVisible();
  expect(screen.getByText("Last changed by Jordan Lee, Dec 10")).toBeVisible();
});
