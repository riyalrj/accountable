// The text summaries screen readers hear for each chart, built from the same data.

import { formatMonth, money, moneyShort, plural } from '../../lib/format'
import type { FunnelStep, MonthFigures, StageFigures } from '../../lib/types'

export function revenueSummary(months: MonthFigures[]): string {
  if (months.length === 0) return 'Revenue won by month: no data yet.'
  const first = months[0]
  const last = months[months.length - 1]
  const best = months.reduce((top, m) => (m.revenue > top.revenue ? m : top), first)
  return (
    `Revenue won by month, from ${moneyShort(first.revenue)} in ${formatMonth(first.month)} ` +
    `to ${moneyShort(last.revenue)} in ${formatMonth(last.month)}. ` +
    `The best month was ${formatMonth(best.month)}, with ${moneyShort(best.revenue)}.`
  )
}

export function wonLostSummary(months: MonthFigures[]): string {
  const won = months.reduce((sum, m) => sum + m.won, 0)
  const lost = months.reduce((sum, m) => sum + m.lost, 0)
  const last = months[months.length - 1]
  return (
    `Deals won and lost each month: ${won} won and ${lost} lost over the last 12 months. ` +
    (last ? `This month, ${last.won} won and ${last.lost} lost.` : '')
  ).trim()
}

export function funnelSummary(steps: FunnelStep[], names: Record<string, string>): string {
  const parts = steps.map((step, index) => {
    const name = names[step.stage] ?? step.stage
    if (index === 0 || step.share_of_previous === null) return `${name} ${moneyShort(step.value)}`
    const previous = names[steps[index - 1].stage] ?? steps[index - 1].stage
    return `${name} ${moneyShort(step.value)}, ${step.share_of_previous}% of ${previous}`
  })
  return `Sales funnel for deals created in the last 12 months: ${parts.join('; ')}.`
}

export function pipelineSummary(stages: StageFigures[], names: Record<string, string>): string {
  const parts = stages.map(
    (s) =>
      `${names[s.stage] ?? s.stage} ${plural(s.count, 'deal')} worth ${money(s.value)}, ${money(s.expected)} expected`,
  )
  return `Open pipeline by stage: ${parts.join('; ')}.`
}
