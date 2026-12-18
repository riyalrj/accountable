import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  fromTimeInput,
  isLate,
  monthName,
  showDay,
  showDue,
  showFullDay,
  showWhen,
  today,
  toTimeInput,
} from "@/lib/dates";
import { stopClock } from "@/test-utils";

beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

test("the tests run where the clocks change", () => {
  expect(new Date("2026-12-18T14:32:00Z").getHours()).toBe(9);
  expect(new Date("2026-07-18T14:32:00Z").getHours()).toBe(10);
});

test("a day is written with its year only if that isn't this year", () => {
  expect(showDay("2026-12-22")).toBe("Dec 22");
  expect(showDay("2027-01-15")).toBe("Jan 15, 2027");
  expect(showFullDay("2026-12-22")).toBe("December 22, 2026");
  expect(monthName("2026-11")).toBe("November");
});

test("when something happened is short", () => {
  expect(showWhen("2026-12-18T14:20:00.000Z")).toBe("9:20 AM");
  expect(showWhen("2026-12-17T15:00:00.000Z")).toBe("Yesterday");
  expect(showWhen("2026-12-16T15:00:00.000Z")).toBe("Dec 16");
  expect(showWhen("2025-12-16T15:00:00.000Z")).toBe("Dec 16, 2025");
});

test("a time late in the evening belongs to that day here, though it's the next one in UTC", () => {
  expect(showWhen("2026-12-18T03:30:00.000Z")).toBe("Yesterday");
  stopClock("2026-12-19T02:00:00.000Z");
  expect(today()).toBe("2026-12-18");
});

describe("a late deal", () => {
  test("is late from the day after its close date", () => {
    expect(isLate({ stage: "Proposal", close_date: "2026-12-17" })).toBe(true);
    expect(isLate({ stage: "Proposal", close_date: "2026-12-18" })).toBe(false);
    expect(isLate({ stage: "Proposal", close_date: "2027-01-01" })).toBe(false);
  });

  test("is never one that's closed, or has no close date", () => {
    expect(isLate({ stage: "Won", close_date: "2026-12-01" })).toBe(false);
    expect(isLate({ stage: "Lost", close_date: "2026-12-01" })).toBe(false);
    expect(isLate({ stage: "New", close_date: null })).toBe(false);
  });
});

describe("a follow-up", () => {
  test("is overdue from the day after, and today is still in time", () => {
    expect(showDue("2026-12-15")).toEqual({ text: "3 days overdue", state: "overdue" });
    expect(showDue("2026-12-17")).toEqual({ text: "1 day overdue", state: "overdue" });
    expect(showDue("2026-12-18")).toEqual({ text: "Today", state: "today" });
    expect(showDue("2026-12-22")).toEqual({ text: "Dec 22", state: "upcoming" });
  });

  test("is counted right over a year end", () => {
    stopClock("2027-01-02T15:00:00.000Z");
    expect(showDue("2026-12-30").text).toBe("3 days overdue");
    expect(showDue("2027-01-03").text).toBe("Jan 3");
  });

  test.each([
    ["forward", "2026-03-08"],
    ["back", "2026-11-01"],
  ])("is counted right when the clocks go %s", (_, changeDay) => {
    const dayAfter = new Date(`${changeDay}T12:00:00Z`);
    dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);
    for (const hour of ["05:30", "16:00", "23:59"]) {
      stopClock(`${dayAfter.toISOString().slice(0, 10)}T${hour}:00.000Z`);
      expect(showDue(changeDay).text).toBe("1 day overdue");
    }
  });
});

test("a date and time box is in the computer's own time, and what's sent is in UTC", () => {
  expect(toTimeInput(new Date())).toBe("2026-12-18T09:32");
  expect(fromTimeInput("2026-12-18T09:32")).toBe("2026-12-18T14:32:00.000Z");
  expect(fromTimeInput("2026-07-18T09:32")).toBe("2026-07-18T13:32:00.000Z");
  expect(fromTimeInput("")).toBeNull();
});
