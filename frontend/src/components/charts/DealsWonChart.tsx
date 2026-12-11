import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from 'recharts'
import { dealsSummary } from '../../lib/dashboardText'
import { niceTicks } from '../../lib/format'
import type { MonthFigure } from '../../lib/types'
import { ChartSummary } from './ChartSummary'
import {
  CHART_HOVER,
  GRID,
  INK_MUTED,
  MONO,
  MonthTick,
  MonthTooltip,
  PANEL,
  SEA_GREEN,
  axisLabels,
  useWidth,
} from './chartParts'

/** Deals won per month: Sea Green columns, at most 24 px wide, with rounded
 * tops. This month is a hollow column (R-DASH-2). */
export function DealsWonChart({ months }: { months: MonthFigure[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const labels = axisLabels(months, width)
  const current = months[months.length - 1]?.month ?? ''
  const ticks = niceTicks(Math.max(0, ...months.map((m) => m.count)), 5, true)

  return (
    <div ref={ref}>
      <div role="img" aria-label={dealsSummary(months)}>
        <BarChart
          data={months}
          responsive
          style={{ width: '100%', height: 250 }}
          margin={{ top: 16, right: 16, bottom: 8, left: 0 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="month"
            interval={0}
            height={40}
            axisLine={false}
            tickLine={false}
            tick={(props: object) => <MonthTick {...props} labels={labels} current={current} />}
          />
          <YAxis
            width={40}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            interval={0}
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tickMargin={4}
            tick={{ fill: INK_MUTED, fontSize: 12, fontFamily: MONO }}
          />
          <Tooltip
            content={(props) => <MonthTooltip {...props} current={current} />}
            cursor={{ fill: CHART_HOVER }}
            isAnimationActive={false}
          />
          <Bar dataKey="count" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {months.map((m) => (
              <Cell
                key={m.month}
                fill={m.month === current ? PANEL : SEA_GREEN}
                stroke={m.month === current ? SEA_GREEN : undefined}
                strokeWidth={m.month === current ? 2 : 0}
              />
            ))}
          </Bar>
        </BarChart>
      </div>
      <ChartSummary caption="Deals won per month" heading="Deals won" months={months} value={(m) => String(m.count)} />
    </div>
  )
}
