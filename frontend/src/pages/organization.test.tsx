import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import type { OrganizationPage } from "@/lib/types";
import {
  ADDED,
  answer,
  contact,
  deal,
  open,
  organization,
  pretendBackend,
  recordDetails,
  STAGES,
  stopClock,
  tableRows,
} from "@/test-utils";

beforeEach(() => {
  stopClock();
  // A message outlives the screen it was shown on, so one test's could be found by the next.
  toast.dismiss();
});
afterEach(() => vi.useRealTimers());

const HARBOR: OrganizationPage = {
  ...organization({ open_value: 48000, notes: "Closed on Mondays.\nAsk for Grace." }),
  ...ADDED,
  contacts: [
    contact({ job_title: "Head chef", status: "customer" }),
    contact({ id: 2, name: "Omar Farouk" }),
  ],
  deals: [
    deal({ contact_id: 1, contact_name: "Grace Okafor", close_date: "2026-12-10" }),
    deal({ id: 2, name: "Shop signs", stage: "Won", value: 1200, close_date: "2026-11-20" }),
  ],
};
const BARE: OrganizationPage = {
  ...organization({ website: null, industry: null }),
  ...ADDED,
  contacts: [],
  deals: [],
};

function openPage(page: OrganizationPage, answers: object = {}) {
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET organizations": [page],
    "GET organizations/1": page,
    ...answers,
  });
  const router = open("/organizations/1", routes);
  return { changes, address: () => router.state.location.pathname };
}

const itemFor = (name: string) =>
  within(
    screen.getAllByRole("listitem").find((item) => within(item).queryByRole("link", { name }))!,
  );

test("the page has the organization's details and how much is open with it", async () => {
  openPage(HARBOR);
  expect(await screen.findByRole("heading", { name: "Harbor Foods" })).toBeVisible();
  expect(recordDetails()).toEqual({
    "Open value": "$48,000",
    Website: "harborfoods.example",
    Industry: "Food and drink",
    Notes: "Closed on Mondays.\nAsk for Grace.",
  });
  const website = screen.getByRole("link", { name: "harborfoods.example" });
  expect(website).toHaveAttribute("href", "https://harborfoods.example");
  expect(website).toHaveAttribute("target", "_blank");
  expect(document.title).toBe("Harbor Foods - Accountable");
});

test("its contacts are listed with their job and status, linked to their pages", async () => {
  openPage(HARBOR);
  expect(await screen.findByRole("heading", { name: "Contacts 2" })).toBeVisible();
  const grace = itemFor("Grace Okafor");
  expect(grace.getByRole("link")).toHaveAttribute("href", "/contacts/1");
  expect(grace.getByText("Head chef")).toBeVisible();
  expect(grace.getByText("Customer")).toBeVisible();
  expect(itemFor("Omar Farouk").getByText("Lead")).toBeVisible();
});

test("its deals are listed, won ones included, and an open one past its date is late", async () => {
  openPage(HARBOR);
  expect(await screen.findByRole("heading", { name: "Deals 2" })).toBeVisible();
  const tills = itemFor("Till replacement");
  expect(tills.getByRole("link")).toHaveAttribute("href", "/deals/1");
  for (const text of ["Grace Okafor", "Proposal", "$48,000", "Late", "Dec 10"]) {
    expect(tills.getByText(text)).toBeVisible();
  }
  const signs = itemFor("Shop signs");
  expect(signs.getByText("Won")).toBeVisible();
  expect(signs.getByText("Nov 20")).toBeVisible();
  expect(signs.queryByText("Late")).not.toBeInTheDocument();
});

test("with only a name, the page says what isn't set and what will appear", async () => {
  openPage(BARE);
  expect(await screen.findByRole("heading", { name: "Harbor Foods" })).toBeVisible();
  expect(recordDetails()).toEqual({
    "Open value": "$0",
    Website: "Not set",
    Industry: "Not set",
    Notes: "Not set",
  });
  expect(screen.getByText("Deals with this organization will appear here.")).toBeVisible();
  expect(screen.getByText("People who work for this organization will appear here.")).toBeVisible();
});

