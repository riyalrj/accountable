import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { ContactForm } from "@/components/contact-form";
import { DealForm } from "@/components/deal-form";
import type { Deal } from "@/lib/types";
import {
  answer,
  contact,
  deal,
  draw,
  organization,
  pretendBackend,
  stopClock,
} from "@/test-utils";

const onClose = vi.fn();
beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

const LISTS = {
  "GET organizations": [organization(), organization({ id: 2, name: "Summit Legal" })],
  "GET contacts": [contact(), contact({ id: 2, name: "Omar Farouk" })],
};

function edit(values: Partial<Deal> = {}, answers: object = {}) {
  const changes = pretendBackend({ ...LISTS, "PATCH deals/1": deal(), ...answers });
  draw(<DealForm deal={deal(values)} onClose={onClose} />);
  return changes;
}

function add(answers: object = {}) {
  const changes = pretendBackend({ ...LISTS, "POST deals": deal(), ...answers });
  draw(<DealForm onClose={onClose} />);
  return changes;
}

const probability = () => screen.getByLabelText("Chance of winning, %");
const closeDate = () => screen.getByLabelText(/close date|Closed on/);
const value = () => screen.getByLabelText("Value in US dollars");
const save = () => userEvent.click(screen.getByRole("button", { name: /Save changes|Add deal/ }));

async function choose(label: string, option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: label }));
  await userEvent.click(await screen.findByRole("option", { name: new RegExp(option) }));
}

test("choosing a stage fills in its usual probability", async () => {
  edit();
  await choose("Stage", "Negotiation");
  expect(probability()).toHaveValue("75");
  expect(closeDate()).toHaveValue("2026-12-29");
});

test("Won and Lost fill in today's date, and their probability can't be changed", async () => {
  edit();
  await choose("Stage", "Won");
  expect(probability()).toHaveValue("100");
  expect(probability()).toHaveAttribute("readonly");
  expect(closeDate()).toHaveValue("2026-12-18");
  await choose("Stage", "Lost");
  expect(probability()).toHaveValue("0");
});

test("going back to the deal's stage brings back its own values", async () => {
  edit();
  await choose("Stage", "Won");
  await choose("Stage", "Proposal");
  expect(probability()).toHaveValue("60");
  expect(closeDate()).toHaveValue("2026-12-29");
});

test("choosing Won by mistake on the way to another stage keeps the date that was typed", async () => {
  edit();
  fireEvent.change(closeDate(), { target: { value: "2027-01-20" } });
  await choose("Stage", "Won");
  await choose("Stage", "Negotiation");
  expect(closeDate()).toHaveValue("2027-01-20");
});

test("with a new stage, the probability and date are always sent, even if they haven't changed", async () => {
  const changes = edit({ probability: 75 });
  await choose("Stage", "Negotiation");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes).toEqual([
    {
      method: "PATCH",
      address: "deals/1",
      body: { stage: "Negotiation", probability: 75, close_date: "2026-12-29" },
    },
  ]);
});

test("without a new stage, only what changed is sent", async () => {
  const changes = edit();
  await userEvent.clear(value());
  await userEvent.type(value(), "$50,000");
  fireEvent.change(closeDate(), { target: { value: "" } });
  await save();
  await waitFor(() => expect(changes).toHaveLength(1));
  expect(changes[0].body).toEqual({ value: 50000, close_date: null });
});

test("a new deal starts at New, with everything sent", async () => {
  const changes = add();
  await userEvent.type(screen.getByLabelText("Name"), "Shop signs");
  await userEvent.type(value(), "1200");
  await choose("Organization", "Summit Legal");
  await choose("Main contact", "Omar Farouk");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes[0]).toEqual({
    method: "POST",
    address: "deals",
    body: {
      name: "Shop signs",
      organization_id: 2,
      contact_id: 2,
      stage: "New",
      value: 1200,
      probability: 10,
      close_date: null,
    },
  });
});

