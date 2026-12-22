import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import { routes } from "@/app";
import { signedIn } from "@/lib/session";
import { answer, open, pretendBackend, STAGES } from "@/test-utils";

/**
 * Opens the app as the made-up teammate with no name. Like the backend, it keeps the name that
 * "POST me" answers with, so the top bar's menu gets it when it loads.
 */
function newTeammate({ "POST me": saved, ...answers }: Record<string, unknown> = {}) {
  localStorage.setItem("accountable-teammate", "made-up-new");
  let name: string | null = null;
  const changes = pretendBackend({
    "GET me": () => ({ name }),
    "POST me": async (sent: unknown) => {
      const result = typeof saved === "function" ? await saved(sent) : saved;
      if (!(result instanceof Response)) name = (result as { name: string }).name;
      return result;
    },
    "GET stages": STAGES,
    "GET contacts": [],
    ...answers,
  });
  open("/contacts", routes);
  return changes;
}

const box = () => screen.getByLabelText("Your name");
const carryOn = () => userEvent.click(screen.getByRole("button", { name: "Continue" }));

test("it asks once for a name, and then shows the page that was opened", async () => {
  const changes = newTeammate({ "POST me": { name: "Priya Shah" } });
  expect(await screen.findByRole("heading", { name: "What's your name?" })).toBeVisible();
  expect(screen.getByText("Your team will see it on what you add.")).toBeVisible();
  await userEvent.type(box(), "  Priya Shah ");
  await carryOn();
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeVisible();
  expect(changes).toEqual([{ method: "POST", address: "me", body: { name: "  Priya Shah " } }]);
});

test("a name is required", async () => {
  const changes = newTeammate();
  await screen.findByRole("heading", { name: "What's your name?" });
  await userEvent.type(box(), "   ");
  await carryOn();
  expect(screen.getByText("Enter your name.")).toBeVisible();
  expect(box()).toHaveAttribute("aria-invalid", "true");
  expect(changes).toEqual([]);
});

test("what the backend refuses is shown under the box, with what was typed", async () => {
  const message = "Enter 100 characters or fewer.";
  newTeammate({
    "POST me": () => answer({ message: "Check the name.", fields: { name: message } }, 422),
  });
  await screen.findByRole("heading", { name: "What's your name?" });
  await userEvent.type(box(), "A very long name");
  await carryOn();
  expect(await screen.findByText(message)).toBeVisible();
  expect(box()).toHaveValue("A very long name");
});

test("if the name was given first in another tab, that one is kept", async () => {
  newTeammate({ "POST me": { name: "Priya Shah" } });
  await screen.findByRole("heading", { name: "What's your name?" });
  await userEvent.type(box(), "Priya S");
  await carryOn();
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeVisible();
});

test("someone who used the wrong account can sign out", async () => {
  newTeammate();
  await screen.findByRole("heading", { name: "What's your name?" });
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Choose a teammate" })).toBeVisible();
  expect(signedIn()).toBeNull();
});
