/** Money, counts and names, as they're shown. */

import type { ActivityType, Status } from "@/lib/types";

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const shortDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const shorterDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 2,
});

/** $48,000 */
export const money = (value: number) => dollars.format(value);

/** $48,000, but $1.25M from a million up, or from another amount, where a longer figure wouldn't fit */
export const tightMoney = (value: number, from = 1_000_000) =>
  (value < from ? dollars : shorterDollars).format(value);

/** $48K, for the scale beside a chart */
export const shortMoney = (value: number) => shortDollars.format(value);

/** "1 deal", "2 deals" */
/** "PS" for Priya Shah: the first letters of the first and last words, in capitals */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = (word?: string) => (word ? Array.from(word)[0] : "");
  return (first(words[0]) + (words.length > 1 ? first(words.at(-1)) : "")).toUpperCase();
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

/** Reads a number typed as 48000, 48,000 or $48,000. Anything else comes back as it was typed, for
 * the backend to refuse. */
export function parseNumber(typed: string): number | string {
  const digits = typed.replace(/[$,\s]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : typed;
}

export const STATUS_NAMES: Record<Status, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export const ACTIVITY_NAMES: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
};

/** "harborfoods.example", from "https://harborfoods.example/" */
export const showWebsite = (website: string) =>
  website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
