import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, expect, test } from "vitest";

import { routes } from "@/app";
import type { Organization } from "@/lib/types";
import { contact, open, organization, pretendBackend, STAGES, tableRows } from "@/test-utils";

// A message outlives the screen it was shown on, so one test's could be found by the next.
beforeEach(() => void toast.dismiss());

const HARBOR = organization({ contact_count: 4, open_deal_count: 2, open_value: 48000 });
const SUMMIT = organization({
  id: 2,
  name: "Summit Legal",
  website: "http://www.summitlegal.example/",
  industry: "Professional services",
  contact_count: 12,
  open_deal_count: 1,
  open_value: 115500,
});
const CEDAR = organization({ id: 3, name: "cedar Clinic", website: null, industry: null });

/** Opens the table, with a backend that keeps what's changed in it. */
async function openTable(address: string, first: Organization[]) {
  let rows = first;
  const changes = pretendBackend({
    "GET stages": STAGES,
    "GET organizations": () => rows,
    "GET organizations/1": { ...HARBOR, contacts: [contact()], deals: [] },
    "POST organizations": ({ body }: { body: Partial<Organization> }) => {
      rows = [...rows, organization({ ...body, id: 9 })];
      return rows.at(-1);
    },
    "PATCH organizations/1": ({ body }: { body: Partial<Organization> }) => {
      rows = rows.map((row) => (row.id === 1 ? { ...row, ...body } : row));
      return rows[0];
    },
    "DELETE organizations/1": () => {
      rows = rows.filter(({ id }) => id !== 1);
      return new Response(null, { status: 204 });
    },
  });
  const router = open(address, routes);
  await screen.findByRole("heading", { name: "Organizations" });
  return { changes, address: () => router.state.location.pathname + router.state.location.search };
}

const names = () => tableRows().map(([name]) => name);

test("each row has an organization's details, in name order, and what's blank is left blank", async () => {
  await openTable("/organizations", [SUMMIT, HARBOR, CEDAR]);
  expect(tableRows()).toEqual([
    ["cedar Clinic", "", "", "0", "0", "$0"],
    ["Harbor Foods", "harborfoods.example", "Food and drink", "4", "2", "$48,000"],
    ["Summit Legal", "summitlegal.example", "Professional services", "12", "1", "$115,500"],
  ]);
  expect(document.title).toBe("Organizations - Accountable");
});

test("a name opens the organization's page, and a website opens in a new tab", async () => {
  await openTable("/organizations", [HARBOR]);
  expect(screen.getByRole("link", { name: "Harbor Foods" })).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  const website = screen.getByRole("link", { name: "harborfoods.example" });
  expect(website).toHaveAttribute("href", "https://harborfoods.example");
  expect(website).toHaveAttribute("target", "_blank");
});

test.each([
  ["Website", ["Harbor Foods", "Summit Legal", "cedar Clinic"]],
  ["Industry", ["Harbor Foods", "Summit Legal", "cedar Clinic"]],
  ["Contacts", ["cedar Clinic", "Harbor Foods", "Summit Legal"]],
  ["Open deals", ["cedar Clinic", "Summit Legal", "Harbor Foods"]],
  ["Open value", ["cedar Clinic", "Harbor Foods", "Summit Legal"]],
])("sorting by %s puts figures in order of size and blanks last", async (title, sorted) => {
  await openTable("/organizations", [SUMMIT, HARBOR, CEDAR]);
  await userEvent.click(screen.getByRole("button", { name: title }));
  expect(names()).toEqual(sorted);
});

test.each([
  ["SUMMITLEGAL", "Summit Legal"],
  ["food", "Harbor Foods"],
  ["$115,500", "Summit Legal"],
  ["48000", "Harbor Foods"],
])("searching for %s finds %s", async (text, found) => {
  const { address } = await openTable("/organizations", [SUMMIT, HARBOR, CEDAR]);
  await userEvent.type(screen.getByRole("searchbox", { name: "Search organizations" }), text);
  expect(names()).toEqual([found]);
  expect(address()).toBe(`/organizations?${new URLSearchParams({ search: text })}`);
});

test("with no organizations, the screen says what goes there and adds the first one", async () => {
  const { changes } = await openTable("/organizations", []);
  expect(screen.getByRole("heading", { name: "No organizations yet" })).toBeVisible();
  expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
  const form = within(screen.getByRole("dialog", { name: "Add an organization" }));
  await userEvent.type(form.getByLabelText("Name"), "Maple Dental");
  await userEvent.click(form.getByRole("button", { name: "Add organization" }));

  expect(await screen.findByRole("link", { name: "Maple Dental" })).toBeVisible();
  expect(await screen.findByText("Maple Dental added")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByText("No organizations yet")).not.toBeInTheDocument();
  expect(changes).toMatchObject([{ method: "POST", address: "organizations" }]);
});

test("an organization can be edited from its row, and the search stays as it was", async () => {
  const { changes, address } = await openTable("/organizations?search=harbor", [HARBOR, SUMMIT]);
  await userEvent.click(screen.getByRole("button", { name: "Edit Harbor Foods" }));
  const industry = screen.getByLabelText("Industry");
  await userEvent.clear(industry);
  await userEvent.type(industry, "Catering");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByRole("cell", { name: "Catering" })).toBeVisible();
  expect(await screen.findByText("Changes saved")).toBeInTheDocument();
  expect(changes).toEqual([
    { method: "PATCH", address: "organizations/1", body: { industry: "Catering" } },
  ]);
  expect(names()).toEqual(["Harbor Foods"]);
  expect(address()).toBe("/organizations?search=harbor");
});

test("an organization deleted from its row leaves the table, which stays open", async () => {
  const { changes, address } = await openTable("/organizations?sort=-value", [HARBOR, SUMMIT]);
  await userEvent.click(screen.getByRole("button", { name: "Delete Harbor Foods" }));
  expect(screen.getByRole("alertdialog", { name: "Delete Harbor Foods?" })).toBeVisible();
  expect(await screen.findByText(/Its 1 contact will be kept/)).toBeVisible();
  expect(changes).toEqual([]);

  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  await waitFor(() => expect(names()).toEqual(["Summit Legal"]));
  expect(await screen.findByText("Harbor Foods deleted")).toBeInTheDocument();
  expect(changes).toMatchObject([{ method: "DELETE", address: "organizations/1" }]);
  expect(address()).toBe("/organizations?sort=-value");
});
