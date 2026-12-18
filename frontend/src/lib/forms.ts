/**
 * Checks made before saving, so the common mistakes are pointed out at once. The backend checks
 * everything again, in backend/schemas.py, and its messages for the rest are shown the same way.
 */

import { fromTimeInput, today } from "@/lib/dates";
import { parseNumber } from "@/lib/format";

export const MAX_VALUE = 999_999_999;

export const required = (message: string) => (value: string) => value.trim() !== "" || message;

export const isEmail = (value: string) =>
  value.trim() === "" ||
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim()) ||
  "Enter an email address like name@example.com.";

export function isDollars(value: string) {
  const number = parseNumber(value);
  if (typeof number !== "number") return "Enter a whole number of dollars, 0 or more.";
  return number <= MAX_VALUE || "Enter $999,999,999 or less.";
}

export function isPercentage(value: string) {
  const number = parseNumber(value);
  return (typeof number === "number" && number <= 100) || "Enter a whole number from 0 to 100.";
}

export function isCloseDate(value: string, closed: boolean) {
  if (!closed) return true;
  if (value === "") return "Enter the date the deal closed.";
  return value <= today() || "A won or lost deal can't close in the future.";
}

export function hasHappened(value: string) {
  const time = fromTimeInput(value);
  if (time === null) return "Enter a date and time.";
  return (
    time <= new Date().toISOString() ||
    "This can't be in the future. For something still to do, set a follow-up date."
  );
}

/** Only the values that are different, because that's what the backend takes for an edit. */
export function changed<T extends object>(before: object, after: T): Partial<T> {
  const was = before as Partial<T>;
  return Object.fromEntries(
    Object.entries(after).filter(([field, value]) => {
      const old = was[field as keyof T] ?? "";
      return old !== (value ?? "");
    }),
  ) as Partial<T>;
}