test("an edit shows on the page as soon as it's saved", async () => {
  let page = BARE;
  const { changes, address } = openPage(BARE, {
    "GET organizations/1": () => page,
    "PATCH organizations/1": ({ body }: { body: Partial<OrganizationPage> }) => {
      page = { ...page, ...body };
      return page;
    },
  });
  await userEvent.click(await screen.findByRole("button", { name: "Edit Harbor Foods" }));
  await userEvent.type(screen.getByLabelText("Notes"), "Open all week");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await waitFor(() => expect(recordDetails()).toMatchObject({ Notes: "Open all week" }));
  expect(await screen.findByText("Changes saved")).toBeInTheDocument();
  expect(changes).toEqual([
    { method: "PATCH", address: "organizations/1", body: { notes: "Open all week" } },
  ]);
  expect(address()).toBe("/organizations/1");
});

test("if the page can't be loaded again after a save, it says so and keeps what it had", async () => {
  let running = true;
  openPage(HARBOR, {
    "GET organizations/1": () =>
      running ? HARBOR : answer({ message: "The database couldn't be read.", fields: {} }, 503),
    "PATCH organizations/1": () => {
      running = false;
      return HARBOR;
    },
  });
  await userEvent.click(await screen.findByRole("button", { name: "Edit Harbor Foods" }));
  await userEvent.type(screen.getByLabelText("Name"), "!");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("The database couldn't be read.");
  expect(recordDetails()).toMatchObject({ "Open value": "$48,000" });

  running = true;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});

test("deleting it goes to the table, and Back doesn't return to a page that's gone", async () => {
  let rows = [HARBOR, organization({ id: 2, name: "Summit Legal" })];
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET organizations": () => rows,
    "GET organizations/1": HARBOR,
    "DELETE organizations/1": () => {
      rows = rows.slice(1);
      return new Response(null, { status: 204 });
    },
  });
  const router = open("/organizations", routes);
  await userEvent.click(await screen.findByRole("link", { name: "Harbor Foods" }));
  await userEvent.click(await screen.findByRole("button", { name: "Delete Harbor Foods" }));
  expect(await screen.findByText(/Its 2 contacts and 2 deals will be kept/)).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));

  expect(await screen.findByRole("heading", { name: "Organizations" })).toBeVisible();
  await waitFor(() => expect(tableRows().map(([name]) => name)).toEqual(["Summit Legal"]));
  expect(await screen.findByText("Harbor Foods deleted")).toBeInTheDocument();
  expect(changes).toMatchObject([{ method: "DELETE", address: "organizations/1" }]);

  await act(() => router.navigate(-1));
  expect(router.state.location.pathname).toBe("/organizations");
});

test("if it can't be deleted, the question stays open and says why", async () => {
  const message = "The database couldn't be written.";
  const { address } = openPage(HARBOR, {
    "DELETE organizations/1": () => answer({ message, fields: {} }, 503),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete Harbor Foods" }));
  const question = within(screen.getByRole("alertdialog", { name: "Delete Harbor Foods?" }));
  const confirm = question.getByRole("button", { name: "Delete" });
  await waitFor(() => expect(confirm).toBeEnabled());
  await userEvent.click(confirm);

  expect(await question.findByRole("alert")).toHaveTextContent(message);
  expect(confirm).toBeEnabled();
  expect(address()).toBe("/organizations/1");
  await userEvent.click(question.getByRole("button", { name: "Cancel" }));
  expect(screen.getByRole("heading", { name: "Harbor Foods" })).toBeVisible();
});

test("the page says who added it and when, and who last changed it only once someone has (P5)", async () => {
  openPage(HARBOR);
  expect(await screen.findByText("Added by Alex Rivera, Dec 1")).toBeVisible();
  expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
  cleanup();

  openPage({
    ...HARBOR,
    updated_at: "2026-12-10T16:00:00.000Z",
    updated_by_name: "Jordan Lee",
  });
  expect(await screen.findByText("Added by Alex Rivera, Dec 1")).toBeVisible();
  expect(screen.getByText("Last changed by Jordan Lee, Dec 10")).toBeVisible();
});
