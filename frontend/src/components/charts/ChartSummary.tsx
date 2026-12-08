import { monthName } from '../../lib/format'
import type { MonthFigure } from '../../lib/types'

/** The chart's figures as a table for screen readers (R-A11Y-4). */
export function ChartSummary({
  caption,
  heading,
  months,
  value,
}: {
  caption: string
  heading: string
  months: MonthFigure[]
  value: (m: MonthFigure) => string
}) {
  const last = months[months.length - 1]?.month
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Month</th>
          <th scope="col">{heading}</th>
        </tr>
      </thead>
      <tbody>
        {months.map((m) => (
          <tr key={m.month}>
            <th scope="row">
              {monthName(m.month)}
              {m.month === last ? ' (so far)' : ''}
            </th>
            <td>{value(m)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
