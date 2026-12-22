import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, expect, test } from "vitest";

import { routes } from "@/app";
import type { Contact } from "@/lib/types";
import {
  ADDED,
  contact,
  open,
  organization,
  pretendBackend,
  STAGES,
  tableRows,
} from "@/test-utils";

// A message outlives the screen it was shown on, so one test's could be found by the next.
beforeEach(() => void toast.dismiss());

const GRACE = contact({
  job_title: "Head chef",
  organization_id: 3,
  organization_name: "Harbor Foods",
  phone: "555-0142",
  status: "customer",
});
const OMAR = contact({ id: 2, name: "Omar Farouk", email: null, status: "lead" });
const PRIYA = contact({
  id: 3,
  name: "Priya Shah",
  email: "priya@example.com",
  organization_id: 4,
  organization_name: "Cedar Clinic",
  status: "qualified",
});
const ALAN = contact({ id: 4, name: "Alan Reyes", email: "alan@example.com", status: "lead" });
const EVERYONE = [PRIYA, OMAR, GRACE, ALAN];

/** Opens the table, with a backend that keeps what's changed in it. */
async function openTable(address: string, first: Contact[]) {
  let rows = first;
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET organizations": [organization({ id: 3 }), organization({ id: 4, name: "Cedar Clinic" })],
    "GET contacts": () => rows,
    "GET contacts/2": { ...OMAR, ...ADDED, deals: [], activity_count: 2 },
    "GET contacts/2/timeline": [],
    "POST contacts": ({ body }: { body: Partial<Contact> }) => {
      rows = [...rows, contact({ ...body, id: 9 })];
      return rows.at(-1);
    },
    "PATCH contacts/2": ({ body }: { body: Partial<Contact> }) => {
      rows = rows.map((row) => (row.id === 2 ? { ...row, ...body } : row));
      return rows[0];
    },
    "DELETE contacts/2": () => {
      rows = rows.filter(({ id }) => id !== 2);
      return new Response(null, { status: 204 });
    },
  });
  const router = open(address, routes);
  await screen.findByRole("heading", { name: "Contacts" });
  return {
    changes,
    router,
    address: () => router.state.location.pathname + router.state.location.search,
  };
}

const names = () => tableRows().map(([name]) => name);
const filter = (name: string) => screen.getByRole("button", { name });
const searchFor = (text: string) =>
  userEvent.type(screen.getByRole("searchbox", { name: "Search contacts" }), text);

test("each row has a contact's details, in name order, and what's blank is left blank", async () => {
  await openTable("/contacts", [OMAR, GRACE]);
  expect(tableRows()).toEqual([
    ["Grace Okafor", "Head chef", "Harbor Foods", "grace@example.com", "555-0142", "Customer"],
    ["Omar Farouk", "", "", "", "", "Lead"],
  ]);
  expect(document.title).toBe("Contacts - Accountable");
});

test("a row links to the contact, their organization and their email", async () => {
  await openTable("/contacts", [GRACE]);
  const hrefOf = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
  expect(hrefOf("Grace Okafor")).toBe("/contacts/1");
  expect(hrefOf("Harbor Foods")).toBe("/organizations/3");
  expect(hrefOf("grace@example.com")).toBe("mailto:grace@example.com");
});

test("statuses sort from lead to customer", async () => {
  await openTable("/contacts", EVERYONE);
  const status = screen.getByRole("button", { name: "Status" });
  await userEvent.click(status);
  expect(tableRows().map((cells) => cells.at(-1))).toEqual([
    "Lead",
    "Lead",
    "Qualified",
    "Customer",
  ]);
  await userEvent.click(status);
  expect(names().slice(0, 2)).toEqual(["Grace Okafor", "Priya Shah"]);
});

test("contacts with no organization come last, whichever way it's sorted", async () => {
  await openTable("/contacts", EVERYONE);
  const heading = screen.getByRole("button", { name: "Organization" });
  await userEvent.click(heading);
  expect(names().slice(0, 2)).toEqual(["Priya Shah", "Grace Okafor"]);
  await userEvent.click(heading);
  expect(names().slice(0, 2)).toEqual(["Grace Okafor", "Priya Shah"]);
});

