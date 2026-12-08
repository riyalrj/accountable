// Words on the dashboard: the greeting, the alert links and the chart text
// (spec 3.7, R-A11Y-4).

import { count, money, monthName } from './format'
import type { MonthFigure } from './types'

/** Good morning before noon, good afternoon until 6 PM, good evening after
 * (plan decision). */
export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function overdueText(n: number): string {
  return n === 1 ? '1 follow-up is overdue' : `${count(n)} follow-ups are overdue`
}

export function lateText(n: number): string {
  return n === 1 ? '1 deal is past its close date' : `${count(n)} deals are past their close date`
}

export function dealsWord(n: number): string {
  return n === 1 ? '1 deal' : `${count(n)} deals`
}

/** "Nov 2026: $245,000 from 4 deals", with "so far" on the current month. */
export function monthTooltip(figure: MonthFigure, isCurrent: boolean): string {
  const when = `${monthName(figure.month)}${isCurrent ? ' so far' : ''}`
  return `${when}: ${money(figure.revenue)} from ${dealsWord(figure.count)}`
}

function rangeText(months: MonthFigure[]): string {
  const first = monthName(months[0].month)
  const last = monthName(months[months.length - 1].month)
  const sameYear = first.slice(-4) === last.slice(-4)
  return sameYear ? `${first.slice(0, 3)} to ${last}` : `${first} to ${last}`
}

/** A text summary of the revenue chart for screen readers. */
export function revenueSummary(months: MonthFigure[]): string {
  if (months.length === 0) return ''
  const parts = months.map((m) => `${monthName(m.month).slice(0, 3)} ${money(m.revenue)}`)
  return `Revenue won per month, ${rangeText(months)}: ${parts.join(', ')}. The last month is so far.`
}

/** A text summary of the deals-won chart for screen readers. */
export function dealsSummary(months: MonthFigure[]): string {
  if (months.length === 0) return ''
  const parts = months.map((m) => `${monthName(m.month).slice(0, 3)} ${m.count}`)
  return `Deals won per month, ${rangeText(months)}: ${parts.join(', ')}. The last month is so far.`
}
