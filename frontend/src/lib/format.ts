import { format, parseISO, subDays } from 'date-fns'

// Formats from R-FMT-1 and R-FMT-2. Date-only values stay YYYY-MM-DD strings
// and are read as local dates with parseISO, never new Date(string), so they
// can't shift by a day (plan risk 5).

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** $45,000 */
export function money(value: number): string {
  return dollars.format(Math.round(value))
}

/** A count with thousands separators: 2,431 */
export function count(value: number): string {
  return whole.format(value)
}

function trimmed(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '')
}

/** Chart axes: $0, $500, $250k, $1.2M */
export function shortMoney(value: number): string {
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(value)
  if (abs >= 1_000_000) return `${sign}$${trimmed(abs / 1_000_000)}M`
  if (abs >= 1_000) return `${sign}$${trimmed(abs / 1_000)}k`
  return `${sign}$${Math.round(abs)}`
}

/** A fraction as a whole percentage: 0.75 -> 75% */
export function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`
}

/** Dec 8, 2026, from 2026-12-08 */
export function formatDate(isoDate: string): string {
  return format(parseISO(isoDate), 'MMM d, yyyy')
}

/** Dec 8, 2026, 2:30 PM, in local time, from a UTC time such as 2026-12-08T22:30:00Z */
export function formatDateTime(isoTime: string): string {
  return format(parseISO(isoTime), 'MMM d, yyyy, h:mm a')
}

/** Dec 8, from 2026-12-08: for dates near today, as in the follow-ups. */
export function shortDate(isoDate: string): string {
  return format(parseISO(isoDate), 'MMM d')
}

/** "Today, 9:40 AM", "Yesterday, 4:55 PM" or "Dec 4, 2026, 11:30 AM", in
 * local time, for recent activity. */
export function dayAndTime(isoTime: string, now: Date = new Date()): string {
  const when = parseISO(isoTime)
  const time = format(when, 'h:mm a')
  const day = format(when, 'yyyy-MM-dd')
  if (day === format(now, 'yyyy-MM-dd')) return `Today, ${time}`
  if (day === format(subDays(now, 1), 'yyyy-MM-dd')) return `Yesterday, ${time}`
  return format(when, 'MMM d, yyyy, h:mm a')
}

/** Today's local date as YYYY-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd')
}

/** A local date and time for a datetime-local input: 2026-12-08T14:30 */
export function toLocalInput(isoTime: string | Date): string {
  const value = typeof isoTime === 'string' ? parseISO(isoTime) : isoTime
  return format(value, "yyyy-MM-dd'T'HH:mm")
}

/** A datetime-local value (local time) as UTC ISO with Z. */
export function fromLocalInput(local: string): string {
  return parseISO(local).toISOString()
}

export interface MonthLabel {
  month: string
  label: string
  /** The year, under January and under the first month shown. */
  year: string | null
  show: boolean
}

/** Chart month labels: Dec, with the year under January and the first
 * month. When narrow, every other month, counting back from this month. */
export function monthLabels(months: string[], narrow = false): MonthLabel[] {
  const last = months.length - 1
  const shows = months.map((_, i) => !narrow || (last - i) % 2 === 0)
  const firstShown = shows.indexOf(true)
  return months.map((month, i) => {
    const date = parseISO(`${month}-01`)
    const isJanuary = date.getMonth() === 0
    return {
      month,
      label: format(date, 'MMM'),
      year: shows[i] && (i === firstShown || isJanuary) ? format(date, 'yyyy') : null,
      show: shows[i],
    }
  })
}

/** Round axis ticks from 0 past the highest value, in steps of 1, 2, 2.5 or
 * 5 times a power of ten: 0, 50k, 100k ... 250k for a top value of 242k. */
export function niceTicks(max: number, steps = 5, wholeNumbers = false): number[] {
  if (max <= 0) return [0, 1]
  const rough = max / steps
  const power = 10 ** Math.floor(Math.log10(rough))
  const multiples = wholeNumbers ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]
  let step = (multiples.find((m) => m * power >= rough) ?? 10) * power
  if (wholeNumbers) step = Math.max(1, Math.round(step))
  const top = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(Math.round(v * 1000) / 1000)
  return ticks
}

/** Nov 2026, from 2026-11 */
export function monthName(month: string): string {
  return format(parseISO(`${month}-01`), 'MMM yyyy')
}