test.each([
  ["head CHEF", "Grace Okafor"],
  ["cedar", "Priya Shah"],
  ["alan@", "Alan Reyes"],
  ["0142", "Grace Okafor"],
  ["qualified", "Priya Shah"],
])("searching for %s finds %s", async (text, found) => {
  await openTable("/contacts", EVERYONE);
  await searchFor(text);
  expect(names()).toEqual([found]);
});

test("each status has its count, and works together with the search", async () => {
  const { address } = await openTable("/contacts", EVERYONE);
  expect(filter("All 4")).toHaveAttribute("aria-pressed", "true");
  expect(filter("Qualified 1")).toBeVisible();
  expect(filter("Customer 1")).toBeVisible();

  await userEvent.click(filter("Lead 2"));
  expect(names()).toEqual(["Alan Reyes", "Omar Farouk"]);
  expect(filter("Lead 2")).toHaveAttribute("aria-pressed", "true");
  expect(filter("All 4")).toHaveAttribute("aria-pressed", "false");

  // Everyone else with an email isn't a lead, and Omar is a lead with no email.
  await searchFor("example");
  expect(names()).toEqual(["Alan Reyes"]);
  expect(address()).toBe("/contacts?search=example&status=lead");

  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.click(filter("All 4"));
  expect(names()).toHaveLength(4);
  expect(address()).toBe("/contacts");
});

test("a status nobody has says so, and everyone can be shown again", async () => {
  await openTable("/contacts?status=customer", [OMAR, PRIYA]);
  expect(filter("Customer 0")).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("heading", { name: "No contact has this status" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Show every contact" }));
  expect(names()).toEqual(["Omar Farouk", "Priya Shah"]);
});

test("Back from a contact returns to the same search, sort and status", async () => {
  const view = "/contacts?search=a&sort=-name&status=lead";
  const { router, address } = await openTable(view, EVERYONE);
  expect(names()).toEqual(["Omar Farouk", "Alan Reyes"]);
  await userEvent.click(screen.getByRole("link", { name: "Omar Farouk" }));
  expect(await screen.findByRole("heading", { name: "Omar Farouk" })).toBeVisible();
  await act(() => router.navigate(-1));
  expect(address()).toBe(view);
  expect(screen.getByRole("searchbox")).toHaveValue("a");
  expect(names()).toEqual(["Omar Farouk", "Alan Reyes"]);
});

test("with no contacts, the screen says what goes there and adds the first one", async () => {
  const { changes } = await openTable("/contacts", []);
  expect(screen.getByRole("heading", { name: "No contacts yet" })).toBeVisible();
  expect(screen.queryByRole("group", { name: "Filter by status" })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
  const form = within(screen.getByRole("dialog", { name: "Add a contact" }));
  await userEvent.type(form.getByLabelText("Name"), "Tomas Lind");
  await userEvent.click(form.getByRole("button", { name: "Add contact" }));

  expect(await screen.findByRole("link", { name: "Tomas Lind" })).toBeVisible();
  expect(await screen.findByText("Tomas Lind added")).toBeInTheDocument();
  expect(filter("Lead 1")).toBeVisible();
  expect(changes).toMatchObject([{ method: "POST", address: "contacts" }]);
});

test("an edit from a row shows in the table, which keeps its filter", async () => {
  const { changes, address } = await openTable("/contacts?status=lead", [OMAR, ALAN]);
  await userEvent.click(screen.getByRole("button", { name: "Edit Omar Farouk" }));
  await userEvent.type(screen.getByLabelText("Job title"), "Buyer");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByRole("cell", { name: "Buyer" })).toBeVisible();
  expect(await screen.findByText("Changes saved")).toBeInTheDocument();
  expect(changes).toEqual([
    { method: "PATCH", address: "contacts/2", body: { job_title: "Buyer" } },
  ]);
  expect(address()).toBe("/contacts?status=lead");
});

test("a contact deleted from their row leaves the table and the counts", async () => {
  const { changes, address } = await openTable("/contacts", [OMAR, ALAN]);
  expect(filter("Lead 2")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Delete Omar Farouk" }));
  expect(await screen.findByText(/2 activities logged on them/)).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(names()).toEqual(["Alan Reyes"]));
  expect(filter("Lead 1")).toBeVisible();
  expect(await screen.findByText("Omar Farouk deleted")).toBeInTheDocument();
  expect(changes).toMatchObject([{ method: "DELETE", address: "contacts/2" }]);
  expect(address()).toBe("/contacts");
});
