import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { ContactForm } from "@/components/contact-form";
import type { Contact } from "@/lib/types";
import { answer, contact, draw, organization, pretendBackend } from "@/test-utils";

const onClose = vi.fn();
beforeEach(() => vi.clearAllMocks());

function show(edited?: Contact, answers: object = {}) {
  const changes = pretendBackend({
    "GET organizations": [organization(), organization({ id: 2, name: "Summit Legal" })],
    "POST contacts": contact(),
    "PATCH contacts/1": contact(),
    ...answers,
  });
  draw(<ContactForm contact={edited} onClose={onClose} />);
  return changes;
}

const field = (label: string) => screen.getByLabelText(label);
const picker = (name: string) => screen.getByRole("combobox", { name });
const save = () => userEvent.click(screen.getByRole("button", { name: /Save changes|Add con/ }));

/** Pastes the text, because typing a long one letter by letter is slow. */
async function fill(label: string, text: string) {
  await userEvent.click(field(label));
  await userEvent.paste(text);
}

async function choose(label: string, option: string) {
  await userEvent.click(picker(label));
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

test("a new contact needs only a name, and starts as a lead", async () => {
  const changes = show();
  expect(picker("Status")).toHaveTextContent("Lead");
  expect(picker("Organization")).toHaveTextContent("No organization");
  await userEvent.type(field("Name"), "Tomas Lind");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes).toEqual([
    {
      method: "POST",
      address: "contacts",
      body: {
        name: "Tomas Lind",
        job_title: "",
        organization_id: null,
        email: "",
        phone: "",
        status: "lead",
      },
    },
  ]);
});

test("the organization is found by searching, and goes with everything else that's filled in", async () => {
  const changes = show();
  await fill("Name", "Tomas Lind");
  await fill("Email", "tomas@example.com");
  await fill("Phone", "555-0177");
  await userEvent.click(picker("Organization"));
  await userEvent.type(screen.getByPlaceholderText("Search"), "summ");
  expect(screen.queryByRole("option", { name: "Harbor Foods" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("option", { name: "Summit Legal" }));
  expect(picker("Organization")).toHaveTextContent("Summit Legal");
  await choose("Status", "Qualified");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes[0].body).toMatchObject({
    organization_id: 2,
    email: "tomas@example.com",
    phone: "555-0177",
    status: "qualified",
  });
});

test("an edit sends only what changed, including an organization that's been removed", async () => {
  const changes = show(
    contact({ organization_id: 2, organization_name: "Summit Legal", status: "customer" }),
  );
  expect(field("Name")).toHaveValue("Grace Okafor");
  expect(picker("Status")).toHaveTextContent("Customer");
  await userEvent.type(field("Job title"), "Buyer");
  await choose("Organization", "No organization");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes).toEqual([
    {
      method: "PATCH",
      address: "contacts/1",
      body: { job_title: "Buyer", organization_id: null },
    },
  ]);
});

test("a blank name is pointed out and nothing is sent", async () => {
  const changes = show(contact());
  await userEvent.clear(field("Name"));
  await save();
  const message = "Enter the contact's name.";
  expect(await screen.findByText(message)).toBeVisible();
  expect(field("Name")).toHaveAccessibleDescription(message);
  expect(changes).toEqual([]);
});

test.each(["tomas", "tomas@example", "@example.com", "tomas lind@example.com"])(
  "%s isn't taken as an email address",
  async (typed) => {
    const changes = show();
    await fill("Name", "Tomas Lind");
    await fill("Email", typed);
    await save();
    const message = "Enter an email address like name@example.com.";
    expect(await screen.findByText(message)).toBeVisible();
    expect(field("Email")).toHaveAccessibleDescription(message);
    expect(changes).toEqual([]);
  },
);

test("what the backend refuses is shown beside its field, with what was typed", async () => {
  const message = "Use 200 characters or fewer.";
  const tooLong = "5".repeat(201);
  show(contact(), {
    "PATCH contacts/1": () =>
      answer({ message: "Check the highlighted fields.", fields: { phone: message } }, 422),
  });
  await fill("Phone", tooLong);
  await save();
  expect(await screen.findByText(message)).toBeVisible();
  expect(field("Phone")).toHaveAccessibleDescription(message);
  expect(field("Phone")).toHaveValue(tooLong);
  expect(onClose).not.toHaveBeenCalled();
});
