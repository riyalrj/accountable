import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { setTeamZone } from "@/lib/dates";
import { hasHappened, isCloseDate } from "@/lib/forms";
import { stopClock } from "@/test-utils";

// 9:32 in the morning of December 18 in New York, where the computer is
beforeEach(() => stopClock());
afterEach(() => vi.useRealTimers());

const FUTURE = "This can't be in the future. For something still to do, set a follow-up date.";
const CLOSES_LATER = "A won or lost deal can't close in the future.";

describe("with the team a day ahead of the computer", () => {
  // 4:32 in the morning of December 19 for the team
  beforeEach(() => setTeamZone("Pacific/Kiritimati"));

  test("a won deal can close on the team's today, though it's tomorrow for the computer", () => {
    expect(isCloseDate("2026-12-19", true)).toBe(true);
    expect(isCloseDate("2026-12-20", true)).toBe(CLOSES_LATER);
  });

  test("a time has happened by the team's clock", () => {
    expect(hasHappened("2026-12-19T04:30")).toBe(true);
    expect(hasHappened("2026-12-19T04:33")).toBe(FUTURE);
  });
});

describe("with the team a day behind the computer", () => {
  // 1 in the morning of December 18 in New York, and 7 in the evening of December 17 for the team
  beforeEach(() => {
    setTeamZone("Pacific/Pago_Pago");
    stopClock("2026-12-18T06:00:00.000Z");
  });

  test("a won deal can't close on the computer's today, which is tomorrow for the team", () => {
    expect(isCloseDate("2026-12-17", true)).toBe(true);
    expect(isCloseDate("2026-12-18", true)).toBe(CLOSES_LATER);
  });

  test("a time has happened by the team's clock", () => {
    expect(hasHappened("2026-12-17T18:59")).toBe(true);
    expect(hasHappened("2026-12-17T19:01")).toBe(FUTURE);
  });
});

test("an open deal's close date can be any day, or none", () => {
  expect(isCloseDate("", false)).toBe(true);
  expect(isCloseDate("2030-01-01", false)).toBe(true);
  expect(isCloseDate("", true)).toBe("Enter the date the deal closed.");
});

test("a time that isn't one is pointed out", () => {
  expect(hasHappened("")).toBe("Enter a date and time.");
});
