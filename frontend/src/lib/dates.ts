/**
 * Dates and times, in the team's time zone, which /app-settings gives. Today is the date there, for
 * everyone, wherever their computer is. This is the only file that uses date-fns.
 *
 * A close or follow-up date is text such as 2026-12-18, and is only turned into a Date to show it,
 * at midday, so no time zone can move it to another day. Times are text in UTC, such as
 * 2026-12-18T14:30:12.000Z, and every time this file gives is in UTC too, because forms.ts compares
 * them as text.
 */

import { tz } from "@date-fns/tz";
import { differenceInCalendarDays, format, parse } from "date-fns";

import { plural } from "@/lib/format";
import type { Deal, StageName } from "@/lib/types";

const DAY = "yyyy-MM-dd";
const TIME_INPUT = "yyyy-MM-dd'T'HH:mm";

let zone = "Asia/Kolkata";

/** Set once /app-settings has loaded, before anything is shown. */
export function setTeamZone(name: string) {
  zone = name;
}

const inTeamZone = () => ({ in: tz(zone) });

const asDate = (day: string) => new Date(`${day}T12:00:00`);

/** Today in the team's time zone, such as 2026-12-18 */
export const today = () => format(new Date(), DAY, inTeamZone());

/** "Friday, December 18, 2026", for the top bar */
export const todayInWords = () => format(new Date(), "EEEE, MMMM d, yyyy", inTeamZone());

const thisYear = () => today().slice(0, 4);

/** "Dec 22", or "Jan 15, 2027" in another year */
export const showDay = (day: string) =>
  format(asDate(day), day.startsWith(thisYear()) ? "MMM d" : "MMM d, yyyy");

/** "December", from 2026-12 */
export const monthName = (month: string) => format(asDate(`${month}-01`), "MMMM");

/** The team's date for a time, such as 2026-12-18 */
const dayOf = (time: string) => format(new Date(time), DAY, inTeamZone());

const clockTime = (time: string) => format(new Date(time), "h:mm a", inTeamZone());

/** The team's date for a time: "Dec 16", or "Dec 16, 2025" in another year */
export const showDate = (time: string) => showDay(dayOf(time));

/** When something happened, in a few characters: "11:20 AM", "Yesterday" or "Dec 16" */
export function showWhen(time: string) {
  const days = differenceInCalendarDays(asDate(today()), asDate(dayOf(time)));
  if (days === 0) return clockTime(time);
  return days === 1 ? "Yesterday" : showDate(time);
}

/** "Dec 16, 2:30 PM" */
export const showTime = (time: string) => `${showDate(time)}, ${clockTime(time)}`;

export const isClosed = (stage: StageName) => stage === "Won" || stage === "Lost";

/** An open deal is late from the day after its close date. */
export const isLate = (deal: Pick<Deal, "stage" | "close_date">) =>
  !isClosed(deal.stage) && deal.close_date !== null && deal.close_date < today();

export type Due = { text: string; state: "overdue" | "today" | "upcoming" };

/** A follow-up due today is still upcoming. It's overdue from tomorrow. */
export function showDue(day: string): Due {
  const daysLate = differenceInCalendarDays(asDate(today()), asDate(day));
  if (daysLate > 0) return { text: `${plural(daysLate, "day")} overdue`, state: "overdue" };
  if (daysLate === 0) return { text: "Today", state: "today" };
  return { text: showDay(day), state: "upcoming" };
}

/** The value for a date and time box, in the team's time, for a time in UTC or now */
export const toTimeInput = (time: string = new Date().toISOString()) =>
  format(new Date(time), TIME_INPUT, inTeamZone());

/** What was typed in a date and time box, in the team's time, as a time in UTC, or null */
export function fromTimeInput(typed: string): string | null {
  const moment = parse(typed, TIME_INPUT, new Date(), inTeamZone()).getTime();
  return Number.isNaN(moment) ? null : new Date(moment).toISOString();
}

/** The time it is now, in UTC */
export const now = () => new Date().toISOString();

/**
 * The team's time zone, such as "Asia/Kolkata", if this computer's clock shows a different time
 * from the team's. Times are compared, not names, because a browser may call Asia/Kolkata
 * Asia/Calcutta.
 */
export function otherZone(): string | null {
  const here = format(new Date(), TIME_INPUT);
  return here === toTimeInput() ? null : zone;
}
