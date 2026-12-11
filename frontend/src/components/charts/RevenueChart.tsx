import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { revenueSummary } from '../../lib/dashboardText'
import { money, niceTicks, shortMoney } from '../../lib/format'
import type { MonthFigure } from '../../lib/types'
import { ChartSummary } from './ChartSummary'
import {
  CURSOR,
  GRID,
  INK,
  INK_MUTED,
  MONO,
  MonthTick,
  MonthTooltip,
  PANEL,
  SEA_GREEN,
  axisLabels,
  useWidth,
} from './chartParts'

interface DotProps {
  cx?: number
  cy?: number
  index: number
  payload?: MonthFigure
}

/** Revenue won per month: a Sea Green line, 3 px, with points and a 10% wash.
 * This month is a hollow point, and the best month is labeled (R-DASH-2). */
export function RevenueChart({ months }: { months: MonthFigure[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const labels = axisLabels(months, width)
  const current = months[months.length - 1]?.month ?? ''
  const best = months.reduce((top, m, i) => (m.revenue > (months[top]?.revenue ?? 0) ? i : top), 0)
  const summary = revenueSummary(months)
  const ticks = niceTicks(Math.max(0, ...months.map((m) => m.revenue)), 5)

  function dot({ cx, cy, index, payload }: DotProps) {
    if (cx == null || cy == null) return <g key={index} />
    const isCurrent = payload?.month === current
    return (
      <g key={index}>
        {isCurrent ? (
          <circle cx={cx} cy={cy} r={4.5} fill={PANEL} stroke={SEA_GREEN} strokeWidth={2.5} />
        ) : (
          <circle cx={cx} cy={cy} r={4.5} fill={SEA_GREEN} stroke={PANEL} strokeWidth={2} />
        )}
        {index === best && (payload?.revenue ?? 0) > 0 && (
          <text x={cx} y={cy - 14} textAnchor="middle" fill={INK} fontSize={12} fontWeight={600} fontFamily={MONO}>
            {money(payload?.revenue ?? 0)}
          </text>
        )}
      </g>
    )
  }

  return (
    <div ref={ref}>
      <div role="img" aria-label={summary}>
        <AreaChart
          data={months}
          responsive
          style={{ width: '100%', height: 250 }}
          margin={{ top: 30, right: 16, bottom: 8, left: 0 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="month"
            interval={0}
            padding={{ left: 20, right: 20 }}
            height={40}
            axisLine={false}
            tickLine={false}
            tick={(props: object) => <MonthTick {...props} labels={labels} current={current} />}
          />
          <YAxis
            width={60}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            interval={0}
            axisLine={false}
            tickLine={false}
            tickMargin={4}
            tickFormatter={(v: number) => shortMoney(v)}
            tick={{ fill: INK_MUTED, fontSize: 12, fontFamily: MONO }}
          />
          <Tooltip
            content={(props) => <MonthTooltip {...props} current={current} />}
            cursor={{ stroke: CURSOR }}
            isAnimationActive={false}
          />
          <Area
            type="linear"
            dataKey="revenue"
            stroke={SEA_GREEN}
            strokeWidth={3}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill={SEA_GREEN}
            fillOpacity={0.1}
            dot={dot}
            activeDot={{ r: 6, fill: SEA_GREEN, stroke: PANEL, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </div>
      <ChartSummary
        caption="Revenue won per month"
        heading="Revenue won"
        months={months}
        value={(m) => money(m.revenue)}
      />
    </div>
  )
}
