// Money, percentages, dates and times, as the spec shows them. Dates are parsed only with parseISO.

import { format, parseISO } from 'date-fns'

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/** $48,000 */
export function money(value: number): string {
  return dollars.format(Math.round(value))
}

function trimmed(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '')
}

/** $48K, $1.2M or $950, for dashboard figures and chart axes. */
export function moneyShort(value: number): string {
  const sign = value < 0 ? '-' : ''
  const n = Math.abs(value)
  if (n >= 1_000_000) return `${sign}$${trimmed(n / 1_000_000)}M`
  if (n >= 10_000) return `${sign}$${Math.round(n / 1000)}K`
  if (n >= 1_000) return `${sign}$${trimmed(n / 1000)}K`
  return `${sign}$${Math.round(n)}`
}

/** 50% */
export function percent(value: number): string {
  return `${Math.round(value)}%`
}

/** Nov 29, 2026 */
export function formatDate(value: string): string {
  return format(parseISO(value), 'MMM d, yyyy')
}

/** 2:30 PM */
export function formatTime(value: string): string {
  return format(parseISO(value), 'h:mm a')
}

/** Nov 29, 2026, 2:30 PM */
export function formatDateTime(value: string): string {
  return `${formatDate(value)}, ${formatTime(value)}`
}

/** Sunday, Nov 29, 2026 */
export function formatLongDate(value: string): string {
  return format(parseISO(value), 'EEEE, MMM d, yyyy')
}

/** Nov 2026, from 2026-11 */
export function formatMonth(month: string, pattern = 'MMM yyyy'): string {
  return format(parseISO(`${month}-01`), pattern)
}

/** How far off a follow-up is, from the API's due_in_days. */
export function dueText(days: number): string {
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  if (days > 1) return `Due in ${days} days`
  return days === -1 ? '1 day overdue' : `${-days} days overdue`
}

/** For a date input: 2026-11-29 */
export function isoDate(value: Date): string {
  return format(value, 'yyyy-MM-dd')
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}

/** A website as a link: https:// is added when it's missing. */
export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`
}
