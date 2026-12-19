import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { ActivityForm } from "@/components/activity-form";
import type { Activity } from "@/lib/types";
import { activity, draw, pretendBackend, stopClock } from "@/test-utils";

const onClose = vi.fn();
beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

function log() {
  const changes = pretendBackend({ "POST activities": activity() });
  draw(<ActivityForm on={{ deal_id: 7 }} onClose={onClose} />);
  return changes;
}

function edit(values: Partial<Activity>) {
  const changes = pretendBackend({ "PATCH activities/1": activity() });
  draw(<ActivityForm on={{ deal_id: 1 }} activity={activity(values)} onClose={onClose} />);
  return changes;
}

const description = () => screen.getByLabelText("What happened");
const when = () => screen.getByLabelText("When");
const followUp = () => screen.getByLabelText("Follow up on");
const save = () =>
  userEvent.click(screen.getByRole("button", { name: /^(Log activity|Save changes)$/ }));

test("a new activity is a note that happens now, unless that's changed", async () => {
  const changes = log();
  expect(screen.getByRole("radio", { name: "Note" })).toBeChecked();
  expect(when()).toHaveValue("2026-12-18T09:32");
  await waitFor(() => expect(description()).toHaveFocus());
  await userEvent.type(description(), "Wants a demo");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  // With no time sent, the backend uses the time it's saved.
  expect(changes[0].body).toEqual({
    deal_id: 7,
    type: "note",
    description: "Wants a demo",
    follow_up_date: null,
  });
});

test("a call earlier today with a follow-up is sent in full", async () => {
  const changes = log();
  await userEvent.click(screen.getByRole("radio", { name: "Call" }));
  await userEvent.type(description(), "Agreed the dates");
  fireEvent.change(when(), { target: { value: "2026-12-18T08:15" } });
  fireEvent.change(followUp(), { target: { value: "2026-12-22" } });
  await save();
  await waitFor(() =>
    expect(changes[0]?.body).toEqual({
      deal_id: 7,
      type: "call",
      description: "Agreed the dates",
      happened_at: "2026-12-18T13:15:00.000Z",
      follow_up_date: "2026-12-22",
    }),
  );
});

test("the future, no time at all and no description are refused", async () => {
  const changes = log();
  fireEvent.change(when(), { target: { value: "2026-12-18T09:33" } });
  await save();
  expect(await screen.findByText("Say what happened.")).toBeVisible();
  expect(when()).toHaveAccessibleDescription(
    "This can't be in the future. For something still to do, set a follow-up date.",
  );
  fireEvent.change(when(), { target: { value: "" } });
  expect(await screen.findByText("Enter a date and time.")).toBeVisible();
  expect(changes).toEqual([]);
});

test("removing the follow-up date sends that, and nothing else", async () => {
  const changes = edit({ follow_up_date: "2026-12-20", done: true });
  expect(followUp()).toHaveValue("2026-12-20");
  fireEvent.change(followUp(), { target: { value: "" } });
  await save();
  // The backend clears done along with the date.
  await waitFor(() => expect(changes[0]?.body).toEqual({ follow_up_date: null }));
});

test("editing the words leaves the exact time alone", async () => {
  const changes = edit({});
  expect(when()).toHaveValue("2026-12-16T10:00");
  await userEvent.type(description(), " to decide");
  await save();
  await waitFor(() =>
    expect(changes[0]?.body).toEqual({ description: "Asked for more time to decide" }),
  );
});
