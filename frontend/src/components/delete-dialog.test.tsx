import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import { DeleteRecord } from "@/components/delete-dialog";
import {
  answer,
  contact,
  deal,
  draw,
  open,
  organization,
  pretendBackend,
  STAGES,
} from "@/test-utils";

const onClose = vi.fn();
const onDeleted = vi.fn();
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.useRealTimers());

const PAGES = {
  organizations: { ...organization(), contacts: [contact()], deals: [deal()] },
  contacts: { ...contact(), deals: [deal()], activity_count: 2 },
  deals: { ...deal(), activity_count: 3, stage_change_count: 1 },
};
const KINDS = Object.keys(PAGES) as (keyof typeof PAGES)[];

const ask = (kind: keyof typeof PAGES) =>
  draw(
    <DeleteRecord
      kind={kind}
      record={{ id: 1, name: "Harbor Foods" }}
      onClose={onClose}
      onDeleted={onDeleted}
    />,
  );

const deleteButton = () => screen.getByRole("button", { name: "Delete" });
const tryAgain = () => screen.getByRole("button", { name: "Try again" });

test.each([
  ["organizations", "Its 1 contact and 1 deal will be kept, with no organization set."],
  ["contacts", "The 2 activities logged on them will be deleted too."],
  ["deals", "Its 3 activities and 1 stage change will be deleted too."],
] as const)("deleting from %s says what will happen, then does it", async (kind, sentence) => {
  const changes = pretendBackend({
    [`GET ${kind}/1`]: PAGES[kind],
    [`DELETE ${kind}/1`]: () => new Response(null, { status: 204 }),
  });
  ask(kind);
  expect(deleteButton()).toBeDisabled();
  expect(await screen.findByText(new RegExp(sentence))).toBeVisible();
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  await userEvent.click(deleteButton());
  await waitFor(() => expect(onDeleted).toHaveBeenCalled());
  expect(changes.map(({ address }) => address)).toEqual([`${kind}/1`]);
});

test.each(KINDS)(
  "if the backend stops, deleting from %s says so, and works once it's back",
  async (kind) => {
    // A pretend clock, so the 5 seconds of trying again pass at once
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let running = false;
    pretendBackend({
      [`GET ${kind}/1`]: () => (running ? PAGES[kind] : new Response("", { status: 502 })),
    });
    ask(kind);
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(screen.getByRole("alert")).toHaveTextContent("can't be reached");
    expect(screen.queryByText("Checking what it's linked to")).not.toBeInTheDocument();
    expect(deleteButton()).toBeDisabled();

    running = true;
    await user.click(tryAgain());
    expect(await screen.findByText(/This can't be undone/)).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(deleteButton()).toBeEnabled();
  },
);

test.each(KINDS)("a record in %s that's already gone says so", async (kind) => {
  const message = "This record doesn't exist. It may have been deleted.";
  pretendBackend({ [`GET ${kind}/1`]: () => answer({ message, fields: {} }, 404) });
  ask(kind);
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.queryByText("Checking what it's linked to")).not.toBeInTheDocument();
  expect(deleteButton()).toBeDisabled();
  // It won't come back, so there's nothing to try.
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
});

test("a record that's already gone leaves the table too", async () => {
  let contacts = [contact(), contact({ id: 2, name: "Omar Farouk" })];
  pretendBackend({
    "GET stages": STAGES,
    "GET contacts": () => contacts,
    "GET contacts/2": () => answer({ message: "This contact doesn't exist.", fields: {} }, 404),
  });
  open("/contacts", routes);
  const remove = await screen.findByRole("button", { name: "Delete Omar Farouk" });
  // Someone deletes them in another tab.
  contacts = [contact()];
  await userEvent.click(remove);
  expect(await screen.findByRole("alert")).toHaveTextContent("This contact doesn't exist.");
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.getByRole("link", { name: "Grace Okafor" })).toBeVisible();
  await waitFor(() => expect(screen.queryByText("Omar Farouk")).not.toBeInTheDocument());
});
