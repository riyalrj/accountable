import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import type { ContactPage } from "@/lib/types";
import {
  activity,
  ADDED,
  answer,
  contact,
  deal,
  open,
  organization,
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

const GRACE: ContactPage = {
  ...contact({
    job_title: "Head chef",
    organization_id: 3,
    organization_name: "Harbor Foods",
    phone: "555-0142",
    status: "customer",
  }),
  ...ADDED,
  deals: [deal({ close_date: "2026-12-10" })],
  activity_count: 1,
};
const BARE: ContactPage = { ...contact({ email: null }), ...ADDED, deals: [], activity_count: 0 };

const FOLLOW_UP = activity({
  description: "Send the menu",
  follow_up_date: "2026-12-22",
  contact_id: 1,
  deal_id: null,
  deal_name: null,
});

function openPage(page: ContactPage, answers: object = {}) {
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET organizations": [organization({ id: 3 })],
    "GET contacts": [],
    "GET contacts/1": page,
    "GET contacts/1/timeline": [],
    ...answers,
  });
  const router = open("/contacts/1", routes);
  return { changes, address: () => router.state.location.pathname };
}

const hrefOf = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

test("the page has the contact's details, and links to write, call and see who they work for", async () => {
  openPage(GRACE);
  expect(await screen.findByRole("heading", { name: "Grace Okafor" })).toBeVisible();
  expect(recordDetails()).toEqual({
    "Job title": "Head chef",
    Organization: "Harbor Foods",
    Email: "grace@example.com",
    Phone: "555-0142",
  });
  expect(screen.getByText("Customer")).toBeVisible();
  expect(hrefOf("Harbor Foods")).toBe("/organizations/3");
  expect(hrefOf("grace@example.com")).toBe("mailto:grace@example.com");
  expect(hrefOf("555-0142")).toBe("tel:555-0142");
  expect(document.title).toBe("Grace Okafor - Accountable");
});

test("with only a name, the page says what isn't set and what will appear", async () => {
  openPage(BARE);
  expect(await screen.findByText("Lead")).toBeVisible();
  expect(recordDetails()).toEqual({
    "Job title": "Not set",
    Organization: "Not set",
    Email: "Not set",
    Phone: "Not set",
  });
  expect(
    screen.getByText("Deals with this person as the main contact will appear here."),
  ).toBeVisible();
  expect(await screen.findByText(/Notes, calls and emails will appear here/)).toBeVisible();
});

test("their deals are listed with the stage, value and lateness, beside their timeline", async () => {
  openPage(GRACE, {
    "GET contacts/1/timeline": [stageChange(), activity({ description: "Asked about delivery" })],
  });
  const deals = await screen.findByRole("heading", { name: "Deals 1" });
  expect(deals).toBeVisible();
  const [item] = screen.getAllByRole("listitem").map((element) => within(element));
  expect(item.getByRole("link", { name: "Till replacement" })).toHaveAttribute("href", "/deals/1");
  for (const text of ["Proposal", "$48,000", "Late", "Dec 10"]) {
    expect(item.getByText(text)).toBeVisible();
  }
  expect(await screen.findByText("Moved from Proposal to Negotiation")).toBeVisible();
  expect(screen.getByText("Asked about delivery")).toBeVisible();
});

test("an edit shows on the page as soon as it's saved", async () => {
  let page = GRACE;
  const { changes, address } = openPage(GRACE, {
    "GET contacts/1": () => page,
    // The backend saves a blank as nothing.
    "PATCH contacts/1": () => (page = { ...page, phone: null }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Edit Grace Okafor" }));
  await userEvent.clear(screen.getByLabelText("Phone"));
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await waitFor(() => expect(recordDetails()).toMatchObject({ Phone: "Not set" }));
  expect(await screen.findByText("Changes saved")).toBeInTheDocument();
  expect(changes).toEqual([{ method: "PATCH", address: "contacts/1", body: { phone: "" } }]);
  expect(address()).toBe("/contacts/1");
});

test("deleting a contact from their page goes to the table", async () => {
  const { changes, address } = openPage(GRACE, {
    "DELETE contacts/1": () => new Response(null, { status: 204 }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete Grace Okafor" }));
  expect(
    await screen.findByText(
      "They're the main contact for 1 deal, which will be kept with no main contact set. " +
        "The 1 activity logged on them will be deleted too. This can't be undone.",
    ),
  ).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));

  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeVisible();
  expect(address()).toBe("/contacts");
  expect(await screen.findByText("Grace Okafor deleted")).toBeInTheDocument();
  expect(changes).toMatchObject([{ method: "DELETE", address: "contacts/1" }]);
});

test("a double click marks a follow-up done once, and doesn't undo it", async () => {
  let done = false;
  let finishSaving = () => {};
  const { changes } = openPage(GRACE, {
    "GET contacts/1/timeline": () => [{ ...FOLLOW_UP, done }],
    "PATCH activities/1": () =>
      new Promise((resolve) => {
        finishSaving = () => {
          done = true;
          resolve({ ...FOLLOW_UP, done });
        };
      }),
  });
  await userEvent.dblClick(await screen.findByRole("button", { name: "Mark done: Send the menu" }));
  finishSaving();
  expect(await screen.findByText("Follow-up done, was due Dec 22")).toBeVisible();
  expect(screen.getByText("Marked done")).toBeInTheDocument();
  expect(changes).toEqual([{ method: "PATCH", address: "activities/1", body: { done: true } }]);
});

test("if a follow-up can't be marked done, a message says why and it can be tried again", async () => {
  const message = "The database couldn't be written.";
  const { changes } = openPage(GRACE, {
    "GET contacts/1/timeline": [FOLLOW_UP],
    "PATCH activities/1": () => answer({ message, fields: {} }, 503),
  });
  const circle = await screen.findByRole("button", { name: "Mark done: Send the menu" });
  await userEvent.click(circle);
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.getByText("Follow up on Dec 22")).toBeVisible();
  await userEvent.click(circle);
  await waitFor(() => expect(changes).toHaveLength(2));
});

test("the page says who added it and when, and who last changed it only once someone has (P5)", async () => {
  openPage(GRACE);
  expect(await screen.findByText("Added by Alex Rivera, Dec 1")).toBeVisible();
  expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
  cleanup();

  openPage({
    ...GRACE,
    updated_at: "2026-12-10T16:00:00.000Z",
    updated_by_name: "Jordan Lee",
  });
  expect(await screen.findByText("Added by Alex Rivera, Dec 1")).toBeVisible();
  expect(screen.getByText("Last changed by Jordan Lee, Dec 10")).toBeVisible();
});
