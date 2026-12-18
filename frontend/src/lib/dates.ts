/**
 * Dates and times. A close or follow-up date is text such as 2026-12-18, and is only turned into a
 * Date to show it, at midday, so no time zone can move it to another day.
 */

import { differenceInCalendarDays, format, parse } from "date-fns";

import { plural } from "@/lib/format";
import type { Deal, StageName } from "@/lib/types";

const DAY = "yyyy-MM-dd";
const TIME_INPUT = "yyyy-MM-dd'T'HH:mm";

const asDate = (day: string) => new Date(`${day}T12:00:00`);

/** Today where the computer is, such as 2026-12-18 */
export const today = () => format(new Date(), DAY);

const inThisYear = (date: Date) => date.getFullYear() === new Date().getFullYear();

const showDate = (date: Date) => format(date, inThisYear(date) ? "MMM d" : "MMM d, yyyy");

/** "Dec 22", or "Jan 15, 2027" in another year */
export const showDay = (day: string) => showDate(asDate(day));

/** "December 22, 2026" */
export const showFullDay = (day: string) => format(asDate(day), "MMMM d, yyyy");

/** "December", from 2026-12 */
export const monthName = (month: string) => format(asDate(`${month}-01`), "MMMM");

/** When something happened, in a few characters: "11:20 AM", "Yesterday" or "Dec 16" */
export function showWhen(time: string) {
  const date = new Date(time);
  const days = differenceInCalendarDays(new Date(), date);
  if (days === 0) return format(date, "h:mm a");
  return days === 1 ? "Yesterday" : showDate(date);
}

/** "Dec 16, 2:30 PM" */
export const showTime = (time: string) => {
  const date = new Date(time);
  return `${showDate(date)}, ${format(date, "h:mm a")}`;
};

export const isClosed = (stage: StageName) => stage === "Won" || stage === "Lost";

/** An open deal is late from the day after its close date. */
export const isLate = (deal: Pick<Deal, "stage" | "close_date">) =>
  !isClosed(deal.stage) && deal.close_date !== null && deal.close_date < today();

export type Due = { text: string; state: "overdue" | "today" | "upcoming" };

/** A follow-up due today is still upcoming. It's overdue from tomorrow. */
export function showDue(day: string): Due {
  const daysLate = differenceInCalendarDays(new Date(), asDate(day));
  if (daysLate > 0) return { text: `${plural(daysLate, "day")} overdue`, state: "overdue" };
  if (daysLate === 0) return { text: "Today", state: "today" };
  return { text: showDay(day), state: "upcoming" };
}

/** The value for a date and time box, in the computer's own time */
export const toTimeInput = (time: Date) => format(time, TIME_INPUT);

/** What was typed in a date and time box, as a time in UTC, or null if it isn't one */
export function fromTimeInput(typed: string): string | null {
  const date = parse(typed, TIME_INPUT, new Date());
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
