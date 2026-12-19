import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { OrganizationForm } from "@/components/organization-form";
import type { Organization } from "@/lib/types";
import { answer, draw, organization, pretendBackend } from "@/test-utils";

const onClose = vi.fn();
beforeEach(() => vi.clearAllMocks());

function show(edited?: Organization, answers: object = {}) {
  const changes = pretendBackend({
    "GET organizations": [
      organization(),
      organization({ id: 2, name: "Summit Legal", industry: "Professional services" }),
      organization({ id: 3, name: "Cedar Clinic", industry: "Food and drink" }),
      organization({ id: 4, name: "Maple Dental", industry: null }),
    ],
    "POST organizations": organization(),
    "PATCH organizations/1": organization(),
    ...answers,
  });
  draw(<OrganizationForm organization={edited} onClose={onClose} />);
  return changes;
}

const field = (label: string) => screen.getByLabelText(label);
const save = () => userEvent.click(screen.getByRole("button", { name: /Save changes|Add org/ }));

/** Pastes the text, because typing a long one letter by letter is slow. */
async function fill(label: string, text: string) {
  await userEvent.click(field(label));
  await userEvent.paste(text);
}

test("a new organization needs only a name", async () => {
  const changes = show();
  await userEvent.type(field("Name"), "Birch Books");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes).toEqual([
    {
      method: "POST",
      address: "organizations",
      body: { name: "Birch Books", website: "", industry: "", notes: "" },
    },
  ]);
});

test("a name that's blank, or only spaces, is pointed out and nothing is sent", async () => {
  const changes = show();
  await userEvent.type(field("Name"), "   ");
  await save();
  const message = "Enter the organization's name.";
  expect(await screen.findByText(message)).toBeVisible();
  expect(field("Name")).toHaveAccessibleDescription(message);
  expect(field("Name")).toHaveFocus();
  expect(changes).toEqual([]);
  expect(onClose).not.toHaveBeenCalled();
});

test("an edit starts with what's there and sends only what changed", async () => {
  const changes = show(organization({ notes: "Closed on Mondays." }));
  expect(field("Name")).toHaveValue("Harbor Foods");
  expect(field("Website")).toHaveValue("https://harborfoods.example");
  expect(field("Industry")).toHaveValue("Food and drink");
  await userEvent.clear(field("Notes"));
  await userEvent.type(field("Name"), " Group");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes).toEqual([
    {
      method: "PATCH",
      address: "organizations/1",
      body: { name: "Harbor Foods Group", notes: "" },
    },
  ]);
});

test("the industries already used are suggested, each of them once", async () => {
  show();
  const { list } = field("Industry") as HTMLInputElement;
  const suggested = () => Array.from(list!.options, ({ value }) => value);
  await waitFor(() => expect(suggested()).toEqual(["Food and drink", "Professional services"]));
});

test("a website the backend refuses is pointed out beside it, and can be put right", async () => {
  const message = "Enter a web address like https://example.com.";
  let refuses = true;
  const changes = show(organization(), {
    "PATCH organizations/1": () =>
      refuses
        ? answer({ message: "Check the highlighted fields.", fields: { website: message } }, 422)
        : organization(),
  });
  await userEvent.clear(field("Website"));
  await fill("Website", "not a website");
  await save();
  expect(await screen.findByText(message)).toBeVisible();
  expect(field("Website")).toHaveAccessibleDescription(message);
  expect(field("Website")).toHaveValue("not a website");
  expect(onClose).not.toHaveBeenCalled();

  refuses = false;
  await userEvent.clear(field("Website"));
  await fill("Website", "harbor.example");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(changes.at(-1)?.body).toEqual({ website: "harbor.example" });
});

test("a click beside the form closes it, but not once something has been typed", async () => {
  show();
  // The shade beside the form has no name to find it by, so this clicks on the page itself.
  const clickBeside = () => {
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
  };
  await fill("Notes", "Met at the fair");
  clickBeside();
  await userEvent.type(field("Notes"), " in May");
  expect(field("Notes")).toHaveValue("Met at the fair in May");
  expect(onClose).not.toHaveBeenCalled();

  await userEvent.clear(field("Notes"));
  clickBeside();
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});
