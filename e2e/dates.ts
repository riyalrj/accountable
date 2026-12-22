/** Dates as the app shows them, in the team's time zone, whatever the computer's. */

import { TEAM_ZONE } from "./settings";

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY);

/** The team's date, as typed in a date box: 2026-12-18, or another day counted from today */
export const teamDay = (days = 0) =>
  inDays(days).toLocaleDateString("sv-SE", { timeZone: TEAM_ZONE });

/** The team's date as the app writes it: "Dec 18" */
export const teamShortDate = () =>
  new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TEAM_ZONE });

/** The team's date as the top bar writes it: "Friday, December 18, 2026" */
export const teamDateInWords = () =>
  new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: TEAM_ZONE,
  });
