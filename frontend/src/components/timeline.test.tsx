import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { Timeline } from "@/components/timeline";
import { activity, draw, pretendBackend, stageChange, stopClock } from "@/test-utils";

beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

const find = (text: string) =>
  within(screen.getAllByRole("listitem").find((item) => item.textContent?.includes(text))!);

test("activities can be edited and deleted, and stage changes can't", async () => {
  pretendBackend({ "GET deals/1/timeline": [activity(), stageChange()] });
  draw(<Timeline of="deals" id={1} />);
  expect(await screen.findByText("Asked for more time")).toBeVisible();
  expect(find("Asked for more time").getAllByRole("button")).toHaveLength(2);
  const move = find("Moved from Proposal to Negotiation");
  expect(move.queryAllByRole("button")).toHaveLength(0);
});

test("a contact's timeline names the deal an entry belongs to, and a deal's doesn't", async () => {
  const entries = [
    activity(),
    stageChange(),
    activity({ id: 2, description: "Sent a card", contact_id: 5, deal_id: null, deal_name: null }),
  ];
  pretendBackend({ "GET contacts/5/timeline": entries, "GET deals/1/timeline": entries });
  draw(<Timeline of="contacts" id={5} />);
  expect(await screen.findByText("Sent a card")).toBeVisible();
  const links = screen.getAllByRole("link", { name: "Till replacement" });
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute("href", "/deals/1");
  expect(find("Sent a card").queryByRole("link")).not.toBeInTheDocument();
});

test("a deal's own timeline doesn't name the deal", async () => {
  pretendBackend({ "GET deals/1/timeline": [activity(), stageChange()] });
  draw(<Timeline of="deals" id={1} />);
  expect(await screen.findByText("Asked for more time")).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

test("a follow-up says when it's due, and can be marked done and not done again", async () => {
  let done = false;
  const changes = pretendBackend({
    "GET deals/1/timeline": () => [
      activity({ follow_up_date: "2026-12-15", done }),
      activity({ id: 2, description: "Today's", follow_up_date: "2026-12-18" }),
      activity({ id: 3, description: "Later", follow_up_date: "2026-12-22" }),
    ],
    "PATCH activities/1": (sent: { body: { done: boolean } }) => {
      done = sent.body.done;
      return activity({ done });
    },
  });
  draw(<Timeline of="deals" id={1} />);
  expect(await screen.findByText("Follow-up 3 days overdue")).toBeVisible();
  expect(screen.getByText("Follow up today")).toBeVisible();
  expect(screen.getByText("Follow up on Dec 22")).toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: "Mark done: Asked for more time" }));
  expect(await screen.findByText("Follow-up done, was due Dec 15")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Mark not done: Asked for more time" }));
  expect(await screen.findByText("Follow-up 3 days overdue")).toBeVisible();
  expect(changes.map(({ body }) => body)).toEqual([{ done: true }, { done: false }]);
});

test("deleting asks first", async () => {
  const changes = pretendBackend({
    "GET deals/1/timeline": [activity({ follow_up_date: "2026-12-22" })],
    "DELETE activities/1": () => new Response(null, { status: 204 }),
  });
  draw(<Timeline of="deals" id={1} />);
  const open = await screen.findByRole("button", { name: "Delete: Asked for more time" });
  await userEvent.click(open);
  expect(screen.getByRole("alertdialog", { name: "Delete this call?" })).toHaveTextContent(
    '"Asked for more time" will be removed, with its follow-up.',
  );
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(changes).toEqual([]);

  await userEvent.click(open);
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(changes[0]?.address).toBe("activities/1"));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
});

test("an empty timeline says what goes in it", async () => {
  pretendBackend({ "GET contacts/5/timeline": [] });
  draw(<Timeline of="contacts" id={5} />);
  expect(await screen.findByText(/Notes, calls and emails will appear here/)).toBeVisible();
});

test("every entry says who added it, or who made the move (A5)", async () => {
  pretendBackend({
    "GET deals/1/timeline": [activity({ by: "Sam Whitfield" }), stageChange({ by: "Jordan Lee" })],
  });
  draw(<Timeline of="deals" id={1} />);
  expect(await screen.findByText("Asked for more time")).toBeVisible();
  expect(find("Asked for more time").getByText("Added by Sam Whitfield")).toBeVisible();
  expect(find("Moved from Proposal to Negotiation").getByText("Moved by Jordan Lee")).toBeVisible();
});
