import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  fromTimeInput,
  isLate,
  monthName,
  now,
  otherZone,
  setTeamZone,
  showDate,
  showDay,
  showDue,
  showTime,
  showWhen,
  today,
  todayInWords,
  toTimeInput,
} from "@/lib/dates";
import { stopClock } from "@/test-utils";

beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

// The computer is in New York for every test. The team is there too, unless a test moves it.
const AHEAD = "Pacific/Kiritimati"; // UTC+14, a day ahead of New York for most of the day
const BEHIND = "Pacific/Pago_Pago"; // UTC-11

test("the tests run where the clocks change", () => {
  expect(new Date("2026-12-18T14:32:00Z").getHours()).toBe(9);
  expect(new Date("2026-07-18T14:32:00Z").getHours()).toBe(10);
});

test("a day is written with its year only if that isn't this year", () => {
  expect(showDay("2026-12-22")).toBe("Dec 22");
  expect(showDay("2027-01-15")).toBe("Jan 15, 2027");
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

describe("with the team a day ahead of the computer", () => {
  beforeEach(() => setTeamZone(AHEAD));

  test("today is the team's", () => {
    // 9:32 in the morning of the 18th in New York is 4:32 in the morning of the 19th for the team
    expect(today()).toBe("2026-12-19");
    expect(todayInWords()).toBe("Saturday, December 19, 2026");
  });

  test("times are shown in the team's time", () => {
    expect(showTime("2026-12-18T14:32:00.000Z")).toBe("Dec 19, 4:32 AM");
    expect(showWhen("2026-12-18T14:20:00.000Z")).toBe("4:20 AM");
    // The evening of the 18th for the team, which is the morning of the 18th in New York
    expect(showWhen("2026-12-18T05:00:00.000Z")).toBe("Yesterday");
    expect(showDate("2026-12-17T11:00:00.000Z")).toBe("Dec 18");
  });

  test("a deal and a follow-up are late by the team's day", () => {
    expect(isLate({ stage: "Proposal", close_date: "2026-12-18" })).toBe(true);
    expect(showDue("2026-12-18")).toEqual({ text: "1 day overdue", state: "overdue" });
    expect(showDue("2026-12-19").state).toBe("today");
  });

  test("a date and time box is in the team's time, and what's sent is in UTC", () => {
    expect(toTimeInput()).toBe("2026-12-19T04:32");
    expect(toTimeInput("2026-12-01T10:00:00.000Z")).toBe("2026-12-02T00:00");
    expect(fromTimeInput("2026-12-19T04:32")).toBe("2026-12-18T14:32:00.000Z");
  });

  test("the year is the team's", () => {
    stopClock("2026-12-31T12:00:00.000Z");
    expect(today()).toBe("2027-01-01");
    expect(showDay("2027-01-15")).toBe("Jan 15");
    expect(showDay("2026-12-31")).toBe("Dec 31, 2026");
  });
});

describe("with the team a day behind the computer", () => {
  beforeEach(() => {
    setTeamZone(BEHIND);
    // 1 in the morning of the 18th in New York, and 7 in the evening of the 17th for the team
    stopClock("2026-12-18T06:00:00.000Z");
  });

  test("today is the team's", () => {
    expect(today()).toBe("2026-12-17");
    expect(todayInWords()).toBe("Thursday, December 17, 2026");
  });

  test("times are shown in the team's time", () => {
    expect(showWhen("2026-12-18T05:00:00.000Z")).toBe("6:00 PM");
    expect(showTime("2026-12-18T05:00:00.000Z")).toBe("Dec 17, 6:00 PM");
  });

  test("a deal and a follow-up are late by the team's day", () => {
    expect(isLate({ stage: "Proposal", close_date: "2026-12-17" })).toBe(false);
    expect(showDue("2026-12-18")).toEqual({ text: "Dec 18", state: "upcoming" });
    expect(showDue("2026-12-17").state).toBe("today");
  });

  test("a date and time box is in the team's time, and what's sent is in UTC", () => {
    expect(toTimeInput()).toBe("2026-12-17T19:00");
    expect(fromTimeInput("2026-12-17T19:00")).toBe("2026-12-18T06:00:00.000Z");
  });
});

test("a typed time is turned into UTC on the days the team's clocks change", () => {
  setTeamZone("Europe/London");
  expect(fromTimeInput("2026-03-28T12:00")).toBe("2026-03-28T12:00:00.000Z");
  expect(fromTimeInput("2026-03-29T12:00")).toBe("2026-03-29T11:00:00.000Z");
  expect(fromTimeInput("2026-10-25T12:00")).toBe("2026-10-25T12:00:00.000Z");
});

test("every time given is in UTC, so forms can compare them as text", () => {
  setTeamZone("Asia/Kolkata");
  expect(fromTimeInput("2026-12-18T20:02")).toBe("2026-12-18T14:32:00.000Z");
  expect(now()).toBe("2026-12-18T14:32:00.000Z");
  expect(fromTimeInput("")).toBeNull();
  expect(fromTimeInput("2026-02-30T10:00")).toBeNull();
});

describe("the team's time zone is named", () => {
  test("when the computer's clock shows another time", () => {
    setTeamZone("Asia/Kolkata");
    expect(otherZone()).toBe("Asia/Kolkata");
    setTeamZone(BEHIND);
    expect(otherZone()).toBe(BEHIND);
  });

  test.each(["America/New_York", "US/Eastern", "America/Toronto"])(
    "but not when it shows the same time, under the name %s",
    (name) => {
      setTeamZone(name);
      expect(otherZone()).toBeNull();
    },
  );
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

test("a date and time box is in the team's own time, and what's sent is in UTC", () => {
  expect(toTimeInput()).toBe("2026-12-18T09:32");
  expect(fromTimeInput("2026-12-18T09:32")).toBe("2026-12-18T14:32:00.000Z");
  expect(fromTimeInput("2026-07-18T09:32")).toBe("2026-07-18T13:32:00.000Z");
});
