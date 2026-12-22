import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { ActivityForm } from "@/components/activity-form";
import { setTeamZone } from "@/lib/dates";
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

describe("with the team in another time zone", () => {
  // 9:32 in the morning in New York, where the computer is, is 8:02 in the evening in India.
  beforeEach(() => setTeamZone("Asia/Kolkata"));

  test("the time is the team's, the form says so, and what's sent is in UTC", async () => {
    const changes = log();
    expect(when()).toHaveValue("2026-12-18T20:02");
    expect(when()).toHaveAccessibleDescription("In the team's time zone, Asia/Kolkata");
    await userEvent.type(description(), "Called before they closed");
    fireEvent.change(when(), { target: { value: "2026-12-18T17:30" } });
    await save();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(changes[0].body).toMatchObject({ happened_at: "2026-12-18T12:00:00.000Z" });
  });

  test("a time later today for the computer, but in the future for the team, is refused", async () => {
    const changes = log();
    await userEvent.type(description(), "Not yet");
    fireEvent.change(when(), { target: { value: "2026-12-18T21:00" } });
    await save();
    expect(await screen.findByText(/can't be in the future/)).toBeVisible();
    expect(changes).toEqual([]);
  });

  test("an activity being edited shows its time in the team's time", () => {
    edit({ at: "2026-12-16T15:00:12.000Z" });
    expect(when()).toHaveValue("2026-12-16T20:30");
  });
});

test.each(["America/New_York", "US/Eastern"])(
  "the form doesn't name the time zone when the computer's clock shows the team's time, under %s",
  (zone) => {
    setTeamZone(zone);
    log();
    expect(when()).not.toHaveAccessibleDescription();
  },
);