test("a link can be removed, and opening the list and pressing Enter keeps it", async () => {
  const changes = edit({ contact_id: 2, contact_name: "Omar Farouk" });
  const picker = screen.getByRole("combobox", { name: "Main contact" });
  await waitFor(() => expect(picker).toHaveTextContent("Omar Farouk"));
  await userEvent.click(picker);
  await userEvent.keyboard("{Enter}");
  expect(picker).toHaveTextContent("Omar Farouk");
  await choose("Main contact", "No main contact");
  expect(picker).toHaveTextContent("No main contact");
  await save();
  await waitFor(() => expect(changes[0]?.body).toEqual({ contact_id: null }));
});

test.each([
  ["", "Enter a whole number of dollars, 0 or more."],
  ["-5", "Enter a whole number of dollars, 0 or more."],
  ["12.50", "Enter a whole number of dollars, 0 or more."],
  ["1000000000", "Enter $999,999,999 or less."],
])("a value of '%s' is pointed out and nothing is sent", async (typed, message) => {
  const changes = edit();
  await userEvent.clear(value());
  if (typed) await userEvent.type(value(), typed);
  await save();
  expect(await screen.findByText(message)).toBeVisible();
  expect(value()).toHaveAccessibleDescription(message);
  expect(value()).toHaveFocus();
  expect(changes).toEqual([]);
});

test("a probability over 100, and a future date for Won, are pointed out", async () => {
  const changes = edit();
  await userEvent.clear(probability());
  await userEvent.type(probability(), "101");
  await save();
  expect(await screen.findByText("Enter a whole number from 0 to 100.")).toBeVisible();

  await choose("Stage", "Won");
  fireEvent.change(closeDate(), { target: { value: "2026-12-19" } });
  await save();
  expect(await screen.findByText("A won or lost deal can't close in the future.")).toBeVisible();
  expect(changes).toEqual([]);
});

test("a failed save keeps the form open with what was typed", async () => {
  let running = false;
  const changes = add({
    "POST deals": () => (running ? deal() : new Response("", { status: 502 })),
  });
  await userEvent.type(screen.getByLabelText("Name"), "Shop signs");
  await userEvent.type(value(), "1200");
  await save();
  expect(await screen.findByRole("alert")).toHaveTextContent("can't be reached");
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Name")).toHaveValue("Shop signs");

  running = true;
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes).toHaveLength(2);
});

test("what the backend refuses is shown beside its field", async () => {
  const message = "This organization doesn't exist any more.";
  edit(
    {},
    {
      "PATCH deals/1": () =>
        answer(
          { message: "Check the highlighted fields.", fields: { organization_id: message } },
          422,
        ),
    },
  );
  await userEvent.type(screen.getByLabelText("Name"), "!");
  await save();
  expect(await screen.findByText(message)).toBeVisible();
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveAccessibleDescription(
    message,
  );
  expect(within(screen.getByRole("dialog")).queryByRole("alert")).not.toBeInTheDocument();
});

const LINKED = {
  organization_id: 2,
  organization_name: "Summit Legal",
  contact_id: 2,
  contact_name: "Omar Farouk",
};

test("the linked records are named before the lists have loaded", () => {
  const never = () => new Promise(() => {});
  edit(LINKED, { "GET organizations": never, "GET contacts": never });
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("Summit Legal");
  expect(screen.getByRole("combobox", { name: "Main contact" })).toHaveTextContent("Omar Farouk");
});

test("if the lists can't be loaded the form says so, and they can be loaded again", async () => {
  let running = false;
  const list = (records: unknown) => () =>
    running ? records : answer({ message: "Something went wrong. Try again.", fields: {} }, 500);
  const changes = edit(LINKED, {
    "GET organizations": list(LISTS["GET organizations"]),
    "GET contacts": list(LISTS["GET contacts"]),
  });
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("The organizations and contacts couldn't be loaded.");
  expect(alert).toHaveTextContent("Something went wrong.");
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("Summit Legal");

  running = true;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  await choose("Organization", "Harbor Foods");
  await save();
  await waitFor(() => expect(changes[0]?.body).toEqual({ organization_id: 1 }));
});

test("the contact form does the same", async () => {
  pretendBackend({
    "GET organizations": () => answer({ message: "Something went wrong.", fields: {} }, 500),
  });
  const { organization_id, organization_name } = LINKED;
  draw(<ContactForm contact={contact({ organization_id, organization_name })} onClose={onClose} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("couldn't be loaded");
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("Summit Legal");
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
});
